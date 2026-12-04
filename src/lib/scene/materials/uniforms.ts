// Uniforms every material shares, set once per frame by the page world: the
// sun, the clock, the zoom and the ink's weight, and the eased toon steps of
// the three families of flat faces.

import * as THREE from 'three';
import { LIGHT_DIR, SUN_STRENGTH } from '../iso.ts';

/** Direction the sunlight travels, shared by all toon materials. Update `.value` in place. */
export const sun = { value: new THREE.Vector3(...LIGHT_DIR).normalize() };
/** Seconds, for the animated lettering. */
export const clock = { value: 0 };
/** World units per screen pixel, for patterns fixed to the screen. */
export const zoom = { value: 1 };
/**
 * Device pixels per scene unit that the line work was drawn for: a 1920 px
 * screen showing the 140 units across of the page world. LINE_W, the hull's
 * width and the lettering's hatching are measured at this scale.
 */
export const INK_PX_PER_UNIT = 1920 / 140;
/**
 * How heavy the ink is drawn: the world's size on screen against
 * INK_PX_PER_UNIT (see inkScaleFor). At 1 the strokes are as tuned. On a
 * denser screen they widen with it. On a smaller window (the world drawn
 * smaller) of an ordinary screen they keep their 1920 px width, as the
 * lettering's hatching keeps its 1920 px spacing (textFront): a drawing
 * redrawn smaller, not one scaled down. Thinned with the world (until
 * 2026-12-02) they went under a pixel and faint, and the whole scene read as
 * blurred.
 *
 * Dense screens (2 device pixels to the CSS pixel and up: phones) are the
 * exception. A phone draws the world at about two thirds of the 1920 px
 * scale, and ink kept at full width there covered half as much again of
 * every face: the whole scene, the clock's gears most of all, came out dark.
 * There the strokes thin with the world (down to INK_DENSE_FLOOR), which on
 * such a screen still reads as a fine line, not a blur.
 */
export const inkScale = { value: 1 };
/** The thinnest inkScale on a dense screen. */
const INK_DENSE_FLOOR = 0.5;
/**
 * inkScale for a view of `devicePxPerUnit` device pixels per scene unit,
 * drawn at `pixelRatio` device pixels to the CSS pixel.
 */
export const inkScaleFor = (devicePxPerUnit: number, pixelRatio = 1) =>
	Math.min(2, Math.max(pixelRatio >= 2 ? INK_DENSE_FLOOR : 1, devicePxPerUnit / INK_PX_PER_UNIT));
/**
 * The toon steps of the three families of flat faces the camera sees (+x,
 * -y, +z), eased in time (see famStep in the shader): each component is one
 * family's weight for that step, 0 in shade to 1 in light. Call
 * easeFamilies every frame the sun may have moved.
 */
export const families = {
	aqua: { value: new THREE.Vector3() },
	pink1: { value: new THREE.Vector3() },
	pink2: { value: new THREE.Vector3() },
	pink3: { value: new THREE.Vector3() },
	text1: { value: new THREE.Vector3() },
	text2: { value: new THREE.Vector3() },
	text3: { value: new THREE.Vector3() }
};
const FAMILY_NORMALS = [
	new THREE.Vector3(1, 0, 0),
	new THREE.Vector3(0, -1, 0),
	new THREE.Vector3(0, 0, 1)
];
/** Each step's edge, in light (strength / pi * N.L), as the shader's ramps have them. */
const FAMILY_STEPS: [keyof typeof families, number][] = [
	['aqua', 1],
	['pink1', 0.313 / 0.8],
	['pink2', 0.578 / 0.8],
	['pink3', 0.962 / 0.8],
	['text1', 0.029 / 0.8],
	['text2', 0.559 / 0.8],
	['text3', 1 / 0.8]
];
/** Seconds a family takes to cross a step. */
const FAMILY_FADE = 0.2;
/** Light either side of an edge before a step turns, so a sun resting on it does not flicker. */
const FAMILY_HOLD = 0.03;
/** Ease the families' steps towards the sun's light over dt seconds (Infinity: at once). */
export function easeFamilies(dt: number) {
	FAMILY_NORMALS.forEach((normal, f) => {
		const light = (SUN_STRENGTH / Math.PI) * Math.max(0, -normal.dot(sun.value));
		for (const [key, edge] of FAMILY_STEPS) {
			const v = families[key].value;
			const w = v.getComponent(f);
			const hold = dt === Infinity ? 0 : w > 0.5 ? -FAMILY_HOLD : FAMILY_HOLD;
			const target = light >= edge + hold ? 1 : 0;
			const step = dt === Infinity ? 1 : dt / FAMILY_FADE;
			v.setComponent(f, w + Math.max(-step, Math.min(step, target - w)));
		}
	});
}
easeFamilies(Infinity);
/** Height of each floor cell in cubes (see gridShadow). Set `.value` to a square data texture. */
export const heights: { value: THREE.Texture } = {
	value: new THREE.DataTexture(new Uint8Array(1), 1, 1, THREE.RedFormat)
};
export const heightsSize = { value: 1 };
