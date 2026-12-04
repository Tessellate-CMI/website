// The home page's two-row ("portrait") layout on tall screens: TESSE against
// the right wall, LLATE on the floor in front of it, and the stand, its
// machines and the clock moved together to stand under them.

import type { PageWorldOptions, Portrait } from './types.ts';

/** The portrait layout, if this is the home page and it uses one. */
export function portraitOf(options: PageWorldOptions): Portrait | null {
	return options.hero ? (options.portrait ?? null) : null;
}

/**
 * How far the home page's stand (with its machines) and its clock are moved,
 * in cells: by (i, j) together, the clock a further clockJ along j. All 0
 * outside the portrait layout.
 */
export function heroShiftOf(options: PageWorldOptions) {
	const p = portraitOf(options);
	return { i: p?.di ?? 0, j: p?.dj ?? 0, clockJ: p?.cj ?? 0 };
}
