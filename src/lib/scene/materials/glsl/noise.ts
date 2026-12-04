/** hash3, and Blender's Perlin noise in 3D and 2D. */
export const noiseGlsl = /* glsl */ `
// Blender's Perlin noise (the Noise Texture node, and the distortion of the
// Wave Texture node): gradient noise with a quintic fade, scaled by 0.982.
uint hash3( ivec3 c ) {
	uvec3 v = uvec3( c ) * 1664525u + 1013904223u;
	v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y;
	v ^= v >> 16u;
	v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y;
	return v.x ^ v.y ^ v.z;
}

float grad3( ivec3 c, vec3 f ) {
	uint h = hash3( c ) & 15u;
	float u = h < 8u ? f.x : f.y;
	float v = h < 4u ? f.y : ( ( h == 12u || h == 14u ) ? f.x : f.z );
	return ( ( h & 1u ) != 0u ? -u : u ) + ( ( h & 2u ) != 0u ? -v : v );
}

float perlin3( vec3 p ) {
	vec3 i = floor( p );
	vec3 f = p - i;
	ivec3 c = ivec3( i );
	vec3 u = f * f * f * ( f * ( f * 6.0 - 15.0 ) + 10.0 );
	float x00 = mix( grad3( c, f ), grad3( c + ivec3( 1, 0, 0 ), f - vec3( 1.0, 0.0, 0.0 ) ), u.x );
	float x10 = mix( grad3( c + ivec3( 0, 1, 0 ), f - vec3( 0.0, 1.0, 0.0 ) ), grad3( c + ivec3( 1, 1, 0 ), f - vec3( 1.0, 1.0, 0.0 ) ), u.x );
	float x01 = mix( grad3( c + ivec3( 0, 0, 1 ), f - vec3( 0.0, 0.0, 1.0 ) ), grad3( c + ivec3( 1, 0, 1 ), f - vec3( 1.0, 0.0, 1.0 ) ), u.x );
	float x11 = mix( grad3( c + ivec3( 0, 1, 1 ), f - vec3( 0.0, 1.0, 1.0 ) ), grad3( c + ivec3( 1, 1, 1 ), f - vec3( 1.0 ) ), u.x );
	return 0.982 * mix( mix( x00, x10, u.y ), mix( x01, x11, u.y ), u.z );
}

// The same noise in the plane z = 0, where the four far corners drop out.
float perlin2( vec2 p ) {
	vec2 i = floor( p );
	vec3 f = vec3( p - i, 0.0 );
	ivec3 c = ivec3( ivec2( i ), 0 );
	vec2 u = f.xy * f.xy * f.xy * ( f.xy * ( f.xy * 6.0 - 15.0 ) + 10.0 );
	float x0 = mix( grad3( c, f ), grad3( c + ivec3( 1, 0, 0 ), f - vec3( 1.0, 0.0, 0.0 ) ), u.x );
	float x1 = mix( grad3( c + ivec3( 0, 1, 0 ), f - vec3( 0.0, 1.0, 0.0 ) ), grad3( c + ivec3( 1, 1, 0 ), f - vec3( 1.0, 1.0, 0.0 ) ), u.x );
	return 0.982 * mix( x0, x1, u.y );
}
`;
