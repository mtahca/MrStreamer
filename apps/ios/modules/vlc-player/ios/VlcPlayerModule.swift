import AVFoundation
import ExpoModulesCore
import MobileVLCKit
import UIKit

/// Single shared MobileVLCKit controller owned by the app's playback layer.
/// Reparents its drawable cleanly between Home's Stage and full-screen Watch (and across
/// iPhone Duo fold/unfold transitions) without dropping or reconnecting the active IPTV stream.
@MainActor
final class VlcPlaybackController: NSObject, VLCMediaPlayerDelegate {
  static let shared = VlcPlaybackController()

  private var mediaPlayer: VLCMediaPlayer?
  private weak var activeDrawable: UIView?
  private var drawables: [WeakBox] = []
  private var attemptId: Double = 0
  private var isLive: Bool = false
  private var muted: Bool = false
  private var speed: Float = 1.0
  private var lastTimeEmit: TimeInterval = 0
  private var tracksRevision: Int = 0
  private var eventSink: (([String: Any]) -> Void)?

  private final class WeakBox {
    weak var view: UIView?
    init(_ view: UIView) { self.view = view }
  }

  func setEventSink(_ sink: (([String: Any]) -> Void)?) {
    eventSink = sink
  }

  private func ensurePlayer() -> VLCMediaPlayer {
    if let existing = mediaPlayer { return existing }
    let player = VLCMediaPlayer(options: [
      "--avcodec-hw=any",
      "--http-reconnect",
      "--network-caching=1500",
      "--live-caching=1500",
      "--file-caching=1500",
      "--clock-jitter=0",
      "--no-stats",
      "--quiet",
    ])
    player.delegate = self
    if let drawable = activeDrawable {
      player.drawable = drawable
    }
    mediaPlayer = player
    return player
  }

  private func configureAudioSession() {
    let session = AVAudioSession.sharedInstance()
    do {
      try session.setCategory(.playback, mode: .moviePlayback)
      try session.setActive(true)
    } catch {
      // Non-fatal: playback proceeds with the current audio session.
    }
  }

  func registerDrawable(_ view: UIView, active: Bool) {
    drawables.removeAll { $0.view == nil || $0.view === view }
    drawables.append(WeakBox(view))
    if active {
      activeDrawable = view
      mediaPlayer?.drawable = view
    } else if activeDrawable === view {
      activeDrawable = drawables.last(where: { $0.view !== view })?.view
      mediaPlayer?.drawable = activeDrawable
    }
  }

  func unregisterDrawable(_ view: UIView) {
    drawables.removeAll { $0.view == nil || $0.view === view }
    if activeDrawable === view {
      activeDrawable = drawables.last?.view
      mediaPlayer?.drawable = activeDrawable
    }
  }

  func open(
    urlString: String,
    headers: [String: String],
    startSeconds: Double,
    live: Bool,
    attemptId: Double
  ) -> Bool {
    guard let url = URL(string: urlString) else { return false }
    configureAudioSession()
    let player = ensurePlayer()
    player.stop()

    self.attemptId = attemptId
    self.isLive = live
    self.lastTimeEmit = 0
    self.tracksRevision += 1

    let media = VLCMedia(url: url)
    var userAgent = "VLC/3.0.21 LibVLC/3.0.21"
    for (key, value) in headers {
      let lower = key.lowercased()
      if lower == "user-agent", !value.isEmpty {
        userAgent = value
      } else if lower == "referer" || lower == "referrer", !value.isEmpty {
        media.addOption(":http-referrer=\(value)")
      }
    }
    media.addOption(":http-user-agent=\(userAgent)")
    media.addOption(":http-reconnect")
    media.addOption(":network-caching=\(live ? 1500 : 2000)")
    if !live && startSeconds > 1.0 {
      media.addOption(":start-time=\(Int(startSeconds))")
    }

    if let drawable = activeDrawable {
      player.drawable = drawable
    }
    player.media = media
    player.audio?.isMuted = muted
    player.rate = live ? 1.0 : speed
    player.play()
    emitState("opening")
    return true
  }

  func play() {
    configureAudioSession()
    mediaPlayer?.play()
    if let player = mediaPlayer {
      player.audio?.isMuted = muted
      player.rate = isLive ? 1.0 : speed
    }
  }

  func pause() {
    mediaPlayer?.pause()
  }

  func stop(attemptId: Double? = nil) {
    if let target = attemptId, target != self.attemptId { return }
    mediaPlayer?.stop()
    mediaPlayer?.media = nil
  }

  func seekTo(seconds: Double) {
    guard let player = mediaPlayer, !isLive else { return }
    let ms = Int32(max(0, min(Double(Int32.max - 1000), seconds * 1000.0)))
    player.time = VLCTime(int: ms)
    emitTime(force: true)
  }

  func setMuted(_ value: Bool) {
    muted = value
    mediaPlayer?.audio?.isMuted = value
  }

  func setRate(_ rate: Double) {
    let clamped = Float(max(0.5, min(2.0, rate)))
    speed = clamped
    if !isLive {
      mediaPlayer?.rate = clamped
    }
  }

  func currentTracks() -> [String: Any] {
    guard let player = mediaPlayer else {
      return [
        "revision": tracksRevision,
        "audio": [] as [[String: Any]],
        "subtitles": [] as [[String: Any]],
        "selectedAudioId": NSNull(),
        "selectedSubtitleId": NSNull(),
      ]
    }

    let audioIndexes = (player.audioTrackIndexes as? [NSNumber]) ?? []
    let audioNames = (player.audioTrackNames as? [String]) ?? []
    var audioTracks: [[String: Any]] = []
    for (idx, num) in audioIndexes.enumerated() {
      let id = num.int32Value
      if id < 0 { continue }
      let label = idx < audioNames.count ? audioNames[idx] : "Track \(idx + 1)"
      audioTracks.append(["id": String(id), "label": label])
    }

    let subIndexes = (player.videoSubTitlesIndexes as? [NSNumber]) ?? []
    let subNames = (player.videoSubTitlesNames as? [String]) ?? []
    var subtitleTracks: [[String: Any]] = []
    for (idx, num) in subIndexes.enumerated() {
      let id = num.int32Value
      if id < 0 { continue }
      let label = idx < subNames.count ? subNames[idx] : "Subtitle \(idx + 1)"
      subtitleTracks.append(["id": String(id), "label": label])
    }

    let selectedAudio = player.currentAudioTrackIndex
    let selectedSub = player.currentVideoSubTitleIndex

    return [
      "revision": tracksRevision,
      "audio": audioTracks,
      "subtitles": subtitleTracks,
      "selectedAudioId": selectedAudio >= 0 ? String(selectedAudio) : NSNull(),
      "selectedSubtitleId": selectedSub >= 0 ? String(selectedSub) : NSNull(),
    ]
  }

  func selectAudioTrack(trackId: String?) -> Bool {
    guard let player = mediaPlayer else { return false }
    if let raw = trackId, let id = Int32(raw) {
      player.currentAudioTrackIndex = id
    } else {
      player.currentAudioTrackIndex = -1
    }
    tracksRevision += 1
    emitTracks()
    return true
  }

  func selectSubtitleTrack(trackId: String?) -> Bool {
    guard let player = mediaPlayer else { return false }
    if let raw = trackId, let id = Int32(raw) {
      player.currentVideoSubTitleIndex = id
    } else {
      player.currentVideoSubTitleIndex = -1
    }
    tracksRevision += 1
    emitTracks()
    return true
  }

  // MARK: - VLCMediaPlayerDelegate

  nonisolated func mediaPlayerStateChanged(_ aNotification: Notification) {
    Task { @MainActor [weak self] in
      guard let self, let player = self.mediaPlayer else { return }
      switch player.state {
      case .opening:
        self.emitState("opening")
      case .buffering:
        if player.isPlaying {
          self.emitState("playing")
        } else {
          self.emitState("buffering")
        }
      case .playing:
        player.audio?.isMuted = self.muted
        if !self.isLive { player.rate = self.speed }
        self.emitState("playing")
        self.tracksRevision += 1
        self.emitTracks()
      case .paused:
        self.emitState("paused")
      case .ended:
        self.emitState("ended")
      case .error:
        self.emitState("error")
      case .stopped:
        self.emitState("stopped")
      case .esAdded:
        self.tracksRevision += 1
        self.emitTracks()
      @unknown default:
        break
      }
    }
  }

  nonisolated func mediaPlayerTimeChanged(_ aNotification: Notification) {
    Task { @MainActor [weak self] in
      self?.emitTime(force: false)
    }
  }

  private func durationSeconds() -> Double {
    guard let length = mediaPlayer?.media?.length.intValue, length > 0 else { return 0 }
    return Double(length) / 1000.0
  }

  private func timeSeconds() -> Double {
    guard let ms = mediaPlayer?.time.intValue, ms > 0 else { return 0 }
    return Double(ms) / 1000.0
  }

  private func emitState(_ name: String) {
    guard attemptId > 0 else { return }
    eventSink?([
      "kind": "state",
      "attemptId": attemptId,
      "state": name,
      "timeSeconds": timeSeconds(),
      "durationSeconds": durationSeconds(),
      "speed": isLive ? 1.0 : Double(mediaPlayer?.rate ?? speed),
    ])
  }

  private func emitTime(force: Bool) {
    guard attemptId > 0 else { return }
    let now = CFAbsoluteTimeGetCurrent()
    if !force && now - lastTimeEmit < 0.45 { return }
    lastTimeEmit = now
    eventSink?([
      "kind": "time",
      "attemptId": attemptId,
      "timeSeconds": timeSeconds(),
      "durationSeconds": durationSeconds(),
      "speed": isLive ? 1.0 : Double(mediaPlayer?.rate ?? speed),
    ])
  }

  private func emitTracks() {
    guard attemptId > 0 else { return }
    eventSink?([
      "kind": "tracks",
      "attemptId": attemptId,
      "tracks": currentTracks(),
    ])
  }
}

final class VlcVideoSurfaceView: ExpoView {
  var isActiveSurface: Bool = true {
    didSet { syncDrawable() }
  }

  required init(appContext: AppContext? = nil) {
    super.init(appContext: appContext)
    backgroundColor = .black
    clipsToBounds = true
  }

  override func didMoveToWindow() {
    super.didMoveToWindow()
    syncDrawable()
  }

  override func removeFromSuperview() {
    let view = self
    Task { @MainActor in
      VlcPlaybackController.shared.unregisterDrawable(view)
    }
    super.removeFromSuperview()
  }

  private func syncDrawable() {
    let view = self
    let active = isActiveSurface && window != nil
    Task { @MainActor in
      if view.window != nil {
        VlcPlaybackController.shared.registerDrawable(view, active: active)
      } else {
        VlcPlaybackController.shared.unregisterDrawable(view)
      }
    }
  }
}

public final class VlcPlayerModule: Module {
  public func definition() -> ModuleDefinition {
    Name("VlcPlayer")

    Events("onVlcEvent")

    OnStartObserving {
      Task { @MainActor [weak self] in
        VlcPlaybackController.shared.setEventSink { payload in
          self?.sendEvent("onVlcEvent", payload)
        }
      }
    }

    OnStopObserving {
      Task { @MainActor in
        VlcPlaybackController.shared.setEventSink(nil)
      }
    }

    AsyncFunction("openAsync") {
      (url: String, headers: [String: String], startSeconds: Double, live: Bool, attemptId: Double) -> Bool in
      await MainActor.run {
        VlcPlaybackController.shared.open(
          urlString: url,
          headers: headers,
          startSeconds: startSeconds,
          live: live,
          attemptId: attemptId
        )
      }
    }

    Function("play") {
      Task { @MainActor in VlcPlaybackController.shared.play() }
    }

    Function("pause") {
      Task { @MainActor in VlcPlaybackController.shared.pause() }
    }

    Function("stop") { (attemptId: Double?) in
      Task { @MainActor in VlcPlaybackController.shared.stop(attemptId: attemptId) }
    }

    Function("seekTo") { (seconds: Double) in
      Task { @MainActor in VlcPlaybackController.shared.seekTo(seconds: seconds) }
    }

    Function("setMuted") { (muted: Bool) in
      Task { @MainActor in VlcPlaybackController.shared.setMuted(muted) }
    }

    Function("setRate") { (rate: Double) in
      Task { @MainActor in VlcPlaybackController.shared.setRate(rate) }
    }

    AsyncFunction("getTracksAsync") { () -> [String: Any] in
      await MainActor.run { VlcPlaybackController.shared.currentTracks() }
    }

    AsyncFunction("selectAudioTrackAsync") { (trackId: String?) -> Bool in
      await MainActor.run { VlcPlaybackController.shared.selectAudioTrack(trackId: trackId) }
    }

    AsyncFunction("selectSubtitleTrackAsync") { (trackId: String?) -> Bool in
      await MainActor.run { VlcPlaybackController.shared.selectSubtitleTrack(trackId: trackId) }
    }

    View(VlcVideoSurfaceView.self) {
      Prop("active") { (view: VlcVideoSurfaceView, active: Bool) in
        view.isActiveSurface = active
      }
    }
  }
}
