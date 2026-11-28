# iPhone Duo Design & Apple TV (tvOS) Architecture

This document explains how Mr. Streamer adapts across **iPhone**, **iPhone Duo** (both its closed outer panel and unfolded inner display), **iPad**, and how its shared `@mrstreamer/mobile` package prepares for a future **Apple TV (tvOS)** target.

## Shared Geometry-First Rules (`packages/mobile`)

All adaptive layout and surface rules live in Hermes-safe, zero-React-Native modules under `packages/mobile`:

- `packages/mobile/layout/index.ts` (`@mrstreamer/mobile/layout`):
  - `layoutProfile(metrics)` derives `surface` (`"compact" | "duo-outer" | "expanded" | "tv"`), usable `contentWidth`, `split`, `rightRail`, `gutter`, `listWidth`, `posterColumns`, `tileColumns`, `shelfPosterWidth`, and `formMaxWidth` strictly from window width, height, text scale (`fontScale`), and safe-area side insets.
  - `hasDuoOuterRail(width, insets)` detects iPhone Duo's closed outer panel (`insets.right >= 64`, `insets.left === 0`, `contentWidth < 500`), where UIKit places the status bar, header controls, and tab bar down an 84 pt right-side column.
  - `homeHeroLayout`, `detailsLayout`, and `watchLayout` compute balanced split-pane and compact ergonomics across every screen without device-model checks.
- `packages/mobile/surface/index.ts` (`@mrstreamer/mobile/surface`):
  - Defines `SurfaceCapabilities` presets (`IOS_COMPACT_CAPABILITIES`, `DUO_OUTER_CAPABILITIES`, `DUO_INNER_CAPABILITIES`, `IPAD_CAPABILITIES`, `TVOS_CAPABILITIES`), shared `homeSectionPlan`, and the `preservesPlaybackContinuity` invariant.

## iPhone Duo Behavior in `apps/ios`

### Closed Outer Display (`466 × 678`, right rail `84 pt`, content `382 pt`)

- Every tab stack (`apps/ios/src/header.tsx` + `apps/ios/src/content-width.ts`), Search (`apps/ios/src/app/search.tsx`), Connect (`apps/ios/src/app/connect.tsx`), Title Details (`apps/ios/src/details-screen.tsx`), and Watch controls & subtitle cues (`apps/ios/src/watch.tsx`) stay clear of the 84 pt right rail.
- Title Details caps the backdrop height (`<= 44%` of window height) so the glass Play/Resume capsule and title name remain immediately reachable with one hand.
- Watch auto-locks landscape for movies and episodes while folded on the outer panel and wraps transport controls cleanly inside the 382 pt deck.

### Unfolded Inner Display (`951 × 669` landscape / `669 × 951` portrait)

- **Home (`apps/ios/src/app/(tabs)/(home)/index.tsx`):** Switches to a side-by-side Hero Split on inner landscape (Stage preview on the left capped to ~56% window height, scrollable **On now** channel panel on the right). `<Stage>` remains at a fixed tree position so folding or unfolding never unmounts `<VideoView>` or reconnects the stream.
- **Live (`apps/ios/src/live-screen.tsx`):** Shows the channel list beside the Schedule/Programme detail column from 700 pt (1000 pt at accessibility text sizes), handing open Schedule/Programme routes seamlessly between the detail column and stack across fold/unfold.
- **Movies & Series (`apps/ios/src/titles-screen.tsx`, `apps/ios/src/titles-ui.tsx`):**
  - `Featured` on For you adapts into a horizontal two-column hero card on inner landscape.
  - `PosterGrid` adapts columns smoothly across form factors (`3` outer -> `4` inner portrait -> `5` inner landscape -> `6–7` iPad).
  - `CollectionTileView` (Genres & Services) adapts from `2` -> `3` -> `4` -> `5` columns.
- **Title Details (`apps/ios/src/details-screen.tsx`):** Splits into two columns on inner landscape (backdrop/facts on the left and seasons/episodes on the right for Series; backdrop on the left and facts/plot on the right for Movies).
- **Search (`apps/ios/src/app/search.tsx`):** Opens programme details beside search results in a split column on inner landscape while keeping results interactive.
- **Watch (`apps/ios/src/watch.tsx`):** Keeps the single `<VideoView>` mounted across fold/unfold, preserves Picture in Picture, centers the glass control deck (`maxWidth: 760`), and leaves viewer orientation unlocked on Duo's open inner canvas (`width >= 650 && height >= 650`).

## Local Xcode Build & Installation

From the repository root on macOS with Xcode installed:

```sh
pnpm install --frozen-lockfile
cd apps/ios
pnpm install --frozen-lockfile
DEVELOPER_DIR=/Applications/Xcode.app/Contents/Developer bash scripts/build-ffmpeg.sh ios
DEVELOPER_DIR=/Applications/Xcode.app/Contents/Developer pnpm exec expo prebuild --platform ios --clean
```

Open the generated `MrStreamer.xcworkspace` inside `apps/ios` (`ios/MrStreamer.xcworkspace`) in Xcode to select your signing team (and custom Bundle Identifier if sideloading onto your personal iPhone or iPhone Duo), or build for the iPhone Duo Simulator directly via `xcodebuild`.

## Preparing for Apple TV (tvOS)

When adding Apple TV support next:

1. Reuse `@mrstreamer/contracts`, `@mrstreamer/core`, and `@mrstreamer/mobile` (including `@mrstreamer/mobile/layout` with `tv: true` for 48 pt overscan gutters and 7-column poster grids, and `@mrstreamer/mobile/surface` with `TVOS_CAPABILITIES`).
2. Share the native Swift playback, guide SQLite store (`apps/ios/modules/guide`), and FFmpeg remux (`apps/ios/modules/title-formats` compiled with the `appletvos` / `appletvsimulator` SDKs).
3. Build a focus-driven Siri Remote navigation layer (`focusEngine: true`, `offlineDownloads: false`, `castSender: false`) using either `react-native-tvos` or a thin SwiftUI tvOS shell backed by the same providers and EPG data model.
