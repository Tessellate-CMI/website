// How big a CubeField's cube is while it grows in (see cubes.ts), worked out
// on the GPU. Each cube has aGrow = (start time, duration, start scale, end
// scale); uGrowTime is the time now, in the same seconds.

export const cubeGrowGlsl = /* glsl */ `
#ifdef CUBE_GROW
	attribute vec4 aGrow;
	uniform float uGrowTime;

	float cubeGrow() {
		if ( aGrow.y <= 0.0 ) return aGrow.w;
		float t = clamp( ( uGrowTime - aGrow.x ) / aGrow.y, 0.0, 1.0 );
		// Growing overshoots a little (easeOutBack in iso.ts); shrinking eases in.
		float e;
		if ( aGrow.w > aGrow.z ) {
			float p = t - 1.0;
			e = 1.0 + 2.70158 * p * p * p + 1.70158 * p * p;
		} else {
			e = t * t * t;
		}
		return aGrow.z + ( aGrow.w - aGrow.z ) * e;
	}
#endif
`;
