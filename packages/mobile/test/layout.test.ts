import { describe, expect, it } from "vitest";
import {
  detailsLayout,
  hasDuoOuterRail,
  homeHeroLayout,
  layoutProfile,
  listColumnWidth,
  posterColumnsFor,
  posterWidthFor,
  splitAt,
  tileColumnsFor,
  tileWidthFor,
  watchLayout,
} from "../layout/index.ts";

describe("adaptive layout rules for iPhone, iPhone Duo, iPad and Apple TV", () => {
  it("identifies iPhone Duo closed outer display right rail and content width", () => {
    const outer = layoutProfile({
      width: 466,
      height: 678,
      fontScale: 1,
      insets: { left: 0, right: 84 },
    });

    expect(hasDuoOuterRail(466, { left: 0, right: 84 })).toBe(true);
    expect(outer.surface).toBe("duo-outer");
    expect(outer.rightRail).toBe(true);
    expect(outer.contentWidth).toBe(382);
    expect(outer.split).toBe(false);
    expect(outer.posterColumns).toBe(3);
    expect(outer.tileColumns).toBe(2);
    expect(outer.listWidth).toBe(382);
    expect(outer.formMaxWidth).toBeNull();
  });

  it("does not misclassify symmetric iPhone landscape insets as Duo outer rail", () => {
    const landscape = layoutProfile({
      width: 874,
      height: 402,
      fontScale: 1,
      insets: { left: 62, right: 62 },
    });

    expect(hasDuoOuterRail(874, { left: 62, right: 62 })).toBe(false);
    expect(landscape.surface).toBe("expanded");
    expect(landscape.rightRail).toBe(false);
    expect(landscape.contentWidth).toBe(750);
    expect(landscape.split).toBe(true);
    expect(landscape.listWidth).toBe(426);
  });

  it("adapts poster and collection tile columns across Duo inner portrait, inner landscape and iPad", () => {
    // Duo inner portrait (669 × 951): compact split, 4 poster columns, 3 tile columns.
    const duoPortrait = layoutProfile({ width: 669, height: 951, fontScale: 1 });

    expect(duoPortrait.surface).toBe("compact");
    expect(duoPortrait.split).toBe(false);
    expect(duoPortrait.posterColumns).toBe(4);
    expect(duoPortrait.tileColumns).toBe(3);

    // Duo inner landscape (951 × 669): split layout, 5 poster columns, 4 tile columns.
    const duoLandscape = layoutProfile({ width: 951, height: 669, fontScale: 1 });

    expect(duoLandscape.surface).toBe("expanded");
    expect(duoLandscape.split).toBe(true);
    expect(duoLandscape.posterColumns).toBe(5);
    expect(duoLandscape.tileColumns).toBe(4);
    expect(duoLandscape.listWidth).toBe(456);
    expect(duoLandscape.gutter).toBe(20);
    expect(duoLandscape.formMaxWidth).toBe(560);

    // iPad landscape (1376 × 1032): 7 poster columns, 5 tile columns.
    const ipadLandscape = layoutProfile({ width: 1376, height: 1032, fontScale: 1 });

    expect(ipadLandscape.posterColumns).toBe(7);
    expect(ipadLandscape.tileColumns).toBe(5);
    expect(ipadLandscape.listWidth).toBe(520);
    expect(ipadLandscape.gutter).toBe(32);

    // Accessibility text scales down column density and raises the split threshold to 1000 pt.
    expect(splitAt(951, 1.786)).toBe(false);
    expect(splitAt(1032, 1.786)).toBe(true);
    expect(posterColumnsFor(951, 1.786)).toBe(4);
    expect(tileColumnsFor(951, 1.786)).toBe(3);
  });

  it("computes Apple TV (tvOS) 10-foot overscan and grid metrics", () => {
    const tv = layoutProfile({ width: 1920, height: 1080, fontScale: 1, tv: true });

    expect(tv.surface).toBe("tv");
    expect(tv.split).toBe(true);
    expect(tv.gutter).toBe(48);
    expect(tv.posterColumns).toBe(7);
    expect(tv.tileColumns).toBe(5);
    expect(tv.shelfPosterWidth).toBe(200);
  });

  it("sizes Home hero side-by-side on Duo inner landscape without swallowing vertical space", () => {
    const compact = homeHeroLayout(382, 678, 1);

    expect(compact.split).toBe(false);
    expect(compact.stageWidth).toBe(350);

    const unfolded = homeHeroLayout(951, 669, 1);

    expect(unfolded.split).toBe(true);
    expect(unfolded.stageHeight).toBeLessThanOrEqual(Math.ceil(669 * 0.56) + 1);
    expect(unfolded.sideWidth).toBeGreaterThanOrEqual(260);
    expect(unfolded.stageWidth + unfolded.sideWidth + 16 + unfolded.gutter * 2).toBeLessThanOrEqual(
      951,
    );
  });

  it("splits Title Details into two columns on Duo inner landscape and caps backdrop on compact", () => {
    const compact = detailsLayout(382, 678, 1, true);

    expect(compact.split).toBe(false);
    expect(compact.backdropMaxHeight).toBeLessThanOrEqual(Math.round(678 * 0.44));

    const seriesSplit = detailsLayout(951, 669, 1, true);

    expect(seriesSplit.split).toBe(true);
    expect(seriesSplit.secondaryWidth).toBeGreaterThan(seriesSplit.primaryWidth);

    const movieSplit = detailsLayout(951, 669, 1, false);

    expect(movieSplit.split).toBe(true);
    expect(movieSplit.primaryWidth).toBeGreaterThan(movieSplit.secondaryWidth);
  });

  it("handles Watch controls and orientation lock cleanly across Duo fold/unfold", () => {
    // Regular iPhone portrait locks landscape for movies.
    const phone = watchLayout(402, 874, { left: 0, right: 0 }, 1);

    expect(phone.lockLandscape).toBe(true);
    expect(phone.wide).toBe(false);
    expect(phone.panelMaxWidth).toBeNull();

    // Duo outer closed panel locks landscape and respects the 84 pt right rail.
    const duoOuter = watchLayout(466, 678, { left: 0, right: 84 }, 1);

    expect(duoOuter.rightRail).toBe(true);
    expect(duoOuter.contentWidth).toBe(382);
    expect(duoOuter.lockLandscape).toBe(true);
    expect(duoOuter.wide).toBe(false);

    // Duo inner unfolded (both portrait & landscape) keeps user orientation and centers panel when wide.
    const duoInnerLandscape = watchLayout(951, 669, { left: 0, right: 0 }, 1);

    expect(duoInnerLandscape.lockLandscape).toBe(false);
    expect(duoInnerLandscape.wide).toBe(true);
    expect(duoInnerLandscape.panelMaxWidth).toBe(760);

    const duoInnerPortrait = watchLayout(669, 951, { left: 0, right: 0 }, 1);

    expect(duoInnerPortrait.lockLandscape).toBe(false);
    expect(duoInnerPortrait.wide).toBe(true);
  });

  it("computes consistent poster, tile and list widths", () => {
    expect(posterWidthFor(382, 3)).toBe(110);
    expect(posterWidthFor(951, 5, 20)).toBe(174);
    expect(tileWidthFor(382, 2)).toBe(170);
    expect(tileWidthFor(951, 4, 20)).toBe(220);
    expect(listColumnWidth(1032, 1)).toEqual({ split: true, width: 468, gutter: 24 });
  });
});
