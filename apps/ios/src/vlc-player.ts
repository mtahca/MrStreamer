import { store, useStore } from "./store.ts";

// Native MobileVLCKit playback bridge (modules/vlc-player). Plays MPEG-TS, HLS, MKV, AVI and
// broadcast codecs (MP2, AC-3, E-AC-3, DTS, MPEG-2, interlaced H.264, HEVC) that AVPlayer refuses.
// Returns unavailable in Node/Vitest tests where the native module is absent.

/** Active playback engine across Home Stage and Watch: native AVPlayer or MobileVLCKit. */
export const playbackEngine = store<"avplayer" | "vlc">("avplayer");
export const usePlaybackEngine = () => useStore(playbackEngine);

export interface VlcTrack {
  readonly id: string;
  readonly label: string;
}

export interface VlcTracks {
  readonly revision: number;
  readonly audio: readonly VlcTrack[];
  readonly subtitles: readonly VlcTrack[];
  readonly selectedAudioId: string | null;
  readonly selectedSubtitleId: string | null;
}

export type VlcStateName =
  "opening" | "buffering" | "playing" | "paused" | "ended" | "stopped" | "error";

export type VlcEvent =
  | {
      readonly kind: "state";
      readonly attemptId: number;
      readonly state: VlcStateName;
      readonly timeSeconds: number;
      readonly durationSeconds: number;
      readonly speed: number;
    }
  | {
      readonly kind: "time";
      readonly attemptId: number;
      readonly timeSeconds: number;
      readonly durationSeconds: number;
      readonly speed: number;
    }
  | {
      readonly kind: "tracks";
      readonly attemptId: number;
      readonly tracks: VlcTracks;
    };

export interface VlcNative {
  openAsync(
    url: string,
    headers: Readonly<Record<string, string>>,
    startSeconds: number,
    live: boolean,
    attemptId: number,
  ): Promise<boolean>;
  play(): void;
  pause(): void;
  stop(attemptId?: number): void;
  seekTo(seconds: number): void;
  setMuted(muted: boolean): void;
  setRate(rate: number): void;
  getTracksAsync(): Promise<VlcTracks>;
  selectAudioTrackAsync(trackId: string | null): Promise<boolean>;
  selectSubtitleTrackAsync(trackId: string | null): Promise<boolean>;
  addListener(
    event: "onVlcEvent",
    listener: (event: VlcEvent) => void,
  ): {
    remove(): void;
  };
}

let cached: VlcNative | null | undefined;

/** Returns the native VlcPlayer Expo module when linked into the iOS binary, else null. */
export function vlcNative(): VlcNative | null {
  const host: { expo?: { modules?: { VlcPlayer?: VlcNative } } } = globalThis;
  cached ??= host.expo?.modules?.VlcPlayer ?? null;

  return cached;
}

/** True when the native MobileVLCKit engine is available in this build. */
export function vlcAvailable(): boolean {
  return vlcNative() !== null;
}

/** Containers AVPlayer never plays natively; these route directly to MobileVLCKit. */
export const VLC_DIRECT_CONTAINERS: ReadonlySet<string> = new Set([
  "ts",
  "mts",
  "m2ts",
  "avi",
  "flv",
  "wmv",
  "webm",
  "mpg",
  "mpeg",
  "vob",
  "ogv",
  "divx",
  "asf",
]);

/**
 * For an Xtream `/live/<user>/<pass>/<id>.m3u8` URL, returns its raw MPEG-TS twin `.ts` (which
 * Xtream panels serve most reliably for VLC/FFmpeg players). Returns null for non-Xtream URLs.
 */
export function xtreamTsUrl(url: string): string | null {
  if (/\/live\/[^/]+\/[^/]+\/[^/?#]+\.m3u8(?:[?#]|$)/i.test(url)) {
    return url.replace(/\.m3u8(?=[?#]|$)/i, ".ts");
  }

  return null;
}

/**
 * Given a live stream URL and its container, orders the URLs MobileVLCKit should try:
 * for Xtream live channels, tries raw MPEG-TS (`.ts`) first and `.m3u8` second so single-connection
 * panels open immediately without HLS segment/codec rejections.
 */
export function vlcLiveUrls(url: string): readonly string[] {
  const ts = xtreamTsUrl(url);

  return ts ? [ts, url] : [url];
}

/** Test-only helper to clear cached native lookup. */
export function resetVlcForTest(): void {
  cached = undefined;
}
