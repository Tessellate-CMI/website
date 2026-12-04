// The toon shader's fragment stage: a base colour stepped through the
// palette's ramps by the light, the key art's ink along grid and block
// edges, or with TEXT the lettering's hatched materials.

import { blocksGlsl } from './blocks.ts';
import { inkGlsl } from './ink.ts';
import { gridShadowGlsl } from './grid-shadow.ts';
import { letteringGlsl } from './lettering.ts';
import { noiseGlsl } from './noise.ts';

/** Half the band of light over which a toon step turns (see toonStep). */
export const TOON_SOFT = 0.05;

export const toonFragmentShader = /* glsl */ `
uniform vec3 uColor;
uniform vec3 uInk;
uniform vec3 uLightDir;
uniform float uSunStrength;
uniform float uGridMode; // 0 none, 1 world lattice, 2 per-face border (cubes)
uniform float uCell;
uniform float uLineW;
uniform float uInkScale;
uniform float uSoftShade;
uniform float uTime;
uniform float uUnitsPerPixel;
uniform vec3 uPink0;
uniform vec3 uShade;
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
uniform vec3 uFamAqua;
uniform vec3 uFamPink1;
uniform vec3 uFamPink2;
uniform vec3 uFamPink3;
uniform vec3 uFamText1;
uniform vec3 uFamText2;
uniform vec3 uFamText3;

varying vec3 vWorld;
varying vec3 vWN;
varying vec2 vFaceUv;
#ifdef EDGE_MASK
	flat varying float vEdges;
	varying vec3 vCell;
	varying vec3 vCellN;
#endif

#include <common>
#include <color_pars_fragment>
#include <bsdfs>
#include <lights_pars_begin>
#include <shadowmap_pars_fragment>
#include <shadowmask_pars_fragment>

${inkGlsl}

// Anti-aliased parallel lines: 1 on a line, 0 between. halfPx is the half width in pixels.
float lines( float coord, float spacing, float halfPx ) {
	float f = max( fwidth( coord ), 1e-5 );
	float d = abs( fract( coord / spacing - 0.5 ) - 0.5 ) * spacing / f;
	return 1.0 - smoothstep( halfPx - 0.6, halfPx + 0.6, d );
}

${gridShadowGlsl}

${noiseGlsl}

${blocksGlsl}

// The toon ramps' steps, each turned over a narrow band of light rather than
// at one value. On the home page the sun swings round with the logo, and a
// whole family of faces (every wall face, say) crosses a step at once: over
// the band it fades in a few frames instead of flipping in one.
const float TOON_SOFT = ${TOON_SOFT.toFixed(3)};
float toonStep( float edge, float x ) {
	return smoothstep( edge - TOON_SOFT, edge + TOON_SOFT, x );
}

// Flat faces looking along one of the three directions the camera sees
// (+x, -y, +z: the cubes, the room, the lettering's fronts, sides and tops)
// come in families that cross each toon step at the same sun angle, so
// their steps are eased in time on the CPU instead (see families in uniforms.ts):
// each weight runs between 0 and 1 over a fifth of a second however fast the
// sun turns, so a whole wall never flips in one frame. Only the cast shadow
// is applied here (gLit). gFam is the family (0, 1, 2), or -1 for any other
// face, which keeps the per-pixel step.
int gFam;
float gLit;
float famStep( vec3 eased, float edge, float x ) {
	if ( gFam < 0 ) return toonStep( edge, x );
	float w = eased[ gFam ];
	return w * w * ( 3.0 - 2.0 * w ) * gLit;
}


#ifdef TEXT
${letteringGlsl}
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
	float shadowed = uShadows > 0.5 ? getShadowMask() * gridShadow( vWorld, n ) : 1.0;
	float light = uSunStrength / 3.14159265 * max( dot( n, -uLightDir ), 0.0 ) * shadowed;
	gFam = n.x > 0.999 ? 0 : ( n.y < -0.999 ? 1 : ( n.z > 0.999 ? 2 : -1 ) );
	gLit = smoothstep( 0.3, 0.7, shadowed );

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
			col = mix( col, mix( uShade, uColor, famStep( uFamAqua, 1.0, light ) ), 0.5 );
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
			col = mix( uPink0, uPink1, famStep( uFamPink1, 0.313, pinkLight ) );
			col = mix( col, uPink2, famStep( uFamPink2, 0.578, pinkLight ) );
			col = mix( col, uPink3, famStep( uFamPink3, 0.962, pinkLight ) );
		} else {
			// "Palette Blue" (and white accents): the surface colour in light,
			// the light pink shade otherwise (palette.shade).
			col = mix( uShade, base, famStep( uFamAqua, 1.0, light ) );
		}

		// A highlighted band of heights on the side faces (the hovered menu row).
		if ( n.z < 0.5 && vWorld.z > uBand.x && vWorld.z < uBand.y ) col = vec3( 1.0 );

		// Grid lines in the key art's soft, half-transparent ink (see inkVary).
		// Each face draws the half of the stroke that falls on it, so an edge
		// two faces share gets the whole stroke, centred on the edge.
		if ( uGridMode > 1.5 ) {
			// The strokes reach at most uLineW * uInkScale * 1.2 pixels (inkVary's
			// heaviest weight) either side of a line, 0.8 more for their soft
			// edge: further from every line the face takes no ink, and the noise
			// behind inkVary is not worked out at all.
			float wMax = uLineW * uInkScale * 1.2;
			vec2 ink = vec2( 0.0 );
			float edge = 0.0;
			#ifdef EDGE_MASK
				// Lines only where the key art's line art would find an edge: round
				// the outside of the terrain, in its creases, and between blocks
				// (see page-world/edge-masks.ts), not across every cube.
				// (Exact: 24 bits fit a float, and it is not interpolated.)
				uint mask = uint( round( vEdges ) );
				vec3 fn = vCellN;
				int f = fn.x > 0.5 ? 0 : ( fn.y < -0.5 ? 1 : ( fn.z > 0.5 ? 2 : 3 ) );
				vec2 uvc = f == 0 ? vCell.yz : ( f == 1 ? vCell.xz : vCell.xy );
				vec2 fw = max( fwidth( uvc ), vec2( 1e-5 ) );
				vec4 d = vec4( uvc.x / fw.x, ( 1.0 - uvc.x ) / fw.x, uvc.y / fw.y, ( 1.0 - uvc.y ) / fw.y );
				// (Faces looking away from the camera only ever show as slivers
				// where cubes meet, so they get no ink.)
				if ( f < 3 && min( min( d.x, d.y ), min( d.z, d.w ) ) < 2.0 * wMax + 0.8 ) {
					ink = inkVary( vWorld );
					float w = uLineW * uInkScale * ink.x;
					for ( int k = 0; k < 4; k ++ ) {
						uint bit = uint( f * 4 + k );
						if ( ( ( mask >> bit ) & 1u ) == 0u ) continue;
						// Where no other face takes the other half (an outline, or a
						// crease against the room), this face draws the whole stroke.
						bool whole = ( ( mask >> ( bit + 12u ) ) & 1u ) == 1u;
						edge = max( edge, inkLine( d[k], whole ? 2.0 * w : w ) );
					}
				}
			#else
				vec2 e = min( vFaceUv, 1.0 - vFaceUv ) / max( fwidth( vFaceUv ), vec2( 1e-5 ) );
				if ( min( e.x, e.y ) < wMax + 0.8 ) {
					ink = inkVary( vWorld );
					edge = inkLine( min( e.x, e.y ), uLineW * uInkScale * ink.x );
				}
			#endif
			col = mix( col, uInk, edge * INK_ALPHA * ink.y );
		} else if ( uGridMode > 0.5 ) {
			// The room's planes: lines round the blocks (see BLOCKS). Cells
			// (u, v) of the plane, counted along its two axes in x, y, z order.
			vec3 wc = vWorld / uCell;
			int facing = abs( n.z ) > 0.5 ? 2 : ( abs( n.x ) > 0.5 ? 0 : 1 );
			vec2 c = facing == 2 ? vec2( wc.x, -wc.y ) : ( facing == 0 ? vec2( -wc.y, wc.z ) : wc.xz );
			vec2 fw = max( fwidth( c ), vec2( 1e-5 ) );
			vec2 cf = fract( c );
			ivec2 ci = ivec2( floor( c ) );
			// Distance to the nearer edge each way, and whether the cell across
			// it lies in another block. (Out of reach of both, as above, no ink.)
			float du = min( cf.x, 1.0 - cf.x ) / fw.x;
			float dv = min( cf.y, 1.0 - cf.y ) / fw.y;
			float edge = 0.0;
			vec2 ink = vec2( 0.0 );
			if ( min( du, dv ) < uLineW * uInkScale * 1.2 + 0.8 ) {
				ink = inkVary( vWorld );
				float w = uLineW * uInkScale * ink.x;
				if ( max( inkLine( du, w ), inkLine( dv, w ) ) > 0.0 ) {
					ivec4 own = blockOf( ci, facing * 4096 );
					if ( !inBlock( ci + ivec2( cf.x < 0.5 ? -1 : 1, 0 ), own ) ) edge = inkLine( du, w );
					if ( !inBlock( ci + ivec2( 0, cf.y < 0.5 ? -1 : 1 ), own ) ) edge = max( edge, inkLine( dv, w ) );
				}
			}
			col = mix( col, uInk, edge * INK_ALPHA * ink.y );
		}
	#endif

	gl_FragColor = vec4( col, 1.0 );
	#include <colorspace_fragment>
}
`;
