import { describe, expect, it } from "vitest";
import {
  capabilitiesForSurface,
  DUO_INNER_CAPABILITIES,
  DUO_OUTER_CAPABILITIES,
  homeSectionPlan,
  preservesPlaybackContinuity,
  TVOS_CAPABILITIES,
} from "../surface/index.ts";

describe("shared Apple surface capabilities and playback continuity", () => {
  it("resolves capabilities for iPhone Duo outer, inner, iPad and future Apple TV", () => {
    expect(capabilitiesForSurface("duo-outer")).toEqual(DUO_OUTER_CAPABILITIES);
    expect(capabilitiesForSurface("duo-outer").rightRail).toBe(true);
    expect(capabilitiesForSurface("duo-outer").splitView).toBe(false);

    expect(capabilitiesForSurface("expanded")).toEqual(DUO_INNER_CAPABILITIES);
    expect(capabilitiesForSurface("expanded").splitView).toBe(true);
    expect(capabilitiesForSurface("expanded").rightRail).toBe(false);

    expect(capabilitiesForSurface("tv")).toEqual(TVOS_CAPABILITIES);
    expect(capabilitiesForSurface("tv").focusEngine).toBe(true);
    expect(capabilitiesForSurface("tv").touch).toBe(false);
    expect(capabilitiesForSurface("tv").offlineDownloads).toBe(false);
  });

  it("keeps Favourites and Watchlist anchored in Home section ordering", () => {
    expect(
      homeSectionPlan({ hasOnNow: false, hasContinueWatching: false, hasMoviesForYou: false }),
    ).toEqual(["stage", "favourites", "watchlist"]);

    expect(
      homeSectionPlan({ hasOnNow: true, hasContinueWatching: true, hasMoviesForYou: true }),
    ).toEqual([
      "stage",
      "on-now",
      "favourites",
      "continue-watching",
      "watchlist",
      "movies-for-you",
    ]);
  });

  it("verifies fold and unfold transitions preserve playback and PiP continuity", () => {
    const outer = {
      surface: "duo-outer" as const,
      activeItemId: "sub1:ch42",
      watchOpen: true,
      pictureInPicture: false,
      externalPlayback: false,
    };

    const inner = { ...outer, surface: "expanded" as const };
    const dropped = { ...inner, activeItemId: null };
    const pipOuter = { ...outer, watchOpen: false, pictureInPicture: true };
    const pipInner = { ...pipOuter, surface: "expanded" as const };

    expect(preservesPlaybackContinuity(outer, inner)).toBe(true);
    expect(preservesPlaybackContinuity(pipOuter, pipInner)).toBe(true);
    expect(preservesPlaybackContinuity(outer, dropped)).toBe(false);
  });
});
