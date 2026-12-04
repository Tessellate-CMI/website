/*
 * The wheel's cover: single floor cells, flung off the gear, landing on the
 * world's grid until the screen is covered. Then rows of cells turn over to
 * their white side, one band per page, with the page names painted on them.
 */
import { PAL, cellPt, unproject, poly, noise, ease, clamp01 } from './iso.js';

/** Every floor cell on screen, with its outline, middle and row. */
export function floorCells(v, scroll) {
	const c = [
		[0, 0],
		[v.W, 0],
		[0, v.H],
		[v.W, v.H]
	].map(([x, y]) => unproject(v, x, y, scroll));
	const i0 = Math.floor(Math.min(...c.map((p) => p.i))) - 1;
	const i1 = Math.ceil(Math.max(...c.map((p) => p.i))) + 1;
	const j0 = Math.floor(Math.min(...c.map((p) => p.j))) - 1;
	const j1 = Math.ceil(Math.max(...c.map((p) => p.j))) + 1;
	const out = [];
	for (let i = i0; i <= i1; i++)
		for (let j = j0; j <= j1; j++) {
			const pts = [
				cellPt(v, i, j, 0, scroll),
				cellPt(v, i + 1, j, 0, scroll),
				cellPt(v, i + 1, j + 1, 0, scroll),
				cellPt(v, i, j + 1, 0, scroll)
			];
			const cx = (pts[1][0] + pts[3][0]) / 2;
			const cy = (pts[0][1] + pts[2][1]) / 2;
			const hw = (pts[1][0] - pts[3][0]) / 2;
			const hh = (pts[2][1] - pts[0][1]) / 2;
			if (cx < -hw || cx > v.W + hw || cy < -hh || cy > v.H + hh) continue;
			// Floor colours, patched like the world's; pink is kept for the active page.
			const deep = noise(i * 0.19, j * 0.19, 11) > 0.6;
			out.push({ i, j, pts, cx, cy, hw, hh, row: i + j, colour: deep ? PAL.aqua2 : PAL.aqua });
		}
	return out;
}

/**
 * Six bands of rows, one per page, centred on the screen with a row's gap
 * between them. Rows of cells (same i + j) run straight across the screen.
 */
export function makeBands(v, cells, count, leftEdge) {
	const rows = [...new Set(cells.map((c) => c.row))].sort((a, b) => a - b);
	const rowY = new Map();
	for (const c of cells) rowY.set(c.row, c.cy);
	const hh = cells[0].hh;
	const full = rows.filter((r) => rowY.get(r) - hh >= 4 && rowY.get(r) + hh <= v.H - 4);
	const per = Math.max(2, Math.min(8, Math.floor((full.length - (count - 1)) / count) - 1));
	const used = count * per + (count - 1);
	const start = Math.max(0, Math.floor((full.length - used) / 2));
	const bands = [];
	for (let b = 0; b < count; b++) {
		const a = full[start + b * (per + 1)];
		const z = a + per - 1;
		bands.push({ a, z, y0: rowY.get(a) - hh, y1: rowY.get(z) + hh, x0: leftEdge });
	}
	return { bands, bandOf: (row) => bands.findIndex((b) => row >= b.a && row <= b.z) };
}

/** One cell, at its place or in flight (k: size, spin: radians, flip: 0..1). */
export function drawCell(ctx, c, { at, k = 1, spin = 0, flip = 0, fill }) {
	const [x, y] = at ?? [c.cx, c.cy];
	const sy = Math.abs(Math.cos(Math.PI * flip));
	const cs = Math.cos(spin);
	const sn = Math.sin(spin);
	const pts = c.pts.map(([px, py]) => {
		const dx = (px - c.cx) * k;
		const dy = (py - c.cy) * k * Math.max(sy, 0.06);
		return [x + dx * cs - dy * sn, y + dx * sn + dy * cs];
	});
	poly(ctx, pts, fill ?? c.colour, { line: 1.3 });
}

/** Where a flung cell is at time t (0 launch, 1 landed). */
export function flight(from, c, t) {
	const e = ease.out(t);
	const dist = Math.hypot(c.cx - from[0], c.cy - from[1]);
	const ctrl = [(from[0] + c.cx) / 2, Math.min(from[1], c.cy) - 40 - dist * 0.28];
	const u = 1 - e;
	return {
		at: [
			u * u * from[0] + 2 * u * e * ctrl[0] + e * e * c.cx,
			u * u * from[1] + 2 * u * e * ctrl[1] + e * e * c.cy
		],
		k: 0.3 + 0.7 * e,
		spin: (1 - e) * (c.i % 2 ? 2.4 : -2.4)
	};
}

export { clamp01 };
