// The page names on the tower's right face, one to a row, as a split-flap
// board (see TILES in constants.ts). The other ways tried (plaques, neon,
// raised or painted letters, the title lettering) were not kept.

import * as THREE from 'three';
import { textGeometry, textShapes } from '../../geometry.ts';
import { CELL } from '../../iso.ts';
import { TEXT_SCALE_X, TEXT_SCALE_Y } from '../constants.ts';
import { NAME_PAD, NAME_TONES, TILES, TILE_MARGIN } from './constants.ts';
import type { Parts } from './parts.ts';
import { capUnit, type TowerPlan } from './plan.ts';

/** A page's name on the tower: it steps out of the face along `normal` by `push`. */
export type Name = {
	holder: THREE.Object3D;
	base: THREE.Vector3;
	normal: THREE.Vector3;
	push: number;
};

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
	toneName = 'aqua'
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
	return labels.map((label, row) => {
		const holder = new THREE.Group();
		// The number's tile is square, the row's height.
		const tile = new THREE.BoxGeometry(tileH, tileH, TILES.out).translate(
			left + tileH / 2,
			cap / 2,
			-TILES.out / 2
		);
		part(tile, tone.tile, holder);
		const digits = String(row + 1).padStart(2, '0');
		printed(digits, (TILES.digits * tileH) / cap, left + tileH / 2, tone.num, holder);
		// Then a flap for each letter of the name.
		const first = left + tileH + TILES.after;
		[...label.toUpperCase()].forEach((ch, n) => {
			const x = first + n * (tileW + TILES.gap);
			flap(x, x + tileW, y0, y1, holder);
			printed(ch, letterK, x + tileW / 2, tone.text, holder);
		});
		// Centred in its row, a cube below the top; along +y (up to the right
		// on screen), out of the right face towards +x.
		const baseline = (plan.topZ ?? towerHeight - CELL) - row * rowH - rowH / 2 - cap / 2;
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
		return { holder, base, normal: new THREE.Vector3(1, 0, 0), push: 0 };
	});
}
