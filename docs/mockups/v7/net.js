/*
 * A cube and its net. The cube opens flat into a cross of six faces, and
 * copies of that cross (with half-turned copies between them) tile the whole
 * screen: the cover the page change happens under. Every face is a block of
 * F x F floor cells, so the cover lands exactly on the 3D world's grid.
 *
 * Face units: p runs along +i (down-right on screen), q along +j
 * (down-left). The net, with its bottom face B at (1, 0):
 *
 *        N
 *     W  B  E  T
 *        S
 *
 * The cross alone does not tile the plane by sliding; with a half-turned copy
 * it does: copies at m*(-3,-1) + n*(0,-4), half-turned copies offset (-3,-4).
 */
import {
	CELL,
	PAL,
	VIEW_DIR,
	TO_SUN,
	K1,
	project,
	unproject,
	poly,
	quadGrid,
	ramp,
	dot,
	ease
} from './iso.js';

const TILING = { v1: [-3, -1], v2: [0, -4], t: [-3, -4] };
const SIDES = { W: [-1, 0], E: [1, 0], N: [0, -1], S: [0, 1] };
const HALF_PI = Math.PI / 2;

/**
 * Size the net to fit (maxW x maxH pixels) and put its middle near (cx, cy),
 * snapped to whole floor cells.
 */
export function layoutNet(v, { cx, cy, maxW, maxH, scroll = scrollY }) {
	const perCell = CELL * Math.SQRT1_2; // world units across the screen per cell
	const F = Math.max(
		2,
		Math.min(
			6,
			Math.floor(Math.min((maxW * v.upp) / (5 * perCell), (maxH * v.upp) / (5 * CELL * K1)))
		)
	);
	const c = unproject(v, cx, cy, scroll);
	// The middle of the net's outline is face-unit point (2, 0.5).
	return { F, i0: Math.round(c.i - 2 * F), j0: Math.round(c.j - 0.5 * F), scroll };
}

/** The four floor corners of face (p, q), top, right, bottom, left on screen. */
function square(L, p, q) {
	const i = L.i0 + p * L.F;
	const j = L.j0 + q * L.F;
	const e = L.F;
	return [
		[i, j],
		[i + e, j],
		[i + e, j + e],
		[i, j + e]
	].map(([a, b]) => [a * CELL, -b * CELL, 0]);
}
const EDGE = { E: [1, 2], W: [0, 3], N: [0, 1], S: [3, 2] };
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];

/**
 * The faces of one cross in 3D. st: { b: bottom face size 0..1, e: height of
 * the closed cube 0..1, s: sides 0 (standing) to 1 (flat), t: lid 0 (closed)
 * to 1 (flat) }.
 */
export function crossFaces(L, cross, st) {
	const [bp, bq] = cross.b;
	const base = square(L, bp, bq);
	const Lw = L.F * CELL;
	const faces = [];
	const mid = base.reduce((m, p) => add(m, p, 0.25), [0, 0, 0]);
	// shared: edges this face shares with another face of the same cross (drawn
	// light once flat, so each cross reads as one shape).
	faces.push({
		role: 'B',
		pq: [bp, bq],
		pts: base.map((p) => add(mid, add(p, mid, -1), st.b)),
		n: [0, 0, -1],
		shared: [0, 1, 2, 3]
	});
	const phi = st.s * HALF_PI;
	const len = Lw * st.e;
	for (const key of ['W', 'E', 'N', 'S']) {
		const [dp, dq] = SIDES[key];
		const o = [dp, -dq, 0];
		const [h1, h2] = EDGE[key].map((k) => base[k]);
		const d = [o[0] * Math.sin(phi), o[1] * Math.sin(phi), Math.cos(phi)];
		const f1 = add(h1, d, len);
		const f2 = add(h2, d, len);
		const carrier = (key === 'E' && cross.dir > 0) || (key === 'W' && cross.dir < 0);
		faces.push({
			role: key,
			pq: [bp + dp, bq + dq],
			pts: [h1, h2, f2, f1],
			n: [o[0] * Math.cos(phi), o[1] * Math.cos(phi), -Math.sin(phi)],
			shared: carrier ? [0, 2] : [0]
		});
		if (carrier) {
			const psi = phi - HALF_PI + st.t * HALF_PI;
			const dT = [o[0] * Math.sin(psi), o[1] * Math.sin(psi), Math.cos(psi)];
			faces.push({
				role: 'T',
				pq: [bp + 2 * dp, bq],
				pts: [f1, f2, add(f2, dT, Lw), add(f1, dT, Lw)],
				n: [o[0] * Math.cos(psi), o[1] * Math.cos(psi), -Math.sin(psi)],
				shared: [0]
			});
		}
	}
	return faces;
}

const darker = {
	[PAL.white]: PAL.blush,
	[PAL.aqua]: PAL.aqua2,
	[PAL.pink2]: PAL.pink,
	[PAL.blush]: PAL.pink2,
	[PAL.pink]: PAL.pink
};

/** Colour of the side of a face the camera sees. */
function faceColour(f, base) {
	const out = dot(f.n, VIEW_DIR) < 0;
	const n = out ? f.n : f.n.map((c) => -c);
	if (out && f.n[2] > -0.999) return ramp(n);
	// The inside (which faces up once the net lies flat) is the tile's own colour.
	const lit = dot(n, TO_SUN) + 0.15 * n[2];
	return lit >= 0.5 ? base : (darker[base] ?? base);
}

/**
 * Draw a list of { cross, st, colour, faceColour? } in depth order.
 * xf optionally maps screen points (for the cube that hops across the screen).
 */
export function drawCrosses(ctx, v, L, items, { xf, grid = true } = {}) {
	const faces = [];
	for (const it of items) {
		if (it.st.b <= 0.001) continue;
		for (const f of crossFaces(L, it.cross, it.st)) {
			// A side of no height is not drawn (the cube has not risen yet).
			if (f.role !== 'B' && it.st.e <= 0.001) continue;
			const c = f.pts.reduce((m, p) => add(m, p, 0.25), [0, 0, 0]);
			faces.push({ f, it, depth: dot(c, VIEW_DIR) + (f.role === 'B' ? 0.01 : 0) });
		}
	}
	faces.sort((a, b) => b.depth - a.depth);
	for (const { f, it } of faces) {
		let pts = f.pts.map((p) => project(v, p[0], p[1], p[2], L.scroll));
		if (xf) pts = pts.map(xf);
		const over = it.faceColour?.(f);
		const fill = over ?? faceColour(f, it.colour);
		const flat = it.st.s >= 0.999 && it.st.t >= 0.999 && it.st.e >= 0.999;
		poly(ctx, pts, fill, { line: flat ? 0 : (it.line ?? 1.5) });
		if (grid && L.F > 1) quadGrid(ctx, pts, L.F, it.gridAlpha ?? 0.22);
		if (flat) edges(ctx, pts, f.shared);
	}
}

/** Outline a flat face: heavy where the cross ends, light between its own faces. */
function edges(ctx, pts, shared) {
	for (let k = 0; k < 4; k++) {
		const a = pts[k];
		const b = pts[(k + 1) % 4];
		const inner = shared.includes(k);
		ctx.beginPath();
		ctx.moveTo(a[0], a[1]);
		ctx.lineTo(b[0], b[1]);
		ctx.lineWidth = inner ? 1 : 2.2;
		ctx.globalAlpha = inner ? 0.45 : 1;
		ctx.strokeStyle = PAL.ink;
		ctx.lineCap = 'round';
		ctx.stroke();
		ctx.globalAlpha = 1;
	}
}

/** All the crosses that cover the screen, the net (m = n = 0) first. */
export function tiling(v, L) {
	const pts = [
		[0, 0],
		[v.W, 0],
		[0, v.H],
		[v.W, v.H]
	].map(([x, y]) => unproject(v, x, y, L.scroll));
	const P = pts.map((c) => (c.i - L.i0) / L.F);
	const Q = pts.map((c) => (c.j - L.j0) / L.F);
	const box = {
		p0: Math.min(...P) - 1.5,
		p1: Math.max(...P) + 0.5,
		q0: Math.min(...Q) - 1.5,
		q1: Math.max(...Q) + 0.5
	};
	const inside = ([p, q]) => p >= box.p0 && p <= box.p1 && q >= box.q0 && q <= box.q1;
	const net = [
		[1, 0],
		[0, 0],
		[2, 0],
		[1, -1],
		[1, 1],
		[3, 0]
	];
	const out = [];
	const R = 24;
	for (let m = -R; m <= R; m++)
		for (let n = -R; n <= R; n++)
			for (const rot of [0, 1]) {
				const ox = m * TILING.v1[0] + n * TILING.v2[0] + (rot ? TILING.t[0] : 0);
				const oy = m * TILING.v1[1] + n * TILING.v2[1] + (rot ? TILING.t[1] : 0);
				const cells = net.map(([p, q]) => (rot ? [ox - p, oy - q] : [ox + p, oy + q]));
				if (!cells.some(inside)) continue;
				const b = cells[0];
				const centre = cells.reduce((s, [p, q]) => [s[0] + p / 6, s[1] + q / 6], [0.5, 0.5]);
				const sc = faceCentre(v, L, centre);
				out.push({
					b,
					dir: rot ? -1 : 1,
					isNet: m === 0 && n === 0 && rot === 0,
					// The cover is floor: aqua, the half-turned crosses a shade deeper.
					// Pink stays for shade (the sides as they move) and the active page.
					colour: rot ? PAL.aqua2 : PAL.aqua,
					centre: sc
				});
			}
	out.sort((a, b) => (b.isNet ? 1 : 0) - (a.isNet ? 1 : 0));
	return out;
}

/** Screen position of a face-unit point on the floor. */
export function faceCentre(v, L, [p, q]) {
	return project(v, (L.i0 + p * L.F) * CELL, -(L.j0 + q * L.F) * CELL, 0, L.scroll);
}

/** The net's six faces lying flat: screen outline and middle, in reading order. */
export function netFaces(v, L) {
	const faces = crossFaces(L, { b: [1, 0], dir: 1 }, { b: 1, e: 1, s: 1, t: 1 });
	return faces
		.map((f) => {
			const pts = f.pts.map((p) => project(v, p[0], p[1], p[2], L.scroll));
			const xs = pts.map((p) => p[0]);
			const ys = pts.map((p) => p[1]);
			return {
				role: f.role,
				pts,
				x0: Math.min(...xs),
				x1: Math.max(...xs),
				y0: Math.min(...ys),
				y1: Math.max(...ys),
				cx: (Math.min(...xs) + Math.max(...xs)) / 2,
				cy: (Math.min(...ys) + Math.max(...ys)) / 2
			};
		})
		.sort((a, b) => a.cy - b.cy || a.cx - b.cx);
}

/**
 * Timing of one cross through the opening (unfolding) and the closing
 * (folding back into a cube that sinks into the floor). tau in ms since that
 * cross's turn came.
 */
export function openState(tau) {
	return {
		b: ease.out(tau / 90),
		e: ease.out((tau - 30) / 140),
		s: ease.io((tau - 150) / 220),
		t: ease.io((tau - 260) / 180)
	};
}
export const OPEN_TIME = 440;
export function closeState(tau) {
	return {
		t: 1 - ease.io(tau / 150),
		s: 1 - ease.io((tau - 60) / 200),
		e: 1 - ease.in((tau - 250) / 140),
		b: 1 - ease.in((tau - 360) / 90)
	};
}
export const CLOSE_TIME = 450;
export const FLAT = { b: 1, e: 1, s: 1, t: 1 };
export const CUBE = { b: 1, e: 1, s: 0, t: 0 };
