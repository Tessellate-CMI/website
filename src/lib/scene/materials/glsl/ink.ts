// The key art's line work (Blender Line Art, rendered large and scaled down)
// is a soft stroke about 2 px wide at 1600 px across, laid half-transparent
// over the faces, so on screen it reads as a darker tint of the colour it
// crosses: mauve on blush, deep rose on pink, grey-green on aqua. INK_ALPHA is
// that strength. The strokes are not ruled lines either: each swells and thins
// a little along its length, and some stretches are drawn a touch lighter.
// inkVary gives that weight (x, 0.8 to 1.2 times the base width) and density
// (y, 0.82 to 1) at a world point. It is fixed to the world, so it holds still
// while the page scrolls, and two faces that share an edge see the same value
// there, so the line stays whole.
//
// 2026-12-13: lightened from 0.72 (and the grid strokes thinned, LINE_W in
// toon.ts, 0.6 to 0.5): the owner found the lines heavy at every width.
export const INK_ALPHA = 0.58;

export const inkGlsl = /* glsl */ `
float inkHash( vec3 p ) {
	p = fract( p * vec3( 0.1031, 0.1030, 0.0973 ) );
	p += dot( p, p.yxz + 33.33 );
	return fract( ( p.x + p.y ) * p.z );
}
float inkNoise( vec3 p ) {
	vec3 i = floor( p );
	vec3 f = fract( p );
	f = f * f * ( 3.0 - 2.0 * f );
	return mix(
		mix(
			mix( inkHash( i ), inkHash( i + vec3( 1.0, 0.0, 0.0 ) ), f.x ),
			mix( inkHash( i + vec3( 0.0, 1.0, 0.0 ) ), inkHash( i + vec3( 1.0, 1.0, 0.0 ) ), f.x ),
			f.y
		),
		mix(
			mix( inkHash( i + vec3( 0.0, 0.0, 1.0 ) ), inkHash( i + vec3( 1.0, 0.0, 1.0 ) ), f.x ),
			mix( inkHash( i + vec3( 0.0, 1.0, 1.0 ) ), inkHash( i + vec3( 1.0 ) ), f.x ),
			f.y
		),
		f.z
	);
}
vec2 inkVary( vec3 p ) {
	float along = inkNoise( p * 0.45 );
	float region = inkNoise( p * 0.07 + 19.3 );
	float press = inkNoise( p * 0.21 + 7.1 );
	float weight = 0.8 + 0.25 * along + 0.15 * region;
	float density = clamp( 0.82 + 0.12 * press + 0.12 * region, 0.82, 1.0 );
	return vec2( weight, density );
}
const float INK_ALPHA = ${INK_ALPHA.toFixed(3)};
// Coverage of a soft line of half width w (pixels) at distance d from its middle.
float inkLine( float d, float w ) {
	return 1.0 - smoothstep( w - 0.8, w + 0.8, d );
}
`;
