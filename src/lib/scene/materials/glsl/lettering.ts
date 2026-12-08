// The Blender file's two lettering materials ("Text Outer" and "Text
// Front"), node for node. Needs perlin3, perlin2 (noise.ts), inkHash (ink.ts)
// and famStep (toon-fragment.ts) before it.

export const letteringGlsl = /* glsl */ `
// How strongly the key art's grain shows through the scribble (see streaks).
const float GRAIN = 0.75;

// "Text Front": Wave Texture.002 (bands along X, sine profile, scale 0.7,
// distortion -2.1 with detail 2) over camera coordinates turned -45 degrees,
// through Color Ramp.004 (black at 0, white at 0.134).
float textFront( vec3 cam, float px ) {
	// On a smaller screen the hatching keeps the size it has on the 1920 px
	// screen it was tuned on (17 px a unit, its canvas 1905 px beside the
	// scrollbar; 16.8 leaves it exactly as it was): fewer lines, each as
	// crisp, as a pen drawing redrawn smaller would be. Shrunk with the
	// letters, a period fell to 3 or 4 px and was averaged into a grey blur.
	float f = min( 1.0, px / 16.8 );
	cam *= f;
	px /= f;
	vec3 q = vec3( ( cam.x + cam.y ) * 0.70711, ( cam.y - cam.x ) * 0.70711, cam.z ) * 0.7;
	float fbm = ( perlin3( q ) + 0.5 * perlin3( q * 2.0 ) + 0.25 * perlin3( q * 4.0 ) ) / 1.75;
	float n = q.x * 20.0 - 2.1 * fbm;
	// Each line's dark core is under a quarter of its period, so on a smaller
	// screen (a period of 4 px or so) a single sample per pixel lands on it or
	// misses it, and the hatching breaks up into heavy, jagged strokes. Four
	// samples across most of the pixel average it, as the key art scaled
	// down does.
	float dn = 0.18 * fwidth( n );
	float value = 0.0;
	for ( int k = 0; k < 4; k ++ )
		value += clamp( ( 0.5 - 0.5 * cos( n + dn * ( float( k ) - 1.5 ) ) ) / 0.134, 0.0, 1.0 );
	value *= 0.25;
	// Too small to draw the lines (one period is 0.449 units): their average.
	return mix( 0.842, value, smoothstep( 1.5, 3.0, 0.449 * px ) );
}

// "Text Outer": the light ramp (Color Ramp.001, constant steps) plus streaks
// of Noise Texture.005 (scale 94, detail 16, roughness 0.775) over window
// coordinates turned 2.155 rad and scaled (7, 0.2), through ColorRamp.007
// (black at 0.473, white at 0.573). The result is clamped to white.
float streaks( vec2 p, float cell ) {
	// Octaves finer than a pixel cannot be drawn. The key art rendered them at
	// 8K before it was scaled down, and its ramp is steep, so there they come
	// through as grain: specks of ink through the scribble, thickest where the
	// streaks thin out. A fixed speckle one pixel across, with the spread of
	// the missing octaves, does the same, and stays put on the letters.
	float sum = 0.0;
	float lost = 0.1162; // octaves 6 to 16, sum of squared amplitudes
	float amp = 1.0;
	float scale = 1.0;
	for ( int i = 0; i < 6; i ++ ) {
		float keep = smoothstep( 0.6, 1.3, cell / scale );
		if ( keep > 0.0 ) sum += keep * amp * perlin2( p * scale );
		lost += ( 1.0 - keep * keep ) * amp * amp;
		amp *= 0.775;
		scale *= 2.0;
	}
	float n = 0.5 + 0.5 * sum / 4.3861;
	float spread = 0.02834 * sqrt( lost );
	// One noise cell is cell pixels across the streaks and 35 times that along.
	vec2 speck = floor( vec2( p.x * cell, p.y * cell * 35.0 ) );
	float grain = ( inkHash( vec3( speck, 3.7 ) ) - 0.5 ) * 3.464; // unit spread
	// The rest of their spread softens the ramp, as averaging them down did.
	float width = sqrt( 0.01 + 6.0 * spread * spread );
	return clamp( ( n + GRAIN * spread * grain - 0.523 ) / width + 0.5, 0.0, 1.0 );
}

float textOuter( vec3 cam, float px, float light ) {
	float shade = 0.7 * light;
	// (The first step sits so near no light that its band is narrower, so
	// faces in full shadow stay at 0.)
	float ramp = 0.243 * ( gFam < 0 ? smoothstep( 0.012, 0.046, shade ) : famStep( uFamText1, 0.0, 0.0 ) );
	ramp = mix( ramp, 0.631, famStep( uFamText2, 0.559, shade ) );
	// The top step (0.983) is white once the streaks are added.
	float top = famStep( uFamText3, 1.0, shade );
	if ( top >= 1.0 ) return 1.0;
	#ifdef TEXT_PLAIN
		// The faces of a letter's body, of which only slivers show beside its
		// front plate: the streaks' mean tone without the streaks, which on a
		// sliver a pixel or two wide break up into a dashed line.
		return mix( min( ramp + 0.4, 1.0 ), 1.0, top );
	#endif
	// The render is 93.3 units wide and 16:9. Its streaks are drawn no finer
	// than in the key art (1600 pixels across those 93.3 units): on a smaller
	// screen they spread out to keep that size instead of averaging away to
	// flat grey. They stay fixed to the letters while the page scrolls.
	float f = min( 1.0, px / 17.15 );
	vec2 win = cam.xy * f / vec2( 93.3, 52.48125 );
	vec2 p = vec2( -0.5514 * win.x - 0.8342 * win.y, 0.8342 * win.x - 0.5514 * win.y ) * vec2( 658.0, 18.8 );
	// One noise cell across the streaks is 0.0896 units; take two samples half
	// a pixel apart that way.
	float cell = 0.0896 * px / f;
	float d = 0.25 / cell;
	float s = 0.5 * ( streaks( p - vec2( d, 0.0 ), cell ) + streaks( p + vec2( d, 0.0 ), cell ) );
	return mix( clamp( s + ramp, 0.0, 1.0 ), 1.0, top );
}
`;
