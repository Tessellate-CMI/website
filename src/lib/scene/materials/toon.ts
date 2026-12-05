// One flat "toon" shader for everything in the scene: a base colour, a
// lighter top face, pink cast shadows, and grid lines in the key art's ink
// drawn in the fragment shader so they stay a constant width on screen. With
// the TEXT define it instead evaluates the two lettering materials of the
// Blender file ("Text Outer" and, with TEXT_FRONT, "Text Front") node for
// node.

import * as THREE from 'three';
import { SCREEN_RIGHT, SCREEN_UP, SUN_STRENGTH, VIEW_DIR, palette, pinkRamp } from '../iso.ts';
import { toonFragmentShader } from './glsl/toon-fragment.ts';
import { toonVertexShader } from './glsl/toon-vertex.ts';
import { clock, families, heights, heightsSize, inkScale, sun, zoom } from './uniforms.ts';

/** Half a grid stroke's width in pixels, before inkVary's weight. */
const LINE_W = 0.6;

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
	text?: 'outer' | 'outer-plain' | 'front' | 'pipe';
	/** Scene units per Blender unit, for the lettering patterns. */
	textUnit?: number;
	/** Ignore all shadows, so only the face direction decides light or shade. */
	shadowless?: boolean;
	/**
	 * With grid 'face' on a CubeField: draw only the edges each cube's
	 * `aEdges` attribute picks (see page-world/edge-masks.ts).
	 */
	edgeMask?: boolean;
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
				// Half the key art's stroke, in pixels, before inkVary's weight
				// (measured against the 1600 px key art: about 0.6 px of ink across
				// each line, at most a third darker than the face).
				uLineW: { value: LINE_W },
				uSoftShade: { value: o.softShade ? 1 : 0 },
				uTime: { value: 0 },
				uUnitsPerPixel: { value: 1 },
				uPink0: { value: new THREE.Color(pinkRamp[0]) },
				uShade: { value: new THREE.Color(palette.shade) },
				uPink1: { value: new THREE.Color(pinkRamp[1]) },
				uPink2: { value: new THREE.Color(pinkRamp[2]) },
				uPink3: { value: new THREE.Color(pinkRamp[3]) },
				uShadows: { value: o.shadowless ? 0 : 1 },
				uCastShade: { value: 1 },
				uBand: { value: new THREE.Vector2(1, 0) },
				uRight: { value: new THREE.Vector3(...SCREEN_RIGHT) },
				uUp: { value: new THREE.Vector3(...SCREEN_UP) },
				uView: { value: new THREE.Vector3(...VIEW_DIR) },
				uTextUnit: { value: o.textUnit ?? 1 },
				uHeights: { value: null },
				uHeightsSize: { value: 1 }
			}
		]),
		vertexShader: toonVertexShader,
		fragmentShader: toonFragmentShader,
		lights: true,
		vertexColors: o.vertexColors ?? false,
		defines: o.text
			? {
					TEXT: '',
					...(o.text === 'front' && { TEXT_FRONT: '' }),
					...(o.text === 'outer-plain' && { TEXT_PLAIN: '' }),
					...(o.text === 'pipe' && { TEXT_PIPE: '' })
				}
			: o.edgeMask
				? { EDGE_MASK: '' }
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
	material.uniforms.uInkScale = inkScale;
	material.uniforms.uHeights = heights;
	material.uniforms.uHeightsSize = heightsSize;
	material.uniforms.uFamAqua = families.aqua;
	material.uniforms.uFamPink1 = families.pink1;
	material.uniforms.uFamPink2 = families.pink2;
	material.uniforms.uFamPink3 = families.pink3;
	material.uniforms.uFamText1 = families.text1;
	material.uniforms.uFamText2 = families.text2;
	material.uniforms.uFamText3 = families.text3;
	return material;
}
