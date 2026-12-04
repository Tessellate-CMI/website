// Shapes on the screen (or the page), in pixels: the extent of a 3D box once
// drawn, its outline, and whether two outlines overlap.

import * as THREE from 'three';
import type { Box } from './types.ts';

export type Point = [number, number];

/** The eight corners of a box. */
export function corners(b: THREE.Box3): THREE.Vector3[] {
	const out: THREE.Vector3[] = [];
	for (const x of [b.min.x, b.max.x])
		for (const y of [b.min.y, b.max.y])
			for (const z of [b.min.z, b.max.z]) out.push(new THREE.Vector3(x, y, z));
	return out;
}

/** The smallest rectangle holding every point. */
export function extentOf(points: { x: number; y: number }[]): Box {
	let x0 = Infinity;
	let y0 = Infinity;
	let x1 = -Infinity;
	let y1 = -Infinity;
	for (const p of points) {
		x0 = Math.min(x0, p.x);
		x1 = Math.max(x1, p.x);
		y0 = Math.min(y0, p.y);
		y1 = Math.max(y1, p.y);
	}
	return { x0, y0, x1, y1 };
}

/** Whether two rectangles overlap. */
export function boxesOverlap(a: Box, b: Box): boolean {
	return a.x1 > b.x0 && a.x0 < b.x1 && a.y1 > b.y0 && a.y0 < b.y1;
}

/** The convex hull of some points (Andrew's monotone chain). */
export function convexHull(points: Point[]): Point[] {
	const pts = [...points].sort((a, c) => a[0] - c[0] || a[1] - c[1]);
	const turn = (o: Point, a: Point, c: Point) =>
		(a[0] - o[0]) * (c[1] - o[1]) - (a[1] - o[1]) * (c[0] - o[0]);
	const half = (from: Point[]) => {
		const h: Point[] = [];
		for (const p of from) {
			while (h.length >= 2 && turn(h[h.length - 2], h[h.length - 1], p) <= 0) h.pop();
			h.push(p);
		}
		h.pop();
		return h;
	};
	return [...half(pts), ...half([...pts].reverse())];
}

/**
 * Whether two convex outlines overlap: no edge of either has the other wholly
 * beyond it (the separating axis test).
 */
export function polygonsOverlap(a: Point[], b: Point[]): boolean {
	const spread = (poly: Point[], nx: number, ny: number) => {
		let lo = Infinity;
		let hi = -Infinity;
		for (const [x, y] of poly) {
			lo = Math.min(lo, nx * x + ny * y);
			hi = Math.max(hi, nx * x + ny * y);
		}
		return [lo, hi];
	};
	for (const poly of [a, b])
		for (let n = 0; n < poly.length; n++) {
			const [x0, y0] = poly[n];
			const [x1, y1] = poly[(n + 1) % poly.length];
			const nx = y1 - y0;
			const ny = x0 - x1;
			const [aLo, aHi] = spread(a, nx, ny);
			const [bLo, bHi] = spread(b, nx, ny);
			if (aHi <= bLo || bHi <= aLo) return false;
		}
	return true;
}

/**
 * Whether some point of box [min, max] lies on a line of sight in front of
 * box `b` (or touches it), looking along `view`: that is, whether box - b
 * contains -t * view for some t >= 0.
 */
export function boxHidesBox(
	min: THREE.Vector3,
	max: THREE.Vector3,
	b: THREE.Box3,
	view: THREE.Vector3
): boolean {
	let lo = 0;
	let hi = Infinity;
	for (const ax of ['x', 'y', 'z'] as const) {
		const a = min[ax] - b.max[ax];
		const c = max[ax] - b.min[ax];
		const d = -view[ax];
		if (Math.abs(d) < 1e-9) {
			if (a > 0 || c < 0) hi = -1;
			continue;
		}
		const t0 = a / d;
		const t1 = c / d;
		lo = Math.max(lo, Math.min(t0, t1));
		hi = Math.min(hi, Math.max(t0, t1));
	}
	return hi - lo > 0.01;
}

/** Whether box [min, max] stands on the line of sight in front of point p, looking along `view`. */
export function boxHidesPoint(
	min: THREE.Vector3,
	max: THREE.Vector3,
	p: THREE.Vector3,
	view: THREE.Vector3
): boolean {
	let lo = 0;
	let hi = Infinity;
	for (const ax of ['x', 'y', 'z'] as const) {
		const d = -view[ax];
		if (Math.abs(d) < 1e-9) {
			if (p[ax] < min[ax] || p[ax] > max[ax]) return false;
			continue;
		}
		const t0 = (min[ax] - p[ax]) / d;
		const t1 = (max[ax] - p[ax]) / d;
		lo = Math.max(lo, Math.min(t0, t1));
		hi = Math.min(hi, Math.max(t0, t1));
	}
	return hi > lo;
}
