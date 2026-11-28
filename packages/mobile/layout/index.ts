/**
 * Pure adaptive layout rules shared across iPhone, iPhone Duo (outer closed panel and inner
 * unfolded display), iPad multitasking windows, Android and future Apple TV (tvOS) surfaces.
 *
 * Every decision is derived strictly from window geometry, text scale and safe-area insets — never
 * device-model strings — so resizing, rotating, folding or unfolding crosses breakpoints cleanly.
 */

export type SurfaceKind = "compact" | "duo-outer" | "expanded" | "tv";

export interface SideInsets {
  readonly left: number;
  readonly right: number;
}

export interface WindowMetrics {
  readonly width: number;
  readonly height: number;
  readonly fontScale: number;
  readonly insets?: SideInsets;
  /** True for 10-foot TV surfaces such as Apple TV (tvOS). */
  readonly tv?: boolean;
}

export interface LayoutProfile {
  readonly surface: SurfaceKind;
  readonly contentWidth: number;
  readonly split: boolean;
  /** True on iPhone Duo's closed outer panel where UIKit places the 84 pt rail on the right. */
  readonly rightRail: boolean;
  readonly gutter: number;
  readonly listWidth: number;
  readonly posterColumns: number;
  readonly tileColumns: number;
  readonly shelfPosterWidth: number;
  readonly formMaxWidth: number | null;
}

export interface HeroLayout {
  readonly split: boolean;
  readonly stageWidth: number;
  readonly stageHeight: number;
  readonly sideWidth: number;
  readonly gutter: number;
}

export interface DetailsLayout {
  readonly split: boolean;
  readonly primaryWidth: number;
  readonly secondaryWidth: number;
  readonly backdropMaxHeight: number;
  readonly gutter: number;
}

export interface WatchLayout {
  readonly contentWidth: number;
  readonly rightRail: boolean;
  readonly wide: boolean;
  readonly panelMaxWidth: number | null;
  /**
   * Whether movies and episodes should auto-lock landscape while Watch is open.
   * Compact phones and Duo's closed outer panel lock landscape; Duo's unfolded inner display
   * (~669 × 951 / 951 × 669) and iPad windows keep the viewer's orientation.
   */
  readonly lockLandscape: boolean;
}

const ZERO_INSETS: SideInsets = { left: 0, right: 0 };

/** Accessibility text sizes (iOS AX1 is 1.786), which need wider windows and taller rows. */
export function isLargeText(fontScale: number): boolean {
  return fontScale >= 1.5;
}

/**
 * Whether a screen splits into two columns from content width alone: 700 pt normally, or 1000 pt
 * at accessibility text sizes.
 */
export function splitAt(width: number, fontScale: number): boolean {
  return width >= (isLargeText(fontScale) ? 1000 : 700);
}

/**
 * Whether safe-area insets indicate iPhone Duo's closed outer panel, where UIKit reserves a
 * right-side column (~84 pt) for the status bar, header items and tab bar.
 */
export function hasDuoOuterRail(width: number, insets: SideInsets = ZERO_INSETS): boolean {
  const contentWidth = Math.max(0, width - insets.left - insets.right);

  return insets.right >= 64 && insets.left === 0 && contentWidth < 500;
}

/** Master column width beside a detail column when split, or full content width when compact. */
export function listColumnWidth(
  contentWidth: number,
  fontScale: number,
): {
  readonly split: boolean;
  readonly width: number;
  readonly gutter: number;
} {
  const split = splitAt(contentWidth, fontScale);

  if (!split) return { split, width: contentWidth, gutter: 16 };

  const gutter = contentWidth >= 1200 ? 32 : contentWidth >= 1000 ? 24 : 20;

  return { split, width: Math.min(520, Math.floor(314 + contentWidth * 0.15)), gutter };
}

/** Number of poster columns that fit comfortably in `contentWidth` without dead space. */
export function posterColumnsFor(contentWidth: number, fontScale: number, tv = false): number {
  if (tv) return contentWidth >= 1600 ? 7 : 6;

  const large = isLargeText(fontScale);

  const base =
    contentWidth >= 1350
      ? 7
      : contentWidth >= 1050
        ? 6
        : contentWidth >= 700
          ? 5
          : contentWidth >= 540
            ? 4
            : 3;

  return Math.max(2, large ? base - 1 : base);
}

/** Width of each poster tile for a grid of `columns` across `contentWidth`. */
export function posterWidthFor(
  contentWidth: number,
  columns: number,
  gutter = 16,
  gap = 10,
  maxWidth = 180,
): number {
  const safeColumns = Math.max(1, columns);
  const available = Math.max(0, contentWidth - gutter * 2 - (safeColumns - 1) * gap);

  return Math.min(Math.floor(available / safeColumns), maxWidth);
}

/** Number of 16:9 collection tiles (Genres, Services, Categories) per row. */
export function tileColumnsFor(contentWidth: number, fontScale: number, tv = false): number {
  if (tv) return 5;

  const large = isLargeText(fontScale);

  const base = contentWidth >= 1200 ? 5 : contentWidth >= 800 ? 4 : contentWidth >= 540 ? 3 : 2;

  return Math.max(2, large ? base - 1 : base);
}

/** Width of each 16:9 collection tile for `columns` across `contentWidth`. */
export function tileWidthFor(contentWidth: number, columns: number, gutter = 16, gap = 10): number {
  const safeColumns = Math.max(1, columns);
  const available = Math.max(0, contentWidth - gutter * 2 - (safeColumns - 1) * gap);

  return Math.floor(available / safeColumns);
}

/** Full layout profile derived from current window metrics and side safe-area insets. */
export function layoutProfile(metrics: WindowMetrics): LayoutProfile {
  const insets = metrics.insets ?? ZERO_INSETS;
  const contentWidth = Math.max(0, metrics.width - insets.left - insets.right);
  const tv = metrics.tv === true;
  const rightRail = !tv && hasDuoOuterRail(metrics.width, insets);
  const list = listColumnWidth(contentWidth, metrics.fontScale);
  const split = tv || list.split;

  const surface: SurfaceKind = tv ? "tv" : rightRail ? "duo-outer" : split ? "expanded" : "compact";

  const gutter = tv ? 48 : list.gutter;
  const posterColumns = posterColumnsFor(contentWidth, metrics.fontScale, tv);
  const tileColumns = tileColumnsFor(contentWidth, metrics.fontScale, tv);

  const shelfPosterWidth = tv
    ? 200
    : split
      ? Math.min(144, Math.max(124, Math.floor(contentWidth / 7)))
      : Math.min(posterWidthFor(contentWidth, 3, 16, 10, 120), 120);

  return {
    surface,
    contentWidth,
    split,
    rightRail,
    gutter,
    listWidth: tv ? Math.min(540, Math.floor(contentWidth * 0.34)) : list.width,
    posterColumns,
    tileColumns,
    shelfPosterWidth,
    formMaxWidth: split ? 560 : null,
  };
}

/**
 * Home Stage + On now hero layout: side-by-side on Duo inner landscape and iPad so the 16:9 Stage
 * never swallows the whole vertical screen, and stacked on compact / Duo outer displays.
 */
export function homeHeroLayout(
  contentWidth: number,
  windowHeight: number,
  fontScale: number,
): HeroLayout {
  const split = splitAt(contentWidth, fontScale);

  if (!split) {
    const stageWidth = Math.max(240, contentWidth - 32);

    return {
      split: false,
      stageWidth,
      stageHeight: Math.round((stageWidth * 9) / 16),
      sideWidth: contentWidth,
      gutter: 16,
    };
  }

  const gutter = contentWidth >= 1200 ? 24 : 16;
  const gap = 16;
  const inner = Math.max(0, contentWidth - gutter * 2 - gap);
  const maxStageByHeight = Math.floor((Math.max(280, windowHeight * 0.56) * 16) / 9);
  const targetStage = Math.min(Math.floor(inner * 0.58), maxStageByHeight);
  const minSide = 260;
  const stageWidth = Math.max(320, Math.min(targetStage, inner - minSide));
  const stageHeight = Math.round((stageWidth * 9) / 16);
  const sideWidth = Math.max(minSide, inner - stageWidth);

  return { split: true, stageWidth, stageHeight, sideWidth, gutter };
}

/**
 * Movie / Series Details layout: two-column split on Duo inner landscape & iPad, stacked on
 * compact phones & Duo outer closed display with a height-capped backdrop for one-handed reach.
 */
export function detailsLayout(
  contentWidth: number,
  windowHeight: number,
  fontScale: number,
  hasSeasons: boolean,
): DetailsLayout {
  const split = splitAt(contentWidth, fontScale);

  if (!split) {
    const natural = Math.round((contentWidth * 11) / 16);
    const capped = windowHeight > 0 ? Math.min(natural, Math.round(windowHeight * 0.44)) : natural;

    return {
      split: false,
      primaryWidth: contentWidth,
      secondaryWidth: contentWidth,
      backdropMaxHeight: Math.max(180, capped),
      gutter: 16,
    };
  }

  const gutter = contentWidth >= 1200 ? 28 : 20;
  const gap = 24;
  const inner = Math.max(0, contentWidth - gutter * 2 - gap);
  const primaryRatio = hasSeasons ? 0.44 : 0.52;
  const primaryWidth = Math.floor(inner * primaryRatio);
  const secondaryWidth = Math.max(280, inner - primaryWidth);

  const backdropMaxHeight = Math.min(
    Math.round((primaryWidth * 9) / 16),
    windowHeight > 0 ? Math.round(windowHeight * 0.48) : 340,
  );

  return {
    split: true,
    primaryWidth,
    secondaryWidth,
    backdropMaxHeight: Math.max(180, backdropMaxHeight),
    gutter,
  };
}

/**
 * Watch full-screen player controls & orientation behavior across iPhone, iPhone Duo outer/inner
 * and iPad windows.
 */
export function watchLayout(
  width: number,
  height: number,
  insets: SideInsets,
  fontScale: number,
): WatchLayout {
  const contentWidth = Math.max(0, width - insets.left - insets.right);
  const rightRail = hasDuoOuterRail(width, insets);
  const wide = contentWidth >= (isLargeText(fontScale) ? 720 : 580);
  const panelMaxWidth = contentWidth >= 820 ? 760 : null;
  const shortSide = Math.min(width, height);
  // Duo's unfolded inner panel is ~669 × 951 (both sides >= 650): treat it as an open tablet-like
  // canvas so unfolding doesn't force-lock orientation against how the viewer holds the device.
  const openFoldable = width >= 650 && height >= 650;
  const lockLandscape = shortSide < 700 && !openFoldable;

  return { contentWidth, rightRail, wide, panelMaxWidth, lockLandscape };
}
