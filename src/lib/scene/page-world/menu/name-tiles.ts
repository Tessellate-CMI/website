// The page names on the tower's right face, one to a row, as a split-flap
// board (see TILES in constants.ts). The other ways tried (plaques, neon,
// raised or painted letters, the title lettering) were not kept.

import * as THREE from 'three';
import { textGeometry, textShapes } from '../../geometry.ts';
import { CELL } from '../../iso.ts';
import { TEXT_SCALE_X, TEXT_SCALE_Y } from '../constants.ts';
import { palette } from '../../iso.ts';
import { NAME_PAD, NAME_TONES, NOTE_ROW, TILES, TILE_MARGIN } from './constants.ts';
import { createFlip, createTile, halfOf, type Flip } from './flip.ts';
import type { Parts } from './parts.ts';
import { capUnit, type TowerPlan } from './plan.ts';

/** A page's name on the tower: it steps out of the face along `normal` by `push`. */
export type Name = {
	holder: THREE.Object3D;
	base: THREE.Vector3;
	normal: THREE.Vector3;
	push: number;
	/** Its turning over to a callout, if it has one. */
	flip?: Flip;
};

/** A word standing by a page's name: it turns over to it, or `still`, has it underneath. */
export type Callouts = { words: (string | undefined)[]; still: boolean };

/** How wide some lettering's outlines run, from a to b along the text. */
function spanOf(text: string, sx: number, sy: number) {
	let a = Infinity;
	let b = -Infinity;
	for (const s of textShapes(text, 'heavy', sx, sy, TILES.track))
		for (const v of s.getPoints()) {
			a = Math.min(a, v.x);
			b = Math.max(b, v.x);
		}
	return { a, b };
}

/**
 * Build the names into `riser` (the part of the tower that rises), one row
 * each, from the tower's top down. `towerHeight` in scene units.
 */
export function buildNameTiles(
	parts: Parts,
	riser: THREE.Object3D,
	labels: string[],
	plan: TowerPlan,
	towerHeight: number,
	toneName = 'aqua',
	callouts: Callouts = { words: [], still: false }
): Name[] {
	const { part, flat } = parts;
	// The lettering's scale along and up the text, and a capital's height.
	const rel = plan.k / TEXT_SCALE_Y;
	const kx = TEXT_SCALE_X * rel;
	const ky = TEXT_SCALE_Y * rel;
	const cap = capUnit() * plan.k;
	const rowH = plan.row;
	// (On phones the names take the part of the covering face that is on screen.)
	const faceW = plan.nameFace ?? plan.width * CELL;
	const tones = NAME_TONES[toneName] ?? NAME_TONES.aqua;
	const tone = {
		tile: flat(tones.tile),
		num: flat(tones.num),
		plate: flat(tones.plate),
		text: flat(tones.text)
	};
	const calloutPlate = flat(palette.pink);

	// The board's sizes, the same in every row: the tiles' height, their
	// width (the longest name deciding it) and the letters' scale (the widest
	// letter deciding it).
	const tileH = rowH * TILES.row;
	const room = faceW - 2 * TILE_MARGIN - tileH - TILES.after;
	const most = Math.max(...labels.map((l) => l.length));
	const tileW = Math.min(TILES.wide * tileH, (room - (most - 1) * TILES.gap) / most);
	let widest = 0;
	for (const ch of new Set(labels.join('').toUpperCase())) {
		const { a, b } = spanOf(ch, kx, ky);
		widest = Math.max(widest, b - a);
	}
	const letterK = Math.min((TILES.letter * tileH) / cap, (TILES.fit * tileW) / widest);

	/** Flat lettering laid on a tile, centred on x, its middle at the tile's. */
	const printed = (
		text: string,
		k: number,
		x: number,
		material: THREE.Material,
		holder: THREE.Object3D
	) => {
		const { a, b } = spanOf(text, kx * k, ky * k);
		const g = textGeometry(text, 'heavy', kx * k, ky * k, TILES.depth, 0, TILES.track);
		g.translate(x - (a + b) / 2, cap / 2 - (cap * k) / 2, TILES.depth + 0.02);
		part(g, material, holder, false, false);
	};
	/** The scale a word's letters are set at on tiles `w` wide and `h` tall. */
	const scaleOn = (word: string, w: number, h: number) => {
		let wide = 0;
		for (const ch of new Set(word)) {
			const { a, b } = spanOf(ch, kx, ky);
			wide = Math.max(wide, b - a);
		}
		return Math.min((TILES.letter * h) / cap, (TILES.fit * w) / wide);
	};
	/**
	 * A tile from x0, `w` wide and `h` tall, in halves hinged at height `middle`,
	 * with `text` across them at scale `k`.
	 */
	const hinged = (
		text: string,
		k: number,
		[x0, w, h, middle]: [x0: number, w: number, h: number, middle: number],
		plate: THREE.Material,
		ink: THREE.Material,
		holder: THREE.Object3D
	) => {
		const x = x0 + w / 2;
		const flaps = createTile(holder, middle);
		const { a, b } = spanOf(text, kx * k, ky * k);
		const letters = textGeometry(text, 'heavy', kx * k, ky * k, TILES.depth, 0, TILES.track);
		letters.translate(x - (a + b) / 2, (-cap * k) / 2, TILES.depth + 0.02);
		for (const [half, side] of [
			[flaps.top, 1],
			[flaps.bottom, -1]
		] as const) {
			const tile = new THREE.BoxGeometry(w, (h - TILES.split) / 2, TILES.out);
			tile.translate(x, (side * (h + TILES.split)) / 4, -TILES.out / 2);
			part(tile, plate, half);
			part(halfOf(letters, side > 0), ink, half, false, false);
		}
		letters.dispose();
		return flaps;
	};
	/** A flap tile (x0..x1 by y0..y1, its front at z = 0), split across its middle. */
	const flap = (x0: number, x1: number, y0: number, y1: number, holder: THREE.Object3D) => {
		const middle = (y0 + y1) / 2;
		for (const [a, b] of [
			[y0, middle - TILES.split / 2],
			[middle + TILES.split / 2, y1]
		])
			part(
				new THREE.BoxGeometry(x1 - x0, b - a, TILES.out).translate(
					(x0 + x1) / 2,
					(a + b) / 2,
					-TILES.out / 2
				),
				tone.plate,
				holder
			);
	};

	// In text space: x along the face from where the name starts, y up from
	// its baseline, z out of the face.
	const left = -(NAME_PAD - TILE_MARGIN);
	const y0 = cap / 2 - tileH / 2;
	const y1 = cap / 2 + tileH / 2;
	const vy = -plan.j * CELL;
	/** How far a row is moved down by the callouts standing above it, in rows. */
	let noted = 0;
	return labels.map((label, row) => {
		const holder = new THREE.Group();
		// The number's tile is square, the row's height.
		const number = new THREE.Group();
		holder.add(number);
		const tile = new THREE.BoxGeometry(tileH, tileH, TILES.out).translate(
			left + tileH / 2,
			cap / 2,
			-TILES.out / 2
		);
		part(tile, tone.tile, number);
		const digits = String(row + 1).padStart(2, '0');
		const digitsK = (TILES.digits * tileH) / cap;
		printed(digits, digitsK, left + tileH / 2, tone.num, number);
		// Then a flap for each letter of the name.
		const first = left + tileH + TILES.after;
		const name = [...label.toUpperCase()];
		const length = name.length * (tileW + TILES.gap) - TILES.gap;
		const callout = callouts.words[row]?.toUpperCase();
		const above = noted;
		let flip: Flip | undefined;
		if (callout && !callouts.still) {
			// The callout's first letter takes the number's tile, and the others the
			// name's length, on narrower tiles if there are more of them.
			const [initial, ...others] = callout;
			const w = Math.min(tileW, (length + TILES.gap) / Math.max(1, others.length) - TILES.gap);
			const k = scaleOn(callout, w, tileH);
			const at = (n: number, wide: number) =>
				[first + n * (wide + TILES.gap), wide, tileH, cap / 2] as [number, number, number, number];
			const square: [number, number, number, number] = [left, tileH, tileH, cap / 2];
			const numberFlaps = hinged(digits, digitsK, square, tone.tile, tone.num, holder);
			flip = createFlip(
				[
					{ ...numberFlaps, whole: number },
					...name.map((ch, n) => hinged(ch, letterK, at(n, tileW), tone.plate, tone.text, holder))
				],
				[
					hinged(initial, k, square, calloutPlate, tone.text, holder),
					...others.map((ch, n) => hinged(ch, k, at(n, w), calloutPlate, tone.text, holder))
				]
			);
		} else
			name.forEach((ch, n) => {
				const x = first + n * (tileW + TILES.gap);
				flap(x, x + tileW, y0, y1, holder);
				printed(ch, letterK, x + tileW / 2, tone.text, holder);
			});
		if (callout && callouts.still) {
			// Small tiles under the name, as long as it; the rows below make room.
			noted += NOTE_ROW;
			const gap = TILES.gap / 2;
			const w = (length + gap) / callout.length - gap;
			const h = rowH * 0.42;
			const middle = y0 - rowH * 0.1 - h / 2;
			const k = scaleOn(callout, w, h);
			[...callout].forEach((ch, n) =>
				hinged(ch, k, [first + n * (w + gap), w, h, middle], calloutPlate, tone.text, holder)
			);
		}
		// Centred in its row, a cube below the top; along +y (up to the right
		// on screen), out of the right face towards +x.
		const baseline = (plan.topZ ?? towerHeight - CELL) - (row + above) * rowH - rowH / 2 - cap / 2;
		holder.matrixAutoUpdate = false;
		holder.matrix.makeBasis(
			new THREE.Vector3(0, 1, 0),
			new THREE.Vector3(0, 0, 1),
			new THREE.Vector3(1, 0, 0)
		);
		const base = new THREE.Vector3(
			plan.i * CELL + TILES.out,
			vy + NAME_PAD + (plan.lead ?? 0),
			baseline
		);
		holder.matrix.setPosition(base);
		riser.add(holder);
		return { holder, base, normal: new THREE.Vector3(1, 0, 0), push: 0, flip };
	});
}
