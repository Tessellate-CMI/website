// A row of the menu that turns over to a second word and back, as a
// split-flap board does (03 EVENTS, REGISTER). The whole row turns at once:
// the top halves fall, baring the next word's behind them, and land as the
// next word's bottom halves. The two words need not have as many letters.

import * as THREE from 'three';
import { progress, smootherstep } from '../motion.ts';
import { FLIP } from './constants.ts';

/**
 * How far back a half lies while the falling one is flat over it, or its
 * letters would show through (less than a tile's thickness, TILES.out).
 */
const UNDER = 0.45;
/**
 * A letter's tile, its halves hinged at the middle. One with a `whole` shows that instead while it is at rest (the row's
 * number, which has no split across it).
 */
export type Tile = {
	top: THREE.Group;
	bottom: THREE.Group;
	whole?: THREE.Object3D;
};

/** An empty tile whose hinge is at height `middle` of `holder`. */
export function createTile(holder: THREE.Object3D, middle: number): Tile {
	const half = () => {
		const group = new THREE.Group();
		group.position.y = middle;
		holder.add(group);
		return group;
	};
	return { top: half(), bottom: half() };
}

/**
 * The part of flat lettering above (or below) y = 0: each triangle that
 * crosses it is cut there.
 */
export function halfOf(geometry: THREE.BufferGeometry, above: boolean): THREE.BufferGeometry {
	const whole = geometry.index ? geometry.toNonIndexed() : geometry;
	const from = whole.getAttribute('position');
	const out: number[] = [];
	const inside = (v: THREE.Vector3) => (above ? v.y >= 0 : v.y <= 0);
	for (let i = 0; i < from.count; i += 3) {
		const corners = [0, 1, 2].map((n) => new THREE.Vector3().fromBufferAttribute(from, i + n));
		const kept: THREE.Vector3[] = [];
		corners.forEach((a, n) => {
			const b = corners[(n + 1) % 3];
			if (inside(a)) kept.push(a);
			if (inside(a) !== inside(b)) kept.push(a.clone().lerp(b, a.y / (a.y - b.y)));
		});
		for (let n = 2; n < kept.length; n++)
			for (const v of [kept[0], kept[n - 1], kept[n]]) out.push(v.x, v.y, v.z);
	}
	if (whole !== geometry) whole.dispose();
	return new THREE.BufferGeometry().setAttribute(
		'position',
		new THREE.Float32BufferAttribute(out, 3)
	);
}

export type Flip = ReturnType<typeof createFlip>;

export function createFlip(first: Tile[], second: Tile[]) {
	const place = (half: THREE.Group, visible: boolean, angle = 0, back = 0) => {
		half.visible = visible;
		half.rotation.x = angle;
		half.position.z = -back;
	};
	/** Show one word, at rest. */
	const rest = (word: Tile[], other: Tile[]) => {
		for (const [tiles, showing] of [
			[word, true],
			[other, false]
		] as const)
			for (const { top, bottom, whole } of tiles) {
				for (const half of [top, bottom]) place(half, showing && !whole);
				if (whole) whole.visible = showing;
			}
	};
	/** Show the row `turned` (0 to 1) of the way from one word to the other. */
	const pose = (from: Tile[], to: Tile[], turned: number) => {
		const angle = Math.PI * turned;
		const falling = turned < 0.5;
		for (const { whole } of [...from, ...to]) if (whole) whole.visible = false;
		for (const { top, bottom } of from) {
			place(top, falling, angle);
			place(bottom, true, 0, UNDER * Math.max(0, -Math.cos(angle)));
		}
		for (const { top, bottom } of to) {
			place(top, true, 0, UNDER * Math.max(0, Math.cos(angle)));
			place(bottom, !falling, angle - Math.PI);
		}
	};
	rest(first, second);

	/** The word showing (or, mid-turn, the one turning away). */
	let shown = first;
	/** When the turn under way began, or null; and when the word showing landed. */
	let turningFrom: number | null = null;
	let landed = 0;
	/** Whether the menu has been pointed at since it opened. */
	let touched = false;
	/** Whether it is pointed at now, and since when it has been so (or not). */
	let wasHot = false;
	let hotSince = 0;

	/**
	 * Pose the row at time `now` (seconds). While any row of a `standing` menu is
	 * pointed at (`hot`), it shows the second word, and after that the first; it
	 * waits for the pointer to settle, and rests between turns, so a pointer
	 * darting on and off does not set it flapping.
	 * Until the menu is first pointed at, it turns to and fro by itself. Returns
	 * true while it is turning.
	 */
	const update = (now: number, standing: boolean, hot: boolean) => {
		if (!standing) {
			if (shown !== first || turningFrom !== null) rest(first, second);
			shown = first;
			turningFrom = null;
			landed = now;
			touched = false;
			wasHot = false;
			return false;
		}
		if (hot !== wasHot) hotSince = now;
		wasHot = hot;
		if (hot) touched = true;
		const other = shown === first ? second : first;
		if (turningFrom === null) {
			const due = touched
				? hot !== (shown === second) &&
					now - hotSince >= (hot ? FLIP.settleOn : FLIP.settleOff) &&
					now - landed >= FLIP.rest
				: now - landed >= (shown === first ? FLIP.first : FLIP.second);
			if (!due) return false;
			turningFrom = now;
		}
		const turned = progress(now, turningFrom, turningFrom + FLIP.turn);
		if (turned < 1) {
			pose(shown, other, smootherstep(turned));
			return true;
		}
		rest(other, shown);
		shown = other;
		turningFrom = null;
		landed = now;
		return false;
	};
	return { update };
}
