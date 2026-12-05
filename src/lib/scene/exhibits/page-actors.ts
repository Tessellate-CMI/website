// What moves on the About page's team exhibit and the Gallery's streams.

import type { ActorMaker } from './actor.ts';
import { numbered } from './model-parts.ts';
import { home, smooth, span } from './timing.ts';

/**
 * About, the team: the tower crane builds. A cube comes up out of the floor,
 * the hook comes down for it and lifts it, the jib swings it over to the
 * stack and sets it on top, and the stack sinks a cube's height into the
 * floor, so the next comes round to the same picture.
 */
export const towerCrane: ActorMaker = ({ byName }) => {
	const jib = byName('tower-jib');
	const cable = byName('tower-cable');
	const hook = byName('tower-hook');
	const cargo = byName('cargo');
	const stack = byName('stack');
	if (!jib || !cable || !hook || !cargo || !stack) return null;
	// Where things stand, from the model: the cube's size from its height off
	// the floor, the trolley's reach and the jib's height from the hook.
	const size = cargo.position.z * 2;
	const reach = hook.position.x;
	const hang = -cable.position.z;
	const block = 1.2;
	const top = jib.position.z;
	const pile = cargo.position.clone();
	const from = jib.rotation.z;
	// The stack stands under the trolley's other stop.
	stack.geometry.computeBoundingBox();
	const box = stack.geometry.boundingBox!;
	const sx = (box.min.x + box.max.x) / 2 - jib.position.x;
	const sy = (box.min.y + box.max.y) / 2 - jib.position.y;
	let to = Math.atan2(sy, sx);
	if (to - from > Math.PI) to -= Math.PI * 2;
	if (from - to > Math.PI) to += Math.PI * 2;
	const stackTop = box.max.z;
	/** The cable's length with the hook's foot at height z. */
	const reachDown = (z: number) => top - hang - block - z;
	const up = reachDown(stackTop + size + 1.5);
	const atPile = reachDown(size);
	const atStack = reachDown(stackTop + size);
	const PERIOD = 8;
	return (t) => {
		const u = t % PERIOD;
		// The jib: over the pile, to the stack (2.6 to 4.4), and back (6.6 to 8).
		const turn = smooth(span(u, 2.6, 4.4)) * (1 - smooth(span(u, 6.6, 8)));
		jib.rotation.z = from + (to - from) * turn;
		// The hook: down to the pile and up, then down to the stack and up.
		let len = up;
		if (u < 2.6) len = up + (atPile - up) * Math.sin(Math.PI * span(u, 1.0, 2.6));
		else if (u < 6.0) len = up + (atStack - up) * Math.sin(Math.PI * span(u, 4.4, 6.0));
		cable.scale.z = len;
		hook.position.z = -hang - len;
		// The cube: up out of the floor, onto the hook while it is carried, left
		// on the stack, and down into the floor with it (6.0 to 6.8).
		const sink = smooth(span(u, 6.0, 6.8)) * size;
		stack.position.z = -sink;
		if (u < 1.8) {
			cargo.visible = true;
			cargo.position.set(pile.x, pile.y, pile.z - size * (1 - home(span(u, 0, 1))));
		} else if (u < 5.2) {
			const a = jib.rotation.z;
			cargo.visible = true;
			cargo.position.set(
				jib.position.x + Math.cos(a) * reach,
				jib.position.y + Math.sin(a) * reach,
				top - hang - len - block - size / 2
			);
		} else if (u < 6.8) {
			cargo.position.set(
				jib.position.x + Math.cos(to) * reach,
				jib.position.y + Math.sin(to) * reach,
				stackTop + size / 2 - sink
			);
		} else cargo.visible = false;
	};
};

/** Gallery, the streams: the camcorder pans to and fro, its red light blinking. */
export const camcorder: ActorMaker = ({ byName }) => {
	const cam = byName('camcorder');
	if (!cam) return null;
	const turn = cam.rotation.z;
	const light = byName('rec-light');
	return (t) => {
		cam.rotation.z = turn + Math.sin(t * 0.6) * 0.35;
		if (light) light.visible = t % 1.4 < 0.8;
	};
};

/** Gallery, the streams: the video plays, its progress bar filling, and starts over. */
export const videoProgress: ActorMaker = ({ byName }) => {
	const bar = byName('progress');
	return bar ? (t) => (bar.scale.x = Math.max(0.02, span(t % 9, 0, 8))) : null;
};

/** Gallery, the streams: hearts float up off the phone one after another. */
export const risingHearts: ActorMaker = (parts) => {
	const hearts = numbered(parts, 'heart');
	if (!hearts.length) return null;
	const start = hearts.map(([h]) => h.position.clone());
	const PERIOD = 3;
	return (t) => {
		hearts.forEach(([h], n) => {
			const f = ((t + (n * PERIOD) / hearts.length) % PERIOD) / PERIOD;
			const size = smooth(span(f, 0, 0.15)) * (1 - smooth(span(f, 0.7, 1)));
			h.visible = size > 0.01;
			h.scale.setScalar(Math.max(0.01, size));
			h.position.z = start[n].z + f * 11;
			h.position.x = start[n].x + Math.sin(f * Math.PI * 2 + n) * 1.4;
			h.rotation.z = Math.sin(f * Math.PI * 2 + n) * 0.4;
		});
	};
};
