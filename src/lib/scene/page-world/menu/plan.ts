// Where the menu tower lives, and how big it is. Every page keeps its menu at
// a fixed place on the grid, worked out at each layout pass from the window,
// the trigger's place and the page's text.

import * as THREE from 'three';
import { textGeometry } from '../../geometry.ts';
import { CELL, COS_E, SIN_E, Z_ON_SCREEN } from '../../iso.ts';
import { GALLERY_OUT, HERO_WIDTH, SCREEN_RIGHT_V, SCREEN_UP_V, STAND } from '../constants.ts';
import { portraitOf } from '../portrait.ts';
import type { Terrain } from '../terrain.ts';
import type { Box, PageWorldOptions } from '../types.ts';
import type { View } from '../view.ts';
import { BIG_ROW, CAP, GEAR, NAME_PAD, NOTE_ROW, ROW } from './constants.ts';

/**
 * The tower: a block of grid cubes `depth` cells along i, `width` cells along
 * j and `height` cubes tall, its near corner at cell (i, j) (it fills cells
 * i - depth to i - 1 and j - width to j - 1). The names are on its right
 * face (+x), the rack and gear at its left face's far end.
 */
export type TowerPlan = {
	i: number;
	j: number;
	depth: number;
	width: number;
	height: number;
	/** The lettering's scale, and the height of a row of names. */
	k: number;
	row: number;
	/** In the logo's bunker (the home page's spot), rather than on a dais. */
	bunker: boolean;
	/** Phones: the tower's right face covers the whole screen. */
	cover?: boolean;
	/** At rest out of sight under the floor, gear and all. */
	hidden?: boolean;
	/** Phones: where the names start along the face, how much of it they take, and row 0's top. */
	lead?: number;
	nameFace?: number;
	topZ?: number;
};

export type MenuHome = {
	plan: TowerPlan;
	/** The page's scroll with the tower in view. */
	scroll: number;
	/** How far the view closes in on the tower as it rises (1: not at all), about `pivot`. */
	zoom: number;
	pivot?: THREE.Vector3;
	/** The tower is taller than the screen: scroll so its names stand centred instead (see the menu's build). */
	centreNames?: boolean;
};

/** The height of a capital H in the title lettering at scale 1. */
export const capUnit = (() => {
	let unit = 0;
	return () => {
		if (unit) return unit;
		const g = textGeometry('H', 'heavy', 1, 1, 1);
		g.computeBoundingBox();
		unit = g.boundingBox!.max.y - g.boundingBox!.min.y;
		g.dispose();
		return unit;
	};
})();

/** The lettering's scale for capitals CAP tall. */
export const nameScale = () => CAP / capUnit();

/** How long a page's name runs at nameScale(). */
function nameWidth(text: string) {
	const k = nameScale();
	const g = textGeometry(text, 'heavy', k * 0.975, k, 1);
	g.computeBoundingBox();
	const w = g.boundingBox!.max.x;
	g.dispose();
	return w;
}

/**
 * The nearest cell (j) to the right-hand wall a tower on a dais may fill: a
 * cell clear of the pipes along the wall. Grown on a half-width window, the
 * tower ran into the wall, the pipes crossing its last names.
 */
const WALL_CLEAR = Math.ceil((GALLERY_OUT + 1) / CELL) + 1;

/** A box from cell corners and heights. */
const cellBox = (i0: number, i1: number, j0: number, j1: number, z0: number, z1: number) =>
	new THREE.Box3(
		new THREE.Vector3(i0 * CELL, -j1 * CELL, z0),
		new THREE.Vector3(i1 * CELL, -j0 * CELL, z1)
	);

/**
 * Where the menu lives, or null for no menu. Keeps its place clear of the
 * floor's stacks (in terrain.rules.clear). Run at each layout pass, after the
 * stations are placed.
 */
export function planMenuHome(
	options: PageWorldOptions,
	view: View,
	terrain: Terrain,
	/** The page's blocks of text, in page pixels. */
	keep: Box[],
	/** Phones: the page's scroll to raise the covering tower at, if not its own place. */
	riseAt: number | null = null
): MenuHome | null {
	if (!options.menu) return null;
	const labels = options.menu.labels.map((l) => l.toUpperCase());
	const widest = Math.max(...labels.map(nameWidth));
	// A callout that does not turn has a line of its own (see NOTE_ROW).
	const notes = options.reducedMotion ? (options.menu.callouts ?? []).filter(Boolean).length : 0;
	const rows = labels.length + notes * NOTE_ROW;
	let at = options.menu.at ?? 0;
	if (options.menuFit && riseAt !== null)
		return coveringTheScreen(view, rows, widest, riseAt / view.height);
	// Phones (and the home page's portrait, and every page beside it at those
	// widths): the bunker is built for the wide layout, so the tower stands
	// half a screen down instead.
	if ((portraitOf(options) || options.menuFit || options.menuMidScreen) && at === 'showcase')
		at = 0.5;
	if (at === 'showcase') return inTheBunker(options, view, rows, widest);
	if (options.menuFit) return coveringTheScreen(view, rows, widest, at);
	return onADais(options, view, terrain, keep, rows, widest, at);
}

/**
 * A big tower over the showcase's plinth and on forward from it: the
 * plinth's five cells deep, nine wide, its rows tall, the names as large as
 * the face takes. Nothing about the place changes at rest.
 */
function inTheBunker(
	options: PageWorldOptions,
	view: View,
	rows: number,
	widest: number
): MenuHome {
	const { width, height, unitsPerPixel } = view;
	const depth = STAND.to - STAND.from;
	const faceCells = 9;
	const row = BIG_ROW;
	const k = Math.min(
		((CAP / ROW) * row) / capUnit(),
		(nameScale() * (faceCells * CELL - 2 * NAME_PAD)) / widest
	);
	const plan: TowerPlan = {
		i: STAND.to,
		j: STAND.from + faceCells,
		depth,
		width: faceCells,
		height: Math.ceil(1 + (rows * row) / CELL + 0.5),
		k,
		row,
		bunker: true
	};
	// Scrolled just far enough that the tower's foot is on screen.
	const footY = view.pagePoint(plan.i * CELL, -plan.j * CELL, 0).y;
	const scroll = Math.max(0, Math.round(footY - (height - 56)));
	// The tower is the plinth's size whatever the window, so on a narrower
	// one it, and its names, are drawn smaller. As it rises the view closes
	// in on it, until the names are as large as on a 1920 px screen or the
	// tower fills the screen right of the trigger, centred there.
	const drawn = view.pageBox(
		new THREE.Box3(
			new THREE.Vector3((plan.i - depth) * CELL, -plan.j * CELL - 2 * GEAR.pitchRadius, 0),
			new THREE.Vector3(plan.i * CELL, -(plan.j - faceCells) * CELL, plan.height * CELL)
		),
		scroll
	);
	const left = options.menu!.origin().x + 70;
	const margin = 28;
	const fit = Math.min(
		(width - margin - left) / (drawn.x1 - drawn.x0),
		(height - 2 * margin) / (drawn.y1 - drawn.y0)
	);
	// In a short window (a wide laptop screen, say) the tower is taller than
	// the screen. It keeps its size (drawn smaller, it looked lost), and the
	// page stops short so the names stand centred top to bottom, its foot
	// running off the bottom: standing on its foot it ran off the top, the
	// first names with it. (Where the names are drawn is only known once
	// they are built: see the menu's build.)
	if (fit < 1) return { plan, scroll, zoom: 1, centreNames: true };
	const zoom = Math.max(1, Math.min(unitsPerPixel / (HERO_WIDTH / 1920), fit));
	if (zoom <= 1.02) return { plan, scroll, zoom: 1 };
	// The point that stays put on screen (see camera.ts): the one that takes
	// the tower's middle to the middle of that room.
	const cx = (drawn.x0 + drawn.x1) / 2;
	const cy = (drawn.y0 + drawn.y1) / 2;
	const sx = (left + width - margin) / 2;
	const sy = height / 2;
	const px = (sx - cx * zoom) / (1 - zoom);
	const py = (sy - cy * zoom) / (1 - zoom);
	const pivot = view
		.centerAt(scroll)
		.addScaledVector(SCREEN_RIGHT_V, (px - width / 2) * unitsPerPixel)
		.addScaledVector(SCREEN_UP_V, -(py - height / 2) * unitsPerPixel);
	return { plan, scroll, zoom, pivot };
}

/**
 * Phones: the tower covers the whole screen. Its right face fills it (its
 * near corner just off the left edge, its foot just below the bottom), so it
 * sweeps up from the bottom of the screen as it rises, and the names,
 * slanted on that face as on wide screens, run from just right of the
 * trigger's sliver to the right edge, as large as that allows. At rest it is
 * sunk out of sight, and nothing is kept clear for it: what stands in front
 * of it goes down as it rises, as for every tower.
 */
function coveringTheScreen(view: View, rows: number, widest: number, at: number | 'end'): MenuHome {
	const { width, height, unitsPerPixel } = view;
	const scroll = typeof at === 'number' ? Math.round(height * at) : 0;
	const cubePx = (CELL * Z_ON_SCREEN) / unitsPerPixel;
	const cellPx = (CELL * Math.SQRT1_2) / unitsPerPixel;
	// The near corner's foot on screen.
	const x0 = -6;
	const y0 = height + 10 + (width - x0 + 8) * SIN_E;
	const corner = view.groundUnder(x0, y0, scroll);
	// Along the face: face units per screen pixel, where the names start
	// (after the sliver) and end, and the tiles' margin.
	const along = CELL / cellPx;
	const xl = 48;
	const xr = width - 14;
	const margin = 0.35 * CELL;
	const lead = (xl - x0) * along - margin;
	const nameFace = (xr - x0) * along - lead + margin;
	// 80 px rows, the names as large as the row and the width allow.
	const row = (80 * unitsPerPixel) / Z_ON_SCREEN;
	const rise = (xr - xl) * SIN_E;
	const top = (height - (rows * 80 + rise)) / 2;
	const yb = y0 - (xl - x0) * SIN_E;
	return {
		plan: {
			i: Math.round(corner.x / CELL),
			j: Math.round(-corner.y / CELL),
			depth: 3,
			width: Math.ceil((width - x0 + 12) / cellPx) + 1,
			height: Math.ceil((y0 + 24) / cubePx) + 1,
			k: Math.min(
				((CAP / ROW) * row) / capUnit(),
				(nameScale() * (nameFace - 2 * margin)) / widest
			),
			row,
			bunker: false,
			cover: true,
			lead,
			nameFace,
			// Row 0's top; the tower then centres the block as drawn.
			topZ: ((yb - (top + rise)) * unitsPerPixel) / Z_ON_SCREEN
		},
		scroll,
		zoom: 1
	};
}

/**
 * A tower on a dais right of the trigger, all the names on its right face,
 * one to a row: the face as wide as the longest and a margin; the left face
 * carries the rack. At rest it shows as a one-cube dais with its gear half
 * sunk in front of it.
 */
function onADais(
	options: PageWorldOptions,
	view: View,
	terrain: Terrain,
	keep: Box[],
	rows: number,
	widest: number,
	at: number | 'end'
): MenuHome {
	const { width, height, unitsPerPixel } = view;
	const depth = 3;
	const cubePx = (CELL * Z_ON_SCREEN) / unitsPerPixel;
	const cellPx = (CELL * Math.SQRT1_2) / unitsPerPixel;
	let scroll =
		at === 'end'
			? Math.max(0, document.documentElement.scrollHeight - height)
			: Math.round(height * at);
	// Right of the trigger, with the gear between them clear of its drawing.
	const origin = options.menu!.origin();
	const gearOut = ((GEAR.pitchRadius + 1.5) * Math.SQRT1_2) / unitsPerPixel;
	const wantX = origin.x + Math.max(140, 3 * cellPx) + gearOut + depth * cellPx;
	const wantY = origin.y + 0.15 * cubePx;
	const spot = view.groundUnder(wantX, wantY, scroll);
	let ci = Math.round(spot.x / CELL);
	let cj = Math.round(-spot.y / CELL);

	// A narrower window draws the world smaller, and the names with it: on
	// half a 1920 px screen they were half the size and hard to read. The
	// tower grows by g to keep them as large as on that screen, as far as the
	// room right of the trigger and the screen's height allow. (If it then
	// stands in front of the page's name on the wall, the name goes down while
	// the menu stands: see clearing.ts.)
	const faceOf = (g: number) => Math.ceil((NAME_PAD + widest * g + NAME_PAD) / CELL);
	// Its height: a cube above the names (the dais at rest), the rows, and a
	// margin below.
	const tallOf = (g: number) => Math.ceil(1 + (rows * ROW * g) / CELL + 0.5);
	const fits = (g: number) => {
		if (cj - faceOf(g) < WALL_CLEAR || ci - depth < WALL_CLEAR) return false;
		const drawn = view.pageBox(cellBox(ci - depth, ci, cj - faceOf(g), cj, 0, tallOf(g) * CELL));
		return drawn.x1 <= width - 24 && drawn.y1 - drawn.y0 <= height - 96;
	};
	let g = Math.max(1, unitsPerPixel / (HERO_WIDTH / 1920));
	while (g > 1 && !fits(g)) g = Math.max(1, g - 0.05);
	// Where even that size will not fit (half a laptop screen: the tower ran
	// off the right edge, GALLERY's last letter with it), it steps left, up to
	// two cells into the floor before the trigger (the scroll still centres
	// it, so its gear stays low on the screen, under the trigger), and then is
	// set smaller, down to 3/4 of that size.
	for (let n = 0; n < 2 && !fits(g); n++) ci--;
	while (g > 0.75 && !fits(g)) g = Math.max(0.75, g - 0.05);
	const faceCells = faceOf(g);
	const tall = tallOf(g);
	// Even at its least it reaches the wall: it stands that much further from it.
	cj = Math.max(cj, faceCells + WALL_CLEAR);
	const gearCells = Math.ceil((2 * GEAR.pitchRadius + 2) / CELL);

	// Where the dais would be drawn behind a board of text (the page's
	// opening line often stands about there) or stand on an exhibit's base,
	// it rests out of sight under the floor instead, and comes up with the
	// tower when the menu opens (the boards go down then).
	const gap = 16;
	// The board behind the text reaches further down, on its posts.
	const below = gap + (2 * CELL * COS_E) / unitsPerPixel;
	/** Whether cell (i, j), filled to height z, is drawn where a board of text stands. */
	const behindText = (i: number, j: number, z: number) => {
		const b = view.pageBox(cellBox(i, i + 1, j, j + 1, 0, z));
		return keep.some(
			(text) =>
				b.x0 < text.x1 + gap &&
				b.x1 > text.x0 - gap &&
				b.y0 < text.y1 + below &&
				b.y1 > text.y0 - gap
		);
	};
	const onABase = terrain.rules.bases.some(
		([i0, i1, j0, j1]) =>
			ci - depth - 1 <= i1 && ci + 1 >= i0 && cj - faceCells - 1 <= j1 && cj + gearCells + 1 >= j0
	);
	const hidden = (() => {
		if (onABase) return true;
		// The dais, a cube high, and the gear in front of its left face's far end.
		for (let i = ci - depth; i < ci; i++)
			for (let j = cj - faceCells; j < cj; j++) if (behindText(i, j, CELL)) return true;
		for (let j = cj; j < cj + gearCells; j++)
			if (behindText(ci - depth, j, GEAR.pitchRadius + 1)) return true;
		return false;
	})();

	// Frame the whole tower: scroll so it stands centred top to bottom (its
	// middle level with a trigger halfway down the screen). Standing on its
	// foot, it ran off the top of wider screens.
	if (typeof at === 'number') {
		const drawn = view.pageBox(cellBox(ci - depth, ci, cj - faceCells, cj, 0, tall * CELL));
		scroll = Math.max(0, Math.round((drawn.y0 + drawn.y1) / 2 - height / 2));
	}
	// Its place is kept clear: the tower's footprint and a cell round it, and
	// the gear's slot with the floor in front of it.
	const clear = terrain.rules.clear;
	clear.push([ci - depth - 1, ci + 1, cj - faceCells - 1, cj + 1]);
	clear.push([ci - depth - 1, ci - depth + 3, cj, cj + gearCells + 1]);
	clear.push([ci, ci + 2, cj - faceCells - 1, cj + 1]);
	return {
		plan: {
			i: ci,
			j: cj,
			depth,
			width: faceCells,
			height: tall,
			k: nameScale() * g,
			row: ROW * g,
			bunker: false,
			hidden
		},
		scroll,
		zoom: 1
	};
}
