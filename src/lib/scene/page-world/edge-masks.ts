// Line work: which edges of the terrain's cubes get a line.
//
// The terrain is a grid of cubes, and every edge of every cube in sight is
// inked, as on the room's floor and walls (whose cells the shader rules). A
// face against another cube is hidden and gets none. Each cube is told which
// edges of the three faces the camera sees (+x, -y, +z) to draw, in its
// `aEdges` (read by the cube material's EDGE_MASK): bit 4f + e for face f and
// edge e (towards -B, +B, -C, +C, the face's two axes in x, y, z order), and
// bit 12 + 4f + e where that face draws the whole stroke because no face in
// sight takes the other half (an outline, or a crease against the room).
// Cells are counted (i, j, k) = (x, -y, z) / CELL, so the three faces in
// sight look along +i, +j and +k.

import { CELL } from '../iso.ts';
import type { CubeField } from '../cubes.ts';
import type { V3 } from './types.ts';

/** The way each face in sight looks: +i, +j, +k. */
const FACE_NORMAL: V3[] = [
	[1, 0, 0],
	[0, 1, 0],
	[0, 0, 1]
];
/** The four ways out of each face across its edges, in bit order. */
const FACE_EDGES: V3[][] = [
	[
		[0, 1, 0],
		[0, -1, 0],
		[0, 0, -1],
		[0, 0, 1]
	],
	[
		[-1, 0, 0],
		[1, 0, 0],
		[0, 0, -1],
		[0, 0, 1]
	],
	[
		[-1, 0, 0],
		[1, 0, 0],
		[0, 1, 0],
		[0, -1, 0]
	]
];

const cellKey = (i: number, j: number, k: number) => ((i + 2) * 4096 + (j + 2)) * 64 + (k + 2);

/** The cell a cube centred at (x, y, z) fills. */
const cellOf = (c: { x: number; y: number; z: number }): V3 => [
	Math.round((c.x - 3) / CELL),
	Math.round((-c.y - 3) / CELL),
	Math.round((c.z - 3) / CELL)
];

/** Something that writes every cube's edge mask, given all the pools that fill the grid. */
export function createEdgeInker() {
	/** Write the edge mask of every cube in `pools`, which between them fill the grid. */
	return (pools: CubeField[]) => {
		const filled = new Set<number>();
		for (const pool of pools) for (const c of pool.cubes) filled.add(cellKey(...cellOf(c)));
		// Behind the walls and under the floor is solid.
		const solidAt = (i: number, j: number, k: number) =>
			i < 0 || j < 0 || k < 0 || filled.has(cellKey(i, j, k));
		for (const pool of pools) {
			const out = pool.edges.array as Float32Array;
			pool.cubes.forEach((c, n) => {
				const at = cellOf(c);
				let mask = 0;
				for (let face = 0; face < 3; face++) {
					const up = FACE_NORMAL[face];
					// A face against another cube is hidden, but where it meets the
					// surface it shows through by a sliver of a pixel: no ink there.
					if (solidAt(at[0] + up[0], at[1] + up[1], at[2] + up[2])) continue;
					FACE_EDGES[face].forEach((d, e) => {
						const bit = 1 << (face * 4 + e);
						const next: V3 = [at[0] + d[0], at[1] + d[1], at[2] + d[2]];
						if (!solidAt(...next)) {
							// An outer edge. The face round the corner is out of sight
							// when it looks along -i, -j or -k.
							mask |= bit;
							if (d[0] + d[1] + d[2] < 0) mask |= bit << 12;
						} else if (solidAt(next[0] + up[0], next[1] + up[1], next[2] + up[2])) {
							// A crease. Against the room only this face draws it.
							mask |= bit;
							if (Math.min(next[0] + up[0], next[1] + up[1], next[2] + up[2]) < 0)
								mask |= bit << 12;
						} else mask |= bit;
					});
				}
				out[n] = mask;
			});
			pool.edges.needsUpdate = true;
		}
	};
}
