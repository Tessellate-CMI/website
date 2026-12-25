// The menu tower's measures and timings. (The thinking behind the motion is
// in docs/mockups/motion.md.)

import { radiusOf } from '../../clockwork.ts';
import { CELL, palette, pinkRamp } from '../../iso.ts';

/** The lift's gear: the clock's teeth, drawn larger so they read at this size. */
const GEAR_TEETH = 24;
const GEAR_SCALE = 2.2;
const GEAR_PITCH_RADIUS = radiusOf(GEAR_TEETH) * GEAR_SCALE;
export const GEAR = {
	teeth: GEAR_TEETH,
	scale: GEAR_SCALE,
	pitchRadius: GEAR_PITCH_RADIUS,
	/** The distance from one tooth to the next along the pitch circle (and the rack). */
	tooth: (Math.PI * 2 * GEAR_PITCH_RADIUS) / GEAR_TEETH,
	thickness: 1.8
};

/**
 * The page's trip to the menu, in seconds: longer for a longer way, between
 * min and max. The trigger takes over at `handOff` of the way.
 */
export const TRIP = { min: 0.3, max: 1.0, perPx: 1 / 3200, handOff: 0.7 };

// When each part of a move runs, in seconds from its start: [from, to].
/** Raising a tower on a dais: what stands in front goes down, the tower comes up. */
export const RAISE = { props: [0, 0.28], lift: [0, 0.62], end: 0.62 };
/** Lowering it again. */
export const LOWER = { lift: [0, 0.5], props: [0.34, 0.6], end: 0.6 };
/**
 * The tower takes the home page's logo's place, from a bunker (on the other
 * pages, the same spot). At rest nothing there is any different. Opening, the
 * ground over the bunker goes down into it, from the showcase outwards (the
 * showcase, its plinth, the stacks, and the pipes that feed it, which
 * withdraw into the floor), so the hole widens round the showcase; then the
 * tower comes up and fills it, and the floor closes round its foot ("lock").
 * Closing is the same backwards.
 */
export const BUNKER_OPEN = {
	sink: [0, 0.5],
	gear: [0.08, 0.38],
	lift: [0.42, 1.0],
	lock: [0.92, 1.16],
	end: 1.16
};
export const BUNKER_CLOSE = {
	lock: [0, 0.2],
	lift: [0.12, 0.6],
	gear: [0.5, 0.72],
	sink: [0.5, 1.0],
	end: 1.0
};
/** How far the bunker reaches forward of the tower (towards the viewer), in cells. */
export const BUNKER_FRONT = { i: 3, j: 5 };

/** A row of the names: 1.4 cubes (1.8 on the bunker's big tower). Capitals fill 56% of it. */
export const ROW = 1.4 * CELL;
export const BIG_ROW = 1.8 * CELL;
export const CAP = 0.56 * ROW;
/** The margin before a name on the tower's face. */
export const NAME_PAD = 0.8 * CELL;
/** The margin round the tiles on the face. */
export const TILE_MARGIN = 0.35 * CELL;

/**
 * The names are a split-flap board: the page's number on a square tile, then
 * a tile for each letter of its name, split across its middle, the letter
 * centred on it. Tiles are `row` of their row tall, so a band of the face
 * shows between rows; at most `wide` of that wide, `gap` apart, the longest
 * name deciding the width for every row. Every letter is set at one size:
 * capitals `letter` of the tile's height, or less if the widest letter would
 * not keep `fit` of its tile. The numbers fill `digits` of their tile's
 * height. Letters and numbers lie flat on their tiles with no ink outline
 * (outlined, the counters filled in and the slashed zero read as a dot).
 */
export const TILES = {
	row: 0.72,
	wide: 0.8,
	gap: 0.5,
	letter: 0.5,
	fit: 0.74,
	digits: 0.42,
	/** Extra space after each letter, in the font's units. */
	track: 0.05,
	/** How thick the printed letters are. */
	depth: 0.12,
	/** The split across each tile's middle. */
	split: 0.12,
	/** How far the tiles stand out of the face. */
	out: 0.9,
	/** Between the number's tile and the name's first. */
	after: 0.6
};

/**
 * A row with a callout turns over to it while any row is pointed at. It waits
 * until the pointer has been on the rows for `settleOn` seconds, or off them
 * for `settleOff`, and at least `rest` after its last turn. Until the menu is
 * first pointed at, it turns to and fro by itself, each word showing for
 * `first` and `second` seconds. A turn takes `turn`. (See flip.ts.) With
 * reduced motion the callout stands on small tiles under the name instead, in
 * a line NOTE_ROW of a row tall.
 */
export const FLIP = {
	first: 2.6,
	second: 1.8,
	turn: 0.45,
	settleOn: 0.15,
	settleOff: 0.4,
	rest: 0.5
};
export const NOTE_ROW = 0.55;

/**
 * The tiles' colour schemes (options.menu.nameTone): the number's tile, its
 * numerals, the letters' tiles and the letters. All from the palette, and
 * flat, so the face's shade does not darken them.
 */
export const NAME_TONES: Record<
	string,
	{ tile: string; num: string; plate: string; text: string }
> = {
	ink: { tile: palette.ink, num: palette.white, plate: palette.white, text: palette.ink },
	pink: { tile: palette.pink, num: palette.white, plate: palette.white, text: palette.ink },
	aqua: { tile: palette.aqua, num: palette.ink, plate: palette.white, text: palette.ink },
	mint: { tile: palette.ink, num: palette.white, plate: palette.aqua, text: palette.ink },
	blush: { tile: palette.pink, num: palette.white, plate: pinkRamp[3], text: palette.ink },
	night: { tile: palette.white, num: palette.ink, plate: palette.ink, text: palette.white }
};
