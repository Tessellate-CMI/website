// Section headings set in 3D in the title lettering, standing on the floor
// and running down to the right, as LLATE does, at about a third of its
// size. (The HTML heading stays for screen readers and search.)

import * as THREE from 'three';
import { CELL, COS_E, SIN_E } from '../iso.ts';
import { HEADING_SCALE, TEXT_DEPTH, TEXT_SCALE_Y } from './constants.ts';
import type { Kit } from './kit.ts';
import { buildWord } from './lettering.ts';
import type { Terrain } from './terrain.ts';
import type { PageWorldOptions } from './types.ts';
import type { View } from './view.ts';

export type Headings = ReturnType<typeof createHeadings>;

export function createHeadings(
	kit: Kit,
	world: THREE.Group,
	options: PageWorldOptions,
	view: View,
	terrain: Terrain
) {
	/** Each heading's run along the floor at scale 1. */
	const lengths: number[] = [];
	const groups = (options.headings ?? []).map((text) => {
		const g = new THREE.Group();
		const { holder, length } = buildWord(kit, text, { k: HEADING_SCALE });
		lengths.push(length);
		// Tops away from the viewer: the word's up runs along +z.
		holder.rotation.x = Math.PI / 2;
		g.add(holder);
		world.add(g);
		return g;
	});

	/** Each heading's shrink to fit the room beside it on screen (see fitTo). */
	const shrink: number[] = [];
	/** Headings grow a little on narrow screens, as exhibits do. */
	const growth = () => view.growth(options.grow?.headings ?? 1.6);
	const scaleOf = (n: number) => growth() * (shrink[n] ?? 1);

	/** Stand each heading at its spot (page pixels at scroll 0). Run at every layout pass. */
	const place = (spots: { x: number; y: number }[]) => {
		groups.forEach((g, n) => g.scale.setScalar(scaleOf(n)));
		spots.forEach((spot, n) => {
			const g = groups[n];
			if (!g) return;
			const p = view.floorPoint(spot.x, spot.y);
			g.position.set(p.x, p.y, 0.1);
			// No stack stands on the word or just round it.
			const i = Math.round(p.x / CELL);
			const j = Math.round(-p.y / CELL);
			const run = Math.ceil((lengths[n] * scaleOf(n)) / CELL);
			terrain.rules.clear.push([i - 2, i + run + 1, j - 3, j + 2]);
		});
	};

	/** Size on screen of heading n, in pixels: run (to the right) and drop plus cap height. */
	const size = (n: number) => {
		const k = HEADING_SCALE * scaleOf(n);
		const run = (lengths[n] ?? 0) * scaleOf(n);
		const cap = 0.75 * TEXT_SCALE_Y * k * COS_E;
		// The letters' depth runs back from their faces, down the screen.
		const depth = TEXT_DEPTH * k * Math.SQRT1_2 * SIN_E;
		return {
			w: (run * Math.SQRT1_2) / view.unitsPerPixel,
			h: (run * Math.SQRT1_2 * SIN_E + cap + depth) / view.unitsPerPixel,
			cap: cap / view.unitsPerPixel
		};
	};

	/**
	 * Shrink heading n, if need be, so it reaches no more than `room` pixels
	 * to the right on screen: its run, and past the last letter's face its
	 * depth, which runs back to the right too (left out, GETTING HERE and
	 * MAIN EVENTS ran to the screen's edge in 960-1024 px windows).
	 */
	const fitTo = (n: number, room: number) => {
		const k = HEADING_SCALE * growth();
		const full =
			(((lengths[n] ?? 0) * growth() + TEXT_DEPTH * k) * Math.SQRT1_2) / view.unitsPerPixel;
		shrink[n] = full > room ? Math.max(0.5, room / full) : 1;
	};

	return { place, size, fitTo };
}
