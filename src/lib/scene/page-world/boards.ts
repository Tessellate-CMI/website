// The page's text is printed on boards standing in the world, like the
// exhibits' labels: a board behind each block of text, on two posts, its
// face turned to the viewer so it lies just behind the text on screen. The
// boards go down into the floor, with the props, while the menu stands.

import * as THREE from 'three';
import { edgesGeometry } from '../edges.ts';
import { hullGeometry } from '../geometry.ts';
import { CELL, COS_E } from '../iso.ts';
import type { Kit } from './kit.ts';
import type { Terrain } from './terrain.ts';
import type { Box } from './types.ts';
import type { View } from './view.ts';

export type Boards = ReturnType<typeof createBoards>;

/** How far the board's foot stands above the floor, and how thick it is. */
const RAISE = CELL * 0.8;
const THICKNESS = 1.4;
const POST = 0.9;

export function createBoards(kit: Kit, world: THREE.Group, view: View, terrain: Terrain) {
	const group = new THREE.Group();
	world.add(group);
	/** Geometry made for the boards now standing (rebuilt at every layout pass). */
	const parts: { dispose(): void }[] = [];
	/** The tallest board's top, so they can all sink out of sight together. */
	let top = 0;

	const clearAway = () => {
		for (const p of parts) p.dispose();
		parts.length = 0;
		group.clear();
		top = 0;
	};

	/** A white block, inked and outlined, in board g's space. */
	const part = (geo: THREE.BufferGeometry, g: THREE.Group, x: number, y: number, z: number) => {
		const edges = edgesGeometry(geo, 30);
		const shell = hullGeometry(geo);
		parts.push(geo, edges, shell);
		const mesh = new THREE.Mesh(geo, kit.materials.white);
		mesh.position.set(x, y, z);
		mesh.castShadow = true;
		mesh.receiveShadow = true;
		mesh.add(new THREE.LineSegments(edges, kit.lines), new THREE.Mesh(shell, kit.hull));
		g.add(mesh);
	};

	/** Stand a board behind each box of text (page pixels at scroll 0). Run at every layout pass. */
	const build = (boxes: Box[]) => {
		clearAway();
		const upp = view.unitsPerPixel;
		for (const b of boxes) {
			// Across the screen, and up it (a unit of height is cos E on screen).
			const w = (b.x1 - b.x0) * upp;
			const h = ((b.y1 - b.y0) * upp) / COS_E;
			// The floor under the middle of the board's bottom edge.
			const foot = view.floorPoint((b.x0 + b.x1) / 2, b.y1 + (COS_E * RAISE) / upp);
			const g = new THREE.Group();
			g.position.set(foot.x, foot.y, 0);
			// Local x runs across the screen; local y away from the viewer.
			g.rotation.z = Math.PI / 4;
			part(new THREE.BoxGeometry(w, THICKNESS, h), g, 0, THICKNESS / 2, RAISE + h / 2);
			for (const side of [-1, 1]) {
				const along = side * w * 0.36;
				part(new THREE.BoxGeometry(POST, POST, RAISE), g, along, THICKNESS / 2, RAISE / 2);
				// No stack of the floor's cubes grows up through a post: the cells
				// round its foot are kept clear (across the screen is +x, -y).
				const i = Math.floor((foot.x + along * Math.SQRT1_2) / CELL);
				const j = Math.floor(-(foot.y + along * Math.SQRT1_2) / CELL);
				terrain.rules.clear.push([i - 1, i + 1, j - 1, j + 1]);
			}
			group.add(g);
			top = Math.max(top, RAISE + h);
		}
	};

	return {
		group,
		build,
		/** The tallest board's top. */
		top: () => top,
		dispose: clearAway
	};
}
