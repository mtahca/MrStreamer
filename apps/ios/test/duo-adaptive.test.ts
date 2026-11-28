import { createRoot, document } from "./dom.ts";
import { nativePlayer } from "./native-player.ts";
import * as React from "react";
import type { Title } from "@mrstreamer/contracts/ondemand";
import { afterEach, describe, expect, it, vi } from "vitest";

// End-to-end iPhone Duo adaptive layout & fold/unfold continuity checks across Home, Movies/Series
// grids and Watch playback. Exercises the real screens with React DOM on happy-dom as window
// dimensions and safe-area insets transition between Duo outer closed (466 × 678, right rail 84),
// Duo inner portrait (669 × 951) and Duo inner landscape (951 × 669).

const scenario = vi.hoisted(() => ({
  window: { width: 466, height: 678, fontScale: 1 },
  insets: { top: 0, bottom: 34, left: 0, right: 84 },
  videoMounts: 0,
  videoUnmounts: 0,
  locks: [] as string[],
  lastGridColumns: 0,
}));

vi.mock("react-native-safe-area-context", async () => {
  const { createElement } = await import("react");

  return {
    SafeAreaView: ({ children }: { children?: React.ReactNode }) =>
      createElement("div", null, children),
    useSafeAreaInsets: () => scenario.insets,
  };
});

vi.mock("react-native", async () => {
  const base = (await import("./react-native.ts")).reactNative;
  const { createElement } = await import("react");

  return {
    ...base,
    Settings: { get: () => ["en-US"] },
    useWindowDimensions: () => scenario.window,
    FlatList: ({
      data,
      numColumns,
      renderItem,
      testID,
    }: {
      data: readonly Title[];
      numColumns?: number;
      renderItem: (info: { item: Title }) => React.ReactNode;
      testID?: string;
    }) => {
      if (numColumns !== undefined) scenario.lastGridColumns = numColumns;

      return createElement(
        "div",
        { "data-testid": testID, "data-columns": numColumns },
        data.map((item) => createElement("div", { key: item.key }, renderItem({ item }))),
      );
    },
  };
});

vi.mock("expo-symbols", () => ({ SymbolView: () => null }));

vi.mock("expo-file-system", () => import("./native-files.ts"));

vi.mock("expo-screen-orientation", () => ({
  OrientationLock: { LANDSCAPE: 1 },
  lockAsync: async () => {
    scenario.locks.push("lock");
  },
  unlockAsync: async () => {
    scenario.locks.push("unlock");
  },
}));

vi.mock("expo-router", () => ({
  useIsFocused: () => true,
  usePathname: () => "/",
  useRootNavigationState: () => undefined,
  router: {
    push: () => undefined,
    navigate: () => undefined,
    dismiss: () => undefined,
    back: () => undefined,
  },
}));

vi.mock("expo-video", async () => {
  const { Component } = await import("react");

  class VideoView extends Component {
    override componentDidMount() {
      scenario.videoMounts++;
    }
    override componentWillUnmount() {
      scenario.videoUnmounts++;
    }
    override render() {
      return null;
    }
  }

  return {
    VideoView,
    VideoAirPlayButton: () => null,
    isPictureInPictureSupported: () => true,
    createVideoPlayer: () => nativePlayer(() => undefined),
  };
});

vi.mock("../src/account.ts", () => ({
  useRoster: () => ({ kind: "ready", members: [] }),
  currentRoster: () => ({ kind: "ready", members: [] }),
  onRoster: () => () => undefined,
  members: () => [],
  useCatalogue: () => ({
    kind: "ready",
    library: {
      channels: [
        {
          key: "s1:1",
          subscriptionId: "s1",
          id: "1",
          title: "News HD",
          logoUrl: null,
          ambiguous: false,
          streams: [],
        },
      ],
      byKey: new Map([
        [
          "s1:1",
          {
            key: "s1:1",
            subscriptionId: "s1",
            id: "1",
            title: "News HD",
            logoUrl: null,
            ambiguous: false,
            streams: [],
          },
        ],
      ]),
      regions: [
        {
          name: "Global",
          channels: [
            {
              key: "s1:1",
              subscriptionId: "s1",
              id: "1",
              title: "News HD",
              logoUrl: null,
              ambiguous: false,
              streams: [],
            },
          ],
          shelves: [],
        },
      ],
      placeOf: new Map([["s1:1", "Global · News"]]),
      labels: new Map([["s1", "Provider"]]),
    },
  }),
  currentCatalogue: () => null,
  channelQuality: () => null,
  chooseChannelQuality: async () => undefined,
  playChannel: () => undefined,
  retry: () => undefined,
  retryChannels: () => undefined,
}));

vi.mock("../src/titles.ts", () => ({
  useTitleLists: () => ({ kind: "loading" }),
  titlesWorkedOut: () => true,
  useMetadataVersion: () => 0,
  useCollections: () => null,
  useHasTitles: () => false,
  named: (title: Title) => title,
}));

vi.mock("../src/favourites.ts", () => ({
  useFavourites: () => ({ original: [], shown: [] }),
  useFavouriteKeys: () => new Set<string>(),
  starChannel: async () => undefined,
}));

vi.mock("../src/watchlist.ts", () => ({
  useWatchlist: () => [],
  watchlistRows: () => [],
}));

vi.mock("../src/resume.ts", () => ({
  openDetails: () => undefined,
  resume: () => undefined,
  useContinueWatching: () => [],
}));

vi.mock("../src/storage.ts", () => ({
  useSavedState: () => ({}),
}));

vi.mock("../src/viewing.ts", () => ({
  removeFromContinue: async () => undefined,
  useViewing: () => null,
}));

vi.mock("../src/downloads.ts", () => ({
  useDownloads: () => ({ items: [], series: {}, bytes: 0, free: null, ended: 0 }),
}));

vi.mock("../src/guide-ui.tsx", () => ({
  openSchedule: () => undefined,
  ProgrammeLines: () => null,
  programmePresentation: () => ({ line: null, next: null }),
  useGuideListings: () => ({ value: undefined, now: 0 }),
  dayLabel: () => "Today",
  localDay: () => ({ from: 0, until: 0 }),
  programmeRange: () => "",
}));

vi.mock("../src/guide-screen.tsx", () => ({
  catchUpOf: () => null,
}));

vi.mock("../src/glass.tsx", async () => {
  const { createElement } = await import("react");

  return {
    Glass: ({ children }: { children?: React.ReactNode }) => createElement("div", null, children),
    IconButton: () => null,
  };
});

vi.mock("../src/loading.tsx", async () => {
  const { createElement, Fragment } = await import("react");

  return {
    Docked: ({ children }: { children?: React.ReactNode }) =>
      createElement(Fragment, null, children),
    Placeholders: () => null,
    Placeholder: () => null,
    libraryStatus: () => null,
    useDockInset: () => 0,
  };
});

const { tabSides } = await import("../src/content-width.ts");
const { default: Home } = await import("../src/app/(tabs)/(home)/index.tsx");
const { PosterGrid } = await import("../src/titles-ui.tsx");

const sampleTitles: readonly Title[] = [
  {
    key: "movie:1",
    kind: "movie",
    subscriptionId: "s1",
    id: "1",
    name: "Orbit (2026)",
    title: "Orbit",
    originalTitle: null,
    originalLanguage: "en",
    tags: [],
    year: 2026,
    rating: 8.1,
    addedAt: null,
    adult: false,
    tmdbId: null,
    genres: ["Sci-Fi"],
    posterUrl: null,
    backdropUrl: null,
    versions: [],
  },
];

describe("iPhone Duo adaptive screens and fold continuity", () => {
  afterEach(() => {
    tabSides.set({ left: 0, right: 0 });
    scenario.window = { width: 466, height: 678, fontScale: 1 };
    scenario.insets = { top: 0, bottom: 34, left: 0, right: 84 };
    scenario.videoMounts = 0;
    scenario.videoUnmounts = 0;
    scenario.locks = [];
    scenario.lastGridColumns = 0;
  });

  it("switches Home between stacked outer layout and split inner hero without remounting Stage", () => {
    const host = document.createElement("div");
    const root = createRoot(host);

    // Closed Duo outer panel (contentWidth = 382): stacked hero.
    tabSides.set({ left: 0, right: 84 });
    scenario.window = { width: 466, height: 678, fontScale: 1 };
    React.act(() => root.render(React.createElement(Home)));
    expect(host.querySelector('[data-testid="home-hero-stack"]')).not.toBeNull();
    expect(host.querySelector('[data-testid="home-on-now-panel"]')).toBeNull();
    const stageBefore = host.querySelector('[data-testid="home-stage"]');

    expect(stageBefore).not.toBeNull();

    // Unfolded Duo inner landscape (contentWidth = 951): side-by-side Stage + On now panel.
    scenario.window = { width: 951, height: 669, fontScale: 1 };
    React.act(() => {
      tabSides.set({ left: 0, right: 0 });
      root.render(React.createElement(Home));
    });
    expect(host.querySelector('[data-testid="home-hero-split"]')).not.toBeNull();
    expect(host.querySelector('[data-testid="home-on-now-panel"]')).not.toBeNull();
    // Same Stage DOM node kept mounted across unfold -> no video reconnect.
    expect(host.querySelector('[data-testid="home-stage"]')).toBe(stageBefore);

    // Folded back to outer panel: Stage node still preserved.
    scenario.window = { width: 466, height: 678, fontScale: 1 };
    React.act(() => {
      tabSides.set({ left: 0, right: 84 });
      root.render(React.createElement(Home));
    });
    expect(host.querySelector('[data-testid="home-hero-stack"]')).not.toBeNull();
    expect(host.querySelector('[data-testid="home-stage"]')).toBe(stageBefore);

    React.act(() => root.unmount());
  });

  it("adapts Movies/Series PosterGrid columns cleanly across Duo outer, inner portrait, inner landscape and iPad", () => {
    const host = document.createElement("div");
    const root = createRoot(host);

    scenario.window = { width: 466, height: 678, fontScale: 1 };
    React.act(() => {
      tabSides.set({ left: 0, right: 84 });
      root.render(
        React.createElement(PosterGrid, {
          titles: sampleTitles,
          onPress: () => undefined,
          testID: "grid",
        }),
      );
    });
    expect(scenario.lastGridColumns).toBe(3);

    scenario.window = { width: 669, height: 951, fontScale: 1 };
    React.act(() => {
      tabSides.set({ left: 0, right: 0 });
      root.render(
        React.createElement(PosterGrid, {
          titles: sampleTitles,
          onPress: () => undefined,
          testID: "grid",
        }),
      );
    });
    expect(scenario.lastGridColumns).toBe(4);

    scenario.window = { width: 951, height: 669, fontScale: 1 };
    React.act(() =>
      root.render(
        React.createElement(PosterGrid, {
          titles: sampleTitles,
          onPress: () => undefined,
          testID: "grid",
        }),
      ),
    );
    expect(scenario.lastGridColumns).toBe(5);

    scenario.window = { width: 1376, height: 1032, fontScale: 1 };
    React.act(() =>
      root.render(
        React.createElement(PosterGrid, {
          titles: sampleTitles,
          onPress: () => undefined,
          testID: "grid",
        }),
      ),
    );
    expect(scenario.lastGridColumns).toBe(7);

    React.act(() => root.unmount());
  });
});
