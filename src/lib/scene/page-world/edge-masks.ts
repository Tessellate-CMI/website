// Line work: which edges of the terrain's cubes get a line.
//
// The key art's lines are Blender's line art: always round the outside of
// every solid and in its creases, but between two cubes lying flush only
// where one block of a flat run meets the next (see BLOCKS in materials.ts).
// Each cube is told which edges of the three faces the camera sees (+x, -y,
// +z) to draw, in its `aEdges` (read by the cube material's EDGE_MASK): bit
// 4f + e for face f and edge e (towards -B, +B, -C, +C, the face's two axes
// in x, y, z order), and bit 12 + 4f + e where that face draws the whole
// stroke because no face in sight takes the other half (an outline, or a
// crease against the room, whose planes ink only their own blocks). Cells
// are counted (i, j, k) = (x, -y, z) / CELL, so the three faces in sight
// look along +i, +j and +k.

import { BLOCKS } from '../materials.ts';
import { CELL, hash } from '../iso.ts';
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
	/** Blocks found so far, by plane and cell (finding one takes a few hashes). */
	const blocks = new Map<number, [number, number, number, number]>();

	/**
	 * The block [x, y, width, height] holding cell (u, v) of a plane (see
	 * BLOCKS in materials.ts, whose shader cuts the room's planes the same
	 * way): a tile cut in two, again and again, somewhere about its middle,
	 * until it is small enough. Planes are numbered facing * 4096 + layer, as
	 * there.
	 */
	const blockAt = (u: number, v: number, plane: number) => {
		const key = (plane * 4096 + u + 2) * 4096 + v + 2;
		const known = blocks.get(key);
		if (known) return known;
		const T: number = BLOCKS.tile;
		const ox = Math.floor(hash(plane, 0, 81) * T);
		const oy = Math.floor(hash(plane, 1, 81) * T);
		let x = Math.floor((u - ox) / T) * T + ox;
		let y = Math.floor((v - oy) / T) * T + oy;
		let w = T;
		let h = T;
		for (let k = 0; k < 16; k++) {
			const id = Math.floor(hash(plane * 31 + x * 16 + w, y * 16 + h, 82) * 16777216);
			const size = hash(id, 1, 83);
			const side = size < BLOCKS.sides[0] ? 1 : size < BLOCKS.sides[1] ? 2 : 3;
			if (w <= side && h <= side) break;
			const acrossX = w > h || (w === h && hash(id, 2, 83) < 0.5);
			const len = acrossX ? w : h;
			// Somewhere about the middle, never at an end.
			const cut = Math.min(
				Math.max(Math.floor(len / 2) + Math.floor((hash(id, 3, 83) - 0.5) * len * 0.7 + 0.5), 1),
				len - 1
			);
			if (acrossX) {
				if (u < x + cut) w = cut;
				else {
					x += cut;
					w -= cut;
				}
			} else if (v < y + cut) h = cut;
			else {
				y += cut;
				h -= cut;
			}
		}
		const block: [number, number, number, number] = [x, y, w, h];
		blocks.set(key, block);
		return block;
	};

	/** Whether flush neighbours `at` and `next`, on the face looking along `facing`, are one block. */
	const oneBlock = (at: V3, next: V3, facing: number) => {
		const [a, b] = facing === 0 ? [1, 2] : facing === 1 ? [0, 2] : [0, 1];
		const [x, y, w, h] = blockAt(at[a], at[b], facing * 4096 + at[facing] + 1);
		return next[a] >= x && next[a] < x + w && next[b] >= y && next[b] < y + h;
	};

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
						} else if (Math.min(...next) < 0 || !oneBlock(at, next, face)) mask |= bit;
					});
				}
				out[n] = mask;
			});
			pool.edges.needsUpdate = true;
		}
	};
}
