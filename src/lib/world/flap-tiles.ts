// Split-flap lettering for the trigger's machines, made as the tower's page
// names are (page-world/menu/name-tiles.ts): a white tile for each letter,
// split across its middle, the letter lying flat on it in ink; a number on a
// square aqua tile. The machines say MENU, and the lift's display shows the
// page's number, in the menu's own lettering.

import * as THREE from 'three';
import { textGeometry, textShapes } from '#lib/scene/geometry.ts';
import { TEXT_SCALE_X, TEXT_SCALE_Y } from '#lib/scene/page-world/constants.ts';
import { TILES } from '#lib/scene/page-world/menu/constants.ts';
import { capUnit } from '#lib/scene/page-world/menu/plan.ts';
import type { Rig } from './rig.ts';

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

/** The lettering's scale along and up the text for capitals `cap` tall, the world's proportions. */
function scaleFor(cap: number) {
	const sy = cap / capUnit();
	return { sx: (sy * TEXT_SCALE_X) / TEXT_SCALE_Y, sy };
}

/** Flat lettering on a tile's front, centred on (x, y). */
function printed(
	rig: Rig,
	text: string,
	cap: number,
	x: number,
	y: number,
	holder: THREE.Object3D
) {
	const { sx, sy } = scaleFor(cap);
	const { a, b } = spanOf(text, sx, sy);
	const g = textGeometry(text, 'heavy', sx, sy, TILES.depth, 0, TILES.track);
	g.translate(x - (a + b) / 2, y - cap / 2, TILES.depth + 0.02);
	// No ink round small printed letters: it fills their counters.
	rig.part(g, rig.m.ink, holder, false, false);
}

/**
 * A word on flap tiles, in text space: x along the word from 0, y up, the
 * tiles' fronts at z = 0 and their backs at -TILES.out. Tiles `h` tall, `w`
 * wide, `gap` apart. Returns the group and the word's length.
 */
export function flapWord(rig: Rig, word: string, h: number, w: number, gap: number) {
	const holder = new THREE.Group();
	const letters = [...word.toUpperCase()];
	let widest = 0;
	const unit = scaleFor(1);
	for (const ch of new Set(letters)) {
		const { a, b } = spanOf(ch, unit.sx, unit.sy);
		widest = Math.max(widest, b - a);
	}
	const cap = Math.min(TILES.letter * h, (TILES.fit * w) / widest);
	letters.forEach((ch, i) => {
		const x0 = i * (w + gap);
		for (const [a, b] of [
			[-h / 2, -TILES.split / 2],
			[TILES.split / 2, h / 2]
		])
			rig.part(
				new THREE.BoxGeometry(w, b - a, TILES.out).translate(
					x0 + w / 2,
					(a + b) / 2,
					-TILES.out / 2
				),
				rig.m.tile,
				holder
			);
		printed(rig, ch, cap, x0 + w / 2, 0, holder);
	});
	return { holder, length: letters.length * w + (letters.length - 1) * gap };
}

/** A number on one aqua tile `w` by `h`, centred on the origin (text space as flapWord's). */
export function numberTile(rig: Rig, digits: string, w: number, h: number) {
	const holder = new THREE.Group();
	rig.part(
		new THREE.BoxGeometry(w, h, TILES.out).translate(0, 0, -TILES.out / 2),
		rig.m.number,
		holder
	);
	// (No digits: a blank tile.)
	if (!digits) return holder;
	const { sx, sy } = scaleFor(1);
	const { a, b } = spanOf(digits, sx, sy);
	const cap = Math.min(TILES.digits * 1.5 * h, (0.8 * w) / (b - a));
	printed(rig, digits, cap, 0, 0, holder);
	return holder;
}
