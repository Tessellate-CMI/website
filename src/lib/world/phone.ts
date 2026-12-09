// Phones: screens under 600 px wide get a closer camera (84 scene units
// across instead of 140, so a cube is 1.7 times the size). The home page
// stands its name up in two rows (TESSE against the right wall, LLATE on the
// floor in front of it) with the logo's stand and the clock under them. The
// menu tower covers the whole screen, and the trigger is the lift's call
// panel in the bottom-right corner (lift-panel.ts). Wider screens are unchanged.

import type { PageWorldOptions } from '#lib/scene/page-world.ts';

/** The phone layout's breakpoint, as the stylesheet's (max-width: 599px). */
export const PHONE_QUERY = '(max-width: 599px)';

export const isPhone = () => innerWidth < 600;

/**
 * Off phones, the world never draws smaller than this many pixels per scene
 * unit: 72% of a 1920 px screen's (140 units across). Narrower windows show
 * less of the world rather than all of it shrunk. Windows from ~1380 px up
 * are unchanged.
 */
export const MIN_PX_PER_UNIT = (1920 / 140) * 0.72;

/** Scene units across the view in a window (canvas) `w` pixels wide. */
export const viewWidth = (w = innerWidth) => (isPhone() ? 84 : Math.min(140, w / MIN_PX_PER_UNIT));

/**
 * Below 1200 px wide the home page's name no longer fits on one line at
 * MIN_PX_PER_UNIT. In a window no wider than it is tall (give or take) it
 * stands in two rows as on phones (TESSE against the right wall, LLATE in
 * front), rather than the whole world shrinking to fit it; a wide, short
 * window keeps one row (two would not fit its height) and shows a little more
 * of the world instead.
 */
export const TWO_ROW_QUERY = '(max-width: 1199px) and (max-aspect-ratio: 6/5)';
const twoRowHome = () => matchMedia(TWO_ROW_QUERY).matches;

/**
 * The page-world options a phone adds. On wider screens, only at the home
 * page's two-row widths: its two rows, and on every page the menu tower half
 * a screen down as the two-row home page has it, so the menu is the same
 * tower in the same place whichever page it opens on.
 */
export function phoneOptions(hero: boolean): Partial<PageWorldOptions> {
	if (!isPhone()) {
		if (!twoRowHome()) return {};
		return hero
			? { shift: [30, -37], portrait: { rows: 33, di: 13, dj: 6, cj: 3 }, menuMidScreen: true }
			: { menuMidScreen: true };
	}
	return {
		viewWidth: 84,
		minPxPerUnit: 0,
		// The screen's own resolution, up to 3. A phone 390 px across at 3
		// device pixels to the CSS pixel then draws 84 units at ~14 device px a
		// unit, the 1920 px screen's own scale, so the ink, the outlines and
		// the hatching come out as on that screen. Capped at 2 (the default)
		// it drew at two thirds of that, stretched to fit: heavier and softer.
		pixelRatio: 3,
		// The sun's shadow map, 2048 texels square instead of 4096: a quarter of
		// the memory and of the work each time it is drawn. On a phone it spans
		// about 480 scene units, so a texel is about one CSS pixel.
		shadowMap: 2048,
		// The camera's rest point, moved across and up the screen along the floor.
		shift: hero ? [30, -37] : [22, -24],
		grow: { stations: 1.3, headings: 1 },
		menuFit: true,
		portrait: hero ? { rows: 33, di: 13, dj: 6, cj: 3 } : undefined
	};
}
