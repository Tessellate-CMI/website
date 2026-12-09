// The ink drawn round things: outlines round curved silhouettes, and the
// lines along creases.

import * as THREE from 'three';
import { palette } from '../iso.ts';
import { cubeGrowGlsl } from './glsl/cube-grow.ts';
import { INK_ALPHA, inkGlsl } from './glsl/ink.ts';
import { inkScale } from './uniforms.ts';

/**
 * Black "inverted hull" used to outline curved silhouettes (sphere, letters,
 * logo). The outline swells and thins along its length, as the grid lines do.
 */
export function hullMaterial(width: number): THREE.ShaderMaterial {
	return new THREE.ShaderMaterial({
		uniforms: {
			uWidth: { value: width },
			uInk: { value: new THREE.Color(palette.ink) }
		},
		vertexShader: /* glsl */ `
			uniform float uWidth;
			${inkGlsl}
			${cubeGrowGlsl}
			void main() {
				// Outlining a pool's growing props (see cubes.ts): scaled as they are.
				float grow = 1.0;
				#ifdef CUBE_GROW
					grow = cubeGrow();
				#endif
				vec4 at = vec4( position * grow, 1.0 );
				#ifdef USE_INSTANCING
					at = instanceMatrix * at;
				#endif
				float weight = inkVary( ( modelMatrix * at ).xyz ).x;
				vec4 p = vec4( ( position + normal * uWidth * weight ) * grow, 1.0 );
				#ifdef USE_INSTANCING
					p = instanceMatrix * p;
				#endif
				gl_Position = projectionMatrix * modelViewMatrix * p;
			}
		`,
		fragmentShader: /* glsl */ `
			uniform vec3 uInk;
			void main() {
				// Half-transparent like the rest of the ink, a little stronger
				// because this is only the outer half of the stroke.
				gl_FragColor = vec4( uInk, ${Math.min(1, INK_ALPHA * 1.3).toFixed(3)} );
				#include <colorspace_fragment>
			}
		`,
		side: THREE.BackSide,
		transparent: true
	});
}

/**
 * Ink for edge lines (THREE.LineSegments). WebGL draws these one pixel wide
 * whatever the width, so they are drawn a little denser than the 2 px grid
 * strokes to carry the same weight, and inkVary's weight shows as density.
 * Where the ink thins below its tuned width (inkScale under 1: a phone), a
 * one-pixel line cannot, so it fades by as much instead.
 */
export function lineMaterial(): THREE.ShaderMaterial {
	const material = new THREE.ShaderMaterial({
		uniforms: { uInk: { value: new THREE.Color(palette.ink) }, uInkScale: inkScale },
		vertexShader: /* glsl */ `
			varying vec3 vWorld;
			void main() {
				vec4 wp = modelMatrix * vec4( position, 1.0 );
				vWorld = wp.xyz;
				gl_Position = projectionMatrix * viewMatrix * wp;
			}
		`,
		fragmentShader: /* glsl */ `
			uniform vec3 uInk;
			uniform float uInkScale;
			varying vec3 vWorld;
			${inkGlsl}
			void main() {
				vec2 ink = inkVary( vWorld );
				float alpha = clamp( 1.45 * INK_ALPHA * ink.y * ink.x, 0.0, 1.0 ) * min( 1.0, uInkScale );
				gl_FragColor = vec4( uInk, alpha );
				#include <colorspace_fragment>
			}
		`,
		transparent: true
	});
	// three.js draws lines `linewidth` times the pixel ratio wide. Desktop
	// browsers only draw one-pixel lines whatever is asked, but phones' GPUs
	// draw the width asked for: 2 or 3 pixels on a 2x or 3x screen, every edge
	// line two or three times as heavy as on the 1920 px screen. One device
	// pixel, as there.
	material.onBeforeRender = (renderer) => {
		material.linewidth = 1 / renderer.getPixelRatio();
	};
	return material;
}
