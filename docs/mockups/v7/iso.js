/*
 * Direction 7 lab: the same isometric projection as the 3D world
 * (src/lib/scene/page-world.ts), so anything drawn here lands exactly on the
 * world's floor grid.
 *
 * World coordinates follow the scene: Z is up, one floor cell is 6 units, and
 * cell (i, j) covers x in [6i, 6i + 6] and -y in [6j, 6j + 6]. On screen, +i
 * runs down and to the right, +j down and to the left.
 */
import { phone } from './phone.js';

export const CELL = 6;
// The camera's tilt, as iso.ts: the Blender camera's 41 degrees below the horizon.
const ELEV = Math.PI / 2 - 0.8552113771438599;
export const SIN_E = Math.sin(ELEV);
export const COS_E = Math.cos(ELEV);
const S = Math.SQRT1_2;
// The camera's rest point and width, as page-world's: on phones (phone.js)
// it shows fewer units across and is moved across and up the screen along
// the floor, so its height stays 12.
const PHONE = phone();
const [SHIFT_R, SHIFT_U] = PHONE && PHONE.concept !== 'now' ? PHONE.shift : [0, 0];
const CENTER = {
	x: 32.2 + S * SHIFT_R - (S * SHIFT_U) / SIN_E,
	y: -38.8 + S * SHIFT_R + (S * SHIFT_U) / SIN_E,
	z: 12
};
const HERO_WIDTH = PHONE ? PHONE.viewWidth : 140;
const MIN_VIEW_HEIGHT = 78;
export const K1 = S * SIN_E; // screen-up per unit of (y - x)
export const K2 = COS_E; // screen-up per unit of z

export const PAL = {
	aqua: '#c1efed',
	aqua2: '#a6e3e0',
	pink: '#ff8694',
	pink1: '#ffa1a5',
	pink2: '#ffb8bb',
	blush: '#ffe0e2',
	white: '#ffffff',
	ink: '#1a1a1a'
};

/** Camera direction, and the direction towards the sun (from iso.ts). */
export const VIEW_DIR = [-S * K2, S * K2, -SIN_E];
export const TO_SUN = [S * Math.sin(-0.171), -S * Math.cos(-0.171), S];

/** The world's framing for a window of W x H pixels (as page-world's resize). */
export function view(W = innerWidth, H = innerHeight) {
	const aspect = W / H;
	const vh = Math.max(HERO_WIDTH / aspect, MIN_VIEW_HEIGHT);
	const upp = (vh * aspect) / W;
	return { W, H, upp, ppu: 1 / upp };
}

/** World point to screen pixels, with the camera following the scroll. */
export function project(v, x, y, z = 0, scroll = scrollY) {
	const a = x - CENTER.x;
	const c = y - CENTER.y;
	const r = S * (a + c);
	const u = K1 * (c - a) + K2 * (z - CENTER.z);
	return [v.W / 2 + r / v.upp, v.H / 2 - u / v.upp - scroll];
}

/** Cell coordinates (fractional) to screen. */
export const cellPt = (v, i, j, k = 0, scroll) => project(v, i * CELL, -j * CELL, k * CELL, scroll);

/** Screen pixels to fractional cell coordinates on the floor plane z = 0. */
export function unproject(v, sx, sy, scroll = scrollY) {
	const r = (sx - v.W / 2) * v.upp;
	const u = (v.H / 2 - sy - scroll) * v.upp + K2 * CENTER.z;
	const sum = r / S; // a + c
	const diff = u / K1; // c - a
	const a = (sum - diff) / 2;
	const c = (sum + diff) / 2;
	return { i: (a + CENTER.x) / CELL, j: -(c + CENTER.y) / CELL };
}

/** Isometric drawing at a fixed size, for things pinned to the screen. */
export const iso = (x, y, z, s) => [S * (x + y) * s, -(K1 * (y - x) + K2 * z) * s];

export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/** Fill and outline a polygon in the key art's line work. */
export function poly(ctx, pts, fill, { line = 1.5, stroke = PAL.ink, alpha = 1 } = {}) {
	if (pts.length < 3) return;
	ctx.beginPath();
	ctx.moveTo(pts[0][0], pts[0][1]);
	for (let n = 1; n < pts.length; n++) ctx.lineTo(pts[n][0], pts[n][1]);
	ctx.closePath();
	if (fill) {
		ctx.globalAlpha = alpha;
		ctx.fillStyle = fill;
		ctx.fill();
		ctx.globalAlpha = 1;
	}
	if (line) {
		ctx.lineWidth = line;
		ctx.strokeStyle = stroke;
		ctx.stroke();
	}
}

/** Thin lines dividing a quad into n x n cells (the floor grid inside a big tile). */
export function quadGrid(ctx, q, n, alpha = 0.32) {
	if (n < 2) return;
	const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
	ctx.beginPath();
	for (let k = 1; k < n; k++) {
		const t = k / n;
		const a = lerp(q[0], q[1], t);
		const b = lerp(q[3], q[2], t);
		const c = lerp(q[0], q[3], t);
		const d = lerp(q[1], q[2], t);
		ctx.moveTo(a[0], a[1]);
		ctx.lineTo(b[0], b[1]);
		ctx.moveTo(c[0], c[1]);
		ctx.lineTo(d[0], d[1]);
	}
	ctx.globalAlpha = alpha;
	ctx.lineWidth = 1;
	ctx.strokeStyle = PAL.ink;
	ctx.stroke();
	ctx.globalAlpha = 1;
}

/** Shade a face the way the scene's toon ramp does: white in the sun, pink in shade. */
export function ramp(n) {
	const lit = dot(n, TO_SUN) + 0.15 * n[2];
	if (lit >= 0.8) return PAL.white;
	if (lit >= 0.5) return PAL.blush;
	if (lit >= 0.2) return PAL.pink2;
	return PAL.pink;
}

/** Hash and value noise, as iso.ts, for the floor's pink patches. */
export function hash(x, y, seed = 0) {
	let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(seed, 144665)) | 0;
	h = Math.imul(h ^ (h >>> 13), 1274126177);
	h ^= h >>> 16;
	return (h >>> 0) / 4294967296;
}
export function noise(x, y, seed = 0) {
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

export const clamp01 = (t) => (t < 0 ? 0 : t > 1 ? 1 : t);
export const ease = {
	out: (t) => 1 - Math.pow(1 - clamp01(t), 3),
	in: (t) => Math.pow(clamp01(t), 3),
	io: (t) => {
		t = clamp01(t);
		return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
	},
	back: (t) => {
		t = clamp01(t);
		const c1 = 1.70158;
		const c3 = c1 + 1;
		return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
	}
};
