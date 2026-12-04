// Shared constants for the isometric scenes (home hero and the menu).
// Coordinates follow the Blender source file: Z is up, the room corner is at
// the origin, the floor is z = 0 with x >= 0 and y <= 0, and the two walls are
// the planes x = 0 and y = 0.

/** Edge length of one grid cube, in world units. */
export const CELL = 6;

// Orthographic camera rotated 45 degrees around Z and tilted exactly as the
// Blender scene's camera (rotation 0.8552 rad from straight down, so 41
// degrees below the horizon), so the key art's perspective carries over.
const ELEV = Math.PI / 2 - 0.8552113771438599;
const S = Math.SQRT1_2;
/** Sine and cosine of the camera's angle below the horizon. */
export const SIN_E = Math.sin(ELEV);
export const COS_E = Math.cos(ELEV);

/** Direction the camera looks along. */
export const VIEW_DIR: [number, number, number] = [
	-S * Math.cos(ELEV),
	S * Math.cos(ELEV),
	-Math.sin(ELEV)
];
/** World direction that maps to "right" on screen. */
export const SCREEN_RIGHT: [number, number, number] = [S, S, 0];
/** World direction that maps to "up" on screen. */
export const SCREEN_UP: [number, number, number] = [
	-S * Math.sin(ELEV),
	S * Math.sin(ELEV),
	Math.cos(ELEV)
];

// Sun: white, strength 7.13 as in the Blender file, pointing exactly as the
// file's "Sun Unlinked" lamp (rotation 45 degrees, then -0.171 rad about Z),
// the light the key art was rendered with. It runs 9.8 degrees off the left
// wall, so shadows lean a little to the right and leave the key art's thin
// pink wedges along cube edges.
const SUN_TURN = -0.171;
export const LIGHT_DIR: [number, number, number] = [
	-Math.SQRT1_2 * Math.sin(SUN_TURN),
	Math.SQRT1_2 * Math.cos(SUN_TURN),
	-Math.SQRT1_2
];
export const SUN_STRENGTH = 7.13;

// Colours from the Blender materials, converted from linear to sRGB.
export const palette = {
	/** "Palette Blue" lit colour: the room and most cubes. */
	aqua: '#c1efed',
	/** Shadow colour shared by both palette materials. */
	pink: '#ff8694',
	/**
	 * "Palette Blue" in shade, as the latest key art renders it (its ramp with
	 * the light pink step): aqua faces turned from the sun and cast shadows on
	 * them are this light pink, not the deep pink, which is left to the pink
	 * cubes' deepest shade.
	 */
	shade: '#ffc7c7',
	white: '#ffffff',
	ink: '#1a1a1a'
};

/** "Palette Pink" colour ramp, from deepest shade to full light. */
export const pinkRamp = ['#ff8694', '#ffa1a5', '#ffb8bb', '#ffe0e2'];

/**
 * CSS 2D matrices that lay flat HTML onto the faces of an isometric block, so
 * DOM text lines up with the WebGL cubes. `right` is the face whose top edge
 * rises to the right, `left` the one whose top edge rises to the left.
 */
export const faceMatrix = {
	right: `matrix(${S}, ${-S * Math.sin(ELEV)}, 0, ${Math.cos(ELEV)}, 0, 0)`,
	left: `matrix(${S}, ${S * Math.sin(ELEV)}, 0, ${Math.cos(ELEV)}, 0, 0)`
};

/** How many screen units one world unit of height covers. */
export const Z_ON_SCREEN = Math.cos(ELEV);

/** Deterministic hash in [0, 1) for integer lattice coordinates. */
export function hash(x: number, y: number, seed = 0): number {
	let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(seed, 144665)) | 0;
	h = Math.imul(h ^ (h >>> 13), 1274126177);
	h ^= h >>> 16;
	return (h >>> 0) / 4294967296;
}

/** Smooth value noise in [0, 1]. */
export function noise(x: number, y: number, seed = 0): number {
	const xi = Math.floor(x);
	const yi = Math.floor(y);
	const xf = x - xi;
	const yf = y - yi;
	const u = xf * xf * (3 - 2 * xf);
	const v = yf * yf * (3 - 2 * yf);
	const a = hash(xi, yi, seed);
	const b = hash(xi + 1, yi, seed);
	const c = hash(xi, yi + 1, seed);
	const d = hash(xi + 1, yi + 1, seed);
	return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

export function easeOutBack(t: number): number {
	const c1 = 1.70158;
	const c3 = c1 + 1;
	const p = t - 1;
	return 1 + c3 * p * p * p + c1 * p * p;
}

export const clamp01 = (t: number) => (t < 0 ? 0 : t > 1 ? 1 : t);
