// Which cell edges of a flat run of cubes are inked. In the key art a flat
// stretch of floor or wall is not ruled cell by cell: it reads as blocks of a
// few sizes side by side (a third to a half of the edges between cells are
// inked), and every line runs whole from one corner to the next, never
// stopping half way across a face. So each plane is cut into blocks: tiles
// of BLOCKS.tile cells (set off by a different amount on each plane, so their
// edges do not line up), each cut in two, and the pieces again, at a random
// place across the longer side, until a piece is no more than 1, 2 or 3 cells
// across (BLOCKS.sides gives the chances of 1 and of 1 or 2). Lines fall only
// on the cuts. It is fixed to the world, so it holds still as the page
// scrolls. Outlines and creases are always inked. The cube terrain is cut
// the same way on the CPU (page-world/edge-masks.ts) and passes its result
// in per cube.
export const BLOCKS = { tile: 12, sides: [0.3, 0.75] } as const;

/** blockOf and inBlock. Needs hash3 (noise.ts) before it. */
export const blocksGlsl = /* glsl */ `
float blockHash( int a, int b, int seed ) {
	return float( hash3( ivec3( a, b, seed ) ) & 65535u ) / 65536.0;
}
// The block (x, y, width, height, in cells) holding cell c of a plane (see
// BLOCKS). Planes are numbered facing * 4096 + layer: facing along axis 0 x,
// 1 -y or 2 z, layer cells out; cells counted along the other two axes in
// x, y, z order.
ivec4 blockOf( ivec2 c, int plane ) {
	int T = ${BLOCKS.tile};
	ivec2 o = ivec2( int( blockHash( plane, 0, 81 ) * float( T ) ), int( blockHash( plane, 1, 81 ) * float( T ) ) );
	ivec4 r = ivec4( ivec2( floor( vec2( c - o ) / float( T ) ) ) * T + o, T, T );
	for ( int k = 0; k < 16; k ++ ) {
		int id = int( hash3( ivec3( plane, r.x * 16 + r.z, r.y * 16 + r.w ) ) & 16777215u );
		float size = blockHash( id, 1, 83 );
		int side = size < ${BLOCKS.sides[0].toFixed(3)} ? 1 : ( size < ${BLOCKS.sides[1].toFixed(3)} ? 2 : 3 );
		if ( r.z <= side && r.w <= side ) break;
		bool acrossX = r.z > r.w || ( r.z == r.w && blockHash( id, 2, 83 ) < 0.5 );
		int len = acrossX ? r.z : r.w;
		// Somewhere about the middle, never at an end.
		int cut = clamp( len / 2 + int( floor( ( blockHash( id, 3, 83 ) - 0.5 ) * float( len ) * 0.7 + 0.5 ) ), 1, len - 1 );
		if ( acrossX ) {
			if ( c.x < r.x + cut ) r.z = cut;
			else { r.x += cut; r.z -= cut; }
		} else {
			if ( c.y < r.y + cut ) r.w = cut;
			else { r.y += cut; r.w -= cut; }
		}
	}
	return r;
}
bool inBlock( ivec2 c, ivec4 r ) {
	return c.x >= r.x && c.x < r.x + r.z && c.y >= r.y && c.y < r.y + r.w;
}
`;
