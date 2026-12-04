/** gridShadow: shadows from the floor's stacks, stepped cell by cell. */
export const gridShadowGlsl = /* glsl */ `
// Exact shadows from the cube stacks on the floor. uHeights holds the height
// (in cubes) of every floor cell; the ray towards the sun is stepped cell by
// cell, and it is blocked if it enters a cell below that cell's top. Unlike a
// shadow map this has no bias or resolution artefacts, so shadow edges land
// exactly on cube edges.
float gridShadow( vec3 p, vec3 n ) {
	// No stacks given (a 1 x 1 stand-in): nothing to step through.
	if ( uHeightsSize < 2.0 ) return 1.0;
	vec3 o = ( p + n * 0.03 ) / uCell;
	vec3 d = -uLightDir;
	// Grid space: cell (i, j) covers x in [i, i+1] and -y in [j, j+1].
	vec2 pos = vec2( o.x, -o.y );
	vec2 dir = vec2( d.x, -d.y );
	ivec2 cell = ivec2( floor( pos ) );
	ivec2 stp = ivec2( sign( dir ) );
	vec2 inv = 1.0 / max( abs( dir ), vec2( 1e-6 ) );
	vec2 tMax = vec2(
		( dir.x > 0.0 ? float( cell.x ) + 1.0 - pos.x : pos.x - float( cell.x ) ) * inv.x,
		( dir.y > 0.0 ? float( cell.y ) + 1.0 - pos.y : pos.y - float( cell.y ) ) * inv.y
	);
	int size = int( uHeightsSize );
	for ( int k = 0; k < 24; k ++ ) {
		float t;
		if ( tMax.x < tMax.y ) {
			t = tMax.x;
			cell.x += stp.x;
			tMax.x += inv.x;
		} else {
			t = tMax.y;
			cell.y += stp.y;
			tMax.y += inv.y;
		}
		if ( cell.x < 0 || cell.y < 0 || cell.x >= size || cell.y >= size ) break;
		float z = o.z + d.z * t;
		if ( z > 8.0 ) break;
		float h = texelFetch( uHeights, cell, 0 ).r * 255.0;
		if ( z < h - 0.01 ) return 0.0;
	}
	return 1.0;
}
`;
