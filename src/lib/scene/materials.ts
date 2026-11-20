import * as THREE from 'three';
import {
	LIGHT_DIR,
	SCREEN_RIGHT,
	SCREEN_UP,
	SUN_STRENGTH,
	VIEW_DIR,
	palette,
	pinkRamp
} from './iso.ts';

// One flat "toon" shader for everything in the hero: a base colour, a lighter
// top face, pink cast shadows, and black grid lines drawn in the fragment
// shader so they stay a constant width on screen. With the TEXT define it
// instead evaluates the two lettering materials of the Blender file ("Text
// Outer" and, with TEXT_FRONT, "Text Front") node for node.

const vertexShader = /* glsl */ `
#include <common>
#include <color_pars_vertex>
#include <shadowmap_pars_vertex>

varying vec3 vWorld;
varying vec3 vWN;
varying vec2 vFaceUv;

void main() {
	#include <color_vertex>
	#include <beginnormal_vertex>
	#include <defaultnormal_vertex>
	#include <begin_vertex>
	#include <project_vertex>
	#include <worldpos_vertex>
	#include <shadowmap_vertex>

	vec4 wp = vec4( transformed, 1.0 );
	vec3 wn = normal;
	#ifdef USE_INSTANCING
		wp = instanceMatrix * wp;
		wn = mat3( instanceMatrix ) * wn;
	#endif
	vWorld = ( modelMatrix * wp ).xyz;
	vWN = normalize( mat3( modelMatrix ) * wn );
	vFaceUv = uv;
}
`;

const fragmentShader = /* glsl */ `
uniform vec3 uColor;
uniform vec3 uInk;
uniform vec3 uLightDir;
uniform float uSunStrength;
uniform float uGridMode; // 0 none, 1 world lattice, 2 per-face border (cubes)
uniform float uCell;
uniform float uLineW;
uniform float uSoftShade;
uniform float uTime;
uniform float uUnitsPerPixel;
uniform vec3 uPink0;
uniform vec3 uPink1;
uniform vec3 uPink2;
uniform vec3 uPink3;
uniform sampler2D uHeights;
uniform float uHeightsSize;
uniform float uShadows;
uniform vec2 uBand;
uniform vec3 uRight;
uniform vec3 uUp;
uniform vec3 uView;
uniform float uTextUnit;

varying vec3 vWorld;
varying vec3 vWN;
varying vec2 vFaceUv;

#include <common>
#include <color_pars_fragment>
#include <bsdfs>
#include <lights_pars_begin>
#include <shadowmap_pars_fragment>
#include <shadowmask_pars_fragment>

// Anti-aliased parallel lines: 1 on a line, 0 between. halfPx is the half width in pixels.
float lines( float coord, float spacing, float halfPx ) {
	float f = max( fwidth( coord ), 1e-5 );
	float d = abs( fract( coord / spacing - 0.5 ) - 0.5 ) * spacing / f;
	return 1.0 - smoothstep( halfPx - 0.6, halfPx + 0.6, d );
}

// Exact shadows from the cube stacks on the floor. uHeights holds the height
// (in cubes) of every floor cell; the ray towards the sun is stepped cell by
// cell, and it is blocked if it enters a cell below that cell's top. Unlike a
// shadow map this has no bias or resolution artefacts, so shadow edges land
// exactly on cube edges.
float gridShadow( vec3 p, vec3 n ) {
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

#ifdef TEXT
// "Text Front": Wave Texture.002 (bands along X, sine profile, scale 0.7,
// distortion -2.1 with detail 2) over camera coordinates turned -45 degrees,
// through Color Ramp.004 (black at 0, white at 0.134).
float textFront( vec3 cam, float px ) {
	vec3 q = vec3( ( cam.x + cam.y ) * 0.70711, ( cam.y - cam.x ) * 0.70711, cam.z ) * 0.7;
	float fbm = ( perlin3( q ) + 0.5 * perlin3( q * 2.0 ) + 0.25 * perlin3( q * 4.0 ) ) / 1.75;
	float n = q.x * 20.0 - 2.1 * fbm;
	float value = clamp( ( 0.5 - 0.5 * cos( n ) ) / 0.134, 0.0, 1.0 );
	// Too small to draw the lines (one period is 0.449 units): their average.
	return mix( 0.842, value, smoothstep( 1.5, 3.5, 0.449 * px ) );
}

// "Text Outer": the light ramp (Color Ramp.001, constant steps) plus streaks
// of Noise Texture.005 (scale 94, detail 16, roughness 0.775) over window
// coordinates turned 2.155 rad and scaled (7, 0.2), through ColorRamp.007
// (black at 0.473, white at 0.573). The result is clamped to white.
float streaks( vec2 p, float cell ) {
	// Octaves finer than a pixel cannot be drawn. A render averages them, which
	// softens the ramp by their spread; do the same.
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
	float width = sqrt( 0.01 + 12.0 * spread * spread );
	return clamp( ( n - 0.523 ) / width + 0.5, 0.0, 1.0 );
}

float textOuter( vec3 cam, float px, float light ) {
	float shade = 0.8 * light;
	float ramp = shade >= 1.0 ? 0.983 : ( shade >= 0.559 ? 0.631 : ( shade >= 0.029 ? 0.243 : 0.0 ) );
	if ( ramp > 0.9 ) return 1.0;
	// The render is 93.3 units wide and 16:9.
	vec2 win = cam.xy / vec2( 93.3, 52.48125 );
	vec2 p = vec2( -0.5514 * win.x - 0.8342 * win.y, 0.8342 * win.x - 0.5514 * win.y ) * vec2( 658.0, 18.8 );
	// One noise cell across the streaks is 0.0896 units; take two samples half
	// a pixel apart that way.
	float cell = 0.0896 * px;
	float d = 0.25 / cell;
	float s = 0.5 * ( streaks( p - vec2( d, 0.0 ), cell ) + streaks( p + vec2( d, 0.0 ), cell ) );
	return clamp( s + ramp, 0.0, 1.0 );
}
#endif

void main() {
	vec3 n = normalize( vWN );
	vec3 base = uColor;
	#if defined( USE_COLOR ) || defined( USE_INSTANCING_COLOR )
		base = vColor.rgb;
	#endif

	// Light reaching the surface, as Blender's "Shader to RGB" of a white
	// diffuse surface under the scene's sun: strength / pi * N.L, zero in shadow.
	// Shadows: the cube stacks via gridShadow, everything else via the shadow map.
	float light = uSunStrength / 3.14159265 * max( dot( n, -uLightDir ), 0.0 );
	if ( uShadows > 0.5 ) light *= getShadowMask() * gridShadow( vWorld, n );

	vec3 col;

	#ifdef TEXT
		// Position in the Blender camera's space, in Blender units. Taken from
		// the world position, not the pixel, so the patterns stay fixed to the
		// lettering while the page scrolls.
		vec3 cam = vec3( dot( vWorld, uRight ), dot( vWorld, uUp ), dot( vWorld, uView ) ) / uTextUnit;
		float px = uTextUnit / uUnitsPerPixel;
		#ifdef TEXT_FRONT
			float value = textFront( cam, px );
		#else
			float value = textOuter( cam, px, light );
		#endif
		col = mix( uInk, vec3( 1.0 ), value );
		#ifdef TEXT_PIPE
			// "Pipes": an even mix of that and "Palette Blue".
			col = mix( col, light < 1.0 ? uPink0 : uColor, 0.5 );
		#endif
	#else
		if ( uSoftShade > 0.5 ) {
			// The logo: flat colour with a gentle tone by orientation, since it turns.
			col = base * ( 0.8 + 0.2 * clamp( dot( n, normalize( vec3( -0.25, -0.55, 0.8 ) ) ) * 0.5 + 0.5, 0.0, 1.0 ) );
		} else if ( min( base.r, min( base.g, base.b ) ) > 0.98 ) {
			// Pure white marks a highlighted cube (the hovered menu row): unshaded.
			col = base;
		} else if ( base.r > base.g + 0.1 ) {
			// "Palette Pink": four hard steps from shadow to full light. Its
			// diffuse colour is 0.8 (both Blender files), so the ramp sees 0.8
			// of the light.
			float pinkLight = 0.8 * light;
			col = pinkLight < 0.313 ? uPink0 : ( pinkLight < 0.578 ? uPink1 : ( pinkLight < 0.962 ? uPink2 : uPink3 ) );
		} else {
			// "Palette Blue" (and white accents): the surface colour in light,
			// the pink shadow colour otherwise.
			col = light < 1.0 ? uPink0 : base;
		}

		// A highlighted band of heights on the side faces (the hovered menu row).
		if ( n.z < 0.5 && vWorld.z > uBand.x && vWorld.z < uBand.y ) col = vec3( 1.0 );

		if ( uGridMode > 1.5 ) {
			vec2 e = min( vFaceUv, 1.0 - vFaceUv ) / max( fwidth( vFaceUv ), vec2( 1e-5 ) );
			float edge = 1.0 - smoothstep( uLineW - 0.6, uLineW + 0.6, min( e.x, e.y ) );
			col = mix( col, uInk, edge );
		} else if ( uGridMode > 0.5 ) {
			vec3 w = vWorld / uCell;
			vec2 c = abs( n.z ) > 0.5 ? w.xy : ( abs( n.x ) > 0.5 ? w.yz : w.xz );
			vec2 g = abs( fract( c - 0.5 ) - 0.5 ) / max( fwidth( c ), vec2( 1e-5 ) );
			float edge = 1.0 - smoothstep( uLineW - 0.6, uLineW + 0.6, min( g.x, g.y ) );
			col = mix( col, uInk, edge );
		}
	#endif

	gl_FragColor = vec4( col, 1.0 );
	#include <colorspace_fragment>
}
`;

/** Direction the sunlight travels, shared by all toon materials. Update `.value` in place. */
export const sun = { value: new THREE.Vector3(...LIGHT_DIR).normalize() };
/** Seconds, for the animated lettering. */
export const clock = { value: 0 };
/** World units per screen pixel, for patterns fixed to the screen. */
export const zoom = { value: 1 };
/** Height of each floor cell in cubes (see gridShadow). Set `.value` to a square data texture. */
export const heights: { value: THREE.Texture } = {
	value: new THREE.DataTexture(new Uint8Array(1), 1, 1, THREE.RedFormat)
};
export const heightsSize = { value: 1 };

export type ToonOptions = {
	color?: string;
	grid?: 'none' | 'world' | 'face';
	/** Flat colour with a soft tone, ignoring the sun (used for the logo). */
	softShade?: boolean;
	vertexColors?: boolean;
	/**
	 * Use one of the Blender files' hatched materials instead of the palette
	 * ramps: the lettering's "Text Outer" and "Text Front", or "Pipes".
	 */
	text?: 'outer' | 'front' | 'pipe';
	/** Scene units per Blender unit, for the lettering patterns. */
	textUnit?: number;
	/** Ignore all shadows, so only the face direction decides light or shade. */
	shadowless?: boolean;
};

export function toonMaterial(o: ToonOptions = {}): THREE.ShaderMaterial {
	const material = new THREE.ShaderMaterial({
		uniforms: THREE.UniformsUtils.merge([
			THREE.UniformsLib.lights,
			{
				uColor: { value: new THREE.Color(o.color ?? palette.pink) },
				uInk: { value: new THREE.Color(palette.ink) },
				uLightDir: { value: null },
				uSunStrength: { value: SUN_STRENGTH },
				uGridMode: { value: o.grid === 'world' ? 1 : o.grid === 'face' ? 2 : 0 },
				uCell: { value: 6 },
				uLineW: { value: o.grid === 'world' ? 0.45 : 0.6 },
				uSoftShade: { value: o.softShade ? 1 : 0 },
				uTime: { value: 0 },
				uUnitsPerPixel: { value: 1 },
				uPink0: { value: new THREE.Color(pinkRamp[0]) },
				uPink1: { value: new THREE.Color(pinkRamp[1]) },
				uPink2: { value: new THREE.Color(pinkRamp[2]) },
				uPink3: { value: new THREE.Color(pinkRamp[3]) },
				uShadows: { value: o.shadowless ? 0 : 1 },
				uBand: { value: new THREE.Vector2(1, 0) },
				uRight: { value: new THREE.Vector3(...SCREEN_RIGHT) },
				uUp: { value: new THREE.Vector3(...SCREEN_UP) },
				uView: { value: new THREE.Vector3(...VIEW_DIR) },
				uTextUnit: { value: o.textUnit ?? 1 },
				uHeights: { value: null },
				uHeightsSize: { value: 1 }
			}
		]),
		vertexShader,
		fragmentShader,
		lights: true,
		vertexColors: o.vertexColors ?? false,
		defines: o.text
			? {
					TEXT: '',
					...(o.text === 'front' && { TEXT_FRONT: '' }),
					...(o.text === 'pipe' && { TEXT_PIPE: '' })
				}
			: {},
		// Push fills back a little so outline lines drawn on top do not z-fight.
		polygonOffset: true,
		polygonOffsetFactor: 1,
		polygonOffsetUnits: 1
	});
	// Every material reads the same sun, clock and zoom.
	material.uniforms.uLightDir = sun;
	material.uniforms.uTime = clock;
	material.uniforms.uUnitsPerPixel = zoom;
	material.uniforms.uHeights = heights;
	material.uniforms.uHeightsSize = heightsSize;
	return material;
}

/** Black "inverted hull" used to outline curved silhouettes (sphere, letters, logo). */
export function hullMaterial(width: number): THREE.ShaderMaterial {
	return new THREE.ShaderMaterial({
		uniforms: {
			uWidth: { value: width },
			uInk: { value: new THREE.Color(palette.ink) }
		},
		vertexShader: /* glsl */ `
			uniform float uWidth;
			void main() {
				vec4 p = vec4( position + normal * uWidth, 1.0 );
				#ifdef USE_INSTANCING
					p = instanceMatrix * p;
				#endif
				gl_Position = projectionMatrix * modelViewMatrix * p;
			}
		`,
		fragmentShader: /* glsl */ `
			uniform vec3 uInk;
			void main() {
				gl_FragColor = vec4( uInk, 1.0 );
				#include <colorspace_fragment>
			}
		`,
		side: THREE.BackSide
	});
}

export function lineMaterial(): THREE.LineBasicMaterial {
	return new THREE.LineBasicMaterial({ color: palette.ink });
}

/**
 * The halo around the logo: an open tube of light that is strongest at the
 * base and fades out towards the top, made of thin rising rings rather than a
 * solid surface. `height` is the tube's height in its own units.
 */
export function haloMaterial(height: number): THREE.ShaderMaterial {
	const material = new THREE.ShaderMaterial({
		uniforms: {
			uHeight: { value: height },
			uColor: { value: new THREE.Color(palette.white) },
			uTime: { value: 0 }
		},
		vertexShader: /* glsl */ `
			uniform float uHeight;
			varying float vUp;
			varying float vAround;
			void main() {
				vUp = position.z / uHeight + 0.5;
				vAround = atan( position.y, position.x );
				gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
			}
		`,
		fragmentShader: /* glsl */ `
			uniform vec3 uColor;
			uniform float uTime;
			varying float vUp;
			varying float vAround;
			void main() {
				float fade = pow( 1.0 - vUp, 1.7 );
				// Rings that drift upwards, and fine vertical streaks.
				float ring = 1.0 - smoothstep( 0.08, 0.16, abs( fract( vUp * 9.0 - uTime * 0.22 ) - 0.5 ) );
				float streak = 1.0 - smoothstep( 0.1, 0.2, abs( fract( vAround * 28.0 / 6.2832 ) - 0.5 ) );
				float alpha = fade * ( 0.14 + 0.6 * ring + 0.22 * streak );
				gl_FragColor = vec4( uColor, alpha );
				#include <colorspace_fragment>
			}
		`,
		transparent: true,
		depthWrite: false,
		side: THREE.DoubleSide
	});
	material.uniforms.uTime = clock;
	return material;
}
