/**
 * Cross-platform Apple surface capabilities and playback continuity contracts shared by iOS
 * (iPhone, iPhone Duo, iPad) and future Apple TV (tvOS) clients.
 *
 * Kept pure and Hermes-safe so `apps/ios` and a future `apps/tvos` target share one source of
 * truth for section ordering, capabilities and fold/unfold playback continuity invariants.
 */

import type { SurfaceKind } from "../layout/index.ts";

export type ApplePlatformTarget = "ios" | "ipados" | "tvos";

export interface SurfaceCapabilities {
  readonly target: ApplePlatformTarget;
  readonly touch: boolean;
  readonly focusEngine: boolean;
  readonly pictureInPicture: boolean;
  readonly airPlay: boolean;
  readonly castSender: boolean;
  readonly offlineDownloads: boolean;
  readonly splitView: boolean;
  readonly hardwareKeyboard: boolean;
  readonly rightRail: boolean;
}

export type HomeSectionId =
  "stage" | "on-now" | "favourites" | "continue-watching" | "watchlist" | "movies-for-you";

export interface HomeSectionAvailability {
  readonly hasOnNow: boolean;
  readonly hasContinueWatching: boolean;
  readonly hasMoviesForYou: boolean;
}

export interface PlaybackContinuityState {
  readonly surface: SurfaceKind;
  readonly activeItemId: string | null;
  readonly watchOpen: boolean;
  readonly pictureInPicture: boolean;
  readonly externalPlayback: boolean;
}

export const IOS_COMPACT_CAPABILITIES: SurfaceCapabilities = {
  target: "ios",
  touch: true,
  focusEngine: false,
  pictureInPicture: true,
  airPlay: true,
  castSender: true,
  offlineDownloads: true,
  splitView: false,
  hardwareKeyboard: true,
  rightRail: false,
};

export const DUO_OUTER_CAPABILITIES: SurfaceCapabilities = {
  ...IOS_COMPACT_CAPABILITIES,
  rightRail: true,
};

export const DUO_INNER_CAPABILITIES: SurfaceCapabilities = {
  ...IOS_COMPACT_CAPABILITIES,
  splitView: true,
};

export const IPAD_CAPABILITIES: SurfaceCapabilities = {
  target: "ipados",
  touch: true,
  focusEngine: false,
  pictureInPicture: true,
  airPlay: true,
  castSender: true,
  offlineDownloads: true,
  splitView: true,
  hardwareKeyboard: true,
  rightRail: false,
};

/** Baseline capability profile for the planned Apple TV (tvOS) target. */
export const TVOS_CAPABILITIES: SurfaceCapabilities = {
  target: "tvos",
  touch: false,
  focusEngine: true,
  pictureInPicture: true,
  airPlay: true,
  castSender: false,
  offlineDownloads: false,
  splitView: true,
  hardwareKeyboard: true,
  rightRail: false,
};

/** Maps a live layout `SurfaceKind` to its Apple capability profile. */
export function capabilitiesForSurface(
  surface: SurfaceKind,
  target: ApplePlatformTarget = "ios",
): SurfaceCapabilities {
  if (surface === "tv" || target === "tvos") return TVOS_CAPABILITIES;

  if (target === "ipados") return IPAD_CAPABILITIES;

  if (surface === "duo-outer") return DUO_OUTER_CAPABILITIES;

  if (surface === "expanded") return DUO_INNER_CAPABILITIES;

  return IOS_COMPACT_CAPABILITIES;
}

/**
 * Ordered Home sections shared across iPhone, iPhone Duo, iPad and future Apple TV.
 * Favourites and Watchlist headings always remain accessible even when empty.
 */
export function homeSectionPlan(availability: HomeSectionAvailability): readonly HomeSectionId[] {
  const sections: HomeSectionId[] = ["stage"];

  if (availability.hasOnNow) sections.push("on-now");
  sections.push("favourites");

  if (availability.hasContinueWatching) sections.push("continue-watching");
  sections.push("watchlist");

  if (availability.hasMoviesForYou) sections.push("movies-for-you");

  return sections;
}

/**
 * Continuity invariant across fold, unfold, rotation and multitasking resize:
 * changing surface geometry while an item plays must keep the exact same playback session,
 * active item, PiP state and external playback route without reconnecting.
 */
export function preservesPlaybackContinuity(
  before: PlaybackContinuityState,
  after: PlaybackContinuityState,
): boolean {
  if (before.activeItemId === null) return after.activeItemId === null;

  return (
    before.activeItemId === after.activeItemId &&
    before.watchOpen === after.watchOpen &&
    before.pictureInPicture === after.pictureInPicture &&
    before.externalPlayback === after.externalPlayback
  );
}
