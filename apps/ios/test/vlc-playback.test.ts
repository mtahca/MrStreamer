import { describe, expect, it } from "vitest";
import { VLC_DIRECT_CONTAINERS, vlcLiveUrls, xtreamTsUrl } from "../src/vlc-player.ts";

describe("MobileVLCKit IPTV URL and container routing", () => {
  it("derives raw MPEG-TS primary URL and keeps HLS fallback for Xtream live channels", () => {
    const hls = "http://panel.example:8080/live/alice/secret/45123.m3u8";

    expect(xtreamTsUrl(hls)).toBe("http://panel.example:8080/live/alice/secret/45123.ts");
    expect(vlcLiveUrls(hls)).toEqual([
      "http://panel.example:8080/live/alice/secret/45123.ts",
      "http://panel.example:8080/live/alice/secret/45123.m3u8",
    ]);
  });

  it("preserves non-Xtream M3U live URLs without rewriting", () => {
    const m3u = "https://cdn.example/streams/channel1/index.m3u8?token=abc";

    expect(xtreamTsUrl(m3u)).toBeNull();
    expect(vlcLiveUrls(m3u)).toEqual([m3u]);
  });

  it("routes non-AVPlayer containers directly to MobileVLCKit", () => {
    for (const container of ["ts", "avi", "flv", "webm", "mpg", "wmv"]) {
      expect(VLC_DIRECT_CONTAINERS.has(container)).toBe(true);
    }

    expect(VLC_DIRECT_CONTAINERS.has("mp4")).toBe(false);
    expect(VLC_DIRECT_CONTAINERS.has("m3u8")).toBe(false);
  });
});
