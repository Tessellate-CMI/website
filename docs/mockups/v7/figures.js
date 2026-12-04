/*
 * The characters and props, drawn with plain shapes in the key art's line
 * work. The hamster is parked for now (no trigger in the lab draws it); it
 * was a placeholder for timing only, its poses following the animatic in
 * the (since deleted) menu-triggers mockup.
 */
import { PAL, iso, poly, ramp, SIN_E, COS_E } from './iso.js';

const TAU = Math.PI * 2;

function ellipse(ctx, x, y, rx, ry, fill, line = 2, rot = 0) {
	ctx.beginPath();
	ctx.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), rot, 0, TAU);
	if (fill) {
		ctx.fillStyle = fill;
		ctx.fill();
	}
	if (line) {
		ctx.lineWidth = line;
		ctx.strokeStyle = PAL.ink;
		ctx.stroke();
	}
}
function stroke(ctx, pts, w, colour = PAL.ink) {
	ctx.beginPath();
	ctx.moveTo(pts[0][0], pts[0][1]);
	for (let n = 1; n < pts.length; n++) ctx.lineTo(pts[n][0], pts[n][1]);
	ctx.lineWidth = w;
	ctx.strokeStyle = colour;
	ctx.lineCap = 'round';
	ctx.lineJoin = 'round';
	ctx.stroke();
}
/** A limb: an ink line with a white core, like the scene's pipes. */
function limb(ctx, a, b, w) {
	stroke(ctx, [a, b], w);
	stroke(ctx, [a, b], w - 3.2, PAL.white);
}

// Arm presets in hamster space (feet at 0, 0; about 70 units tall, facing right).
export const ARMS = {
	down: [
		[2, -18],
		[18, -19]
	],
	back: [
		[-14, -22],
		[-6, -20]
	],
	up: [
		[10, -76],
		[19, -76]
	],
	reach: [
		[6, -30],
		[22, -70]
	],
	out: [
		[-18, -40],
		[34, -40]
	],
	hips: [
		[-12, -24],
		[22, -26]
	],
	run: [
		[22, -26],
		[14, -22]
	]
};

/**
 * The hamster. p: { x, y (feet), k (size), sq (squash: <1 squashed), lean
 * (radians), look (-1 up, 0 ahead), eye ('open' | 'wide' | 'squint' | 'shut'
 * | 'happy'), arms (two points or a preset name), legs ('stand' | 'run' |
 * 'dangle'), phase (run cycle), face (1 right, -1 left), ears (0..1 back) }.
 */
export function drawHamster(ctx, p) {
	const k = p.k ?? 1;
	const sq = p.sq ?? 1;
	const sx = 1 / Math.sqrt(sq);
	ctx.save();
	ctx.translate(p.x, p.y);
	ctx.scale(k * (p.face ?? 1), k);
	ctx.rotate(p.lean ?? 0);
	ctx.scale(sx, sq);
	ctx.lineJoin = 'round';
	const lw = 2.2 / k;
	const arms = typeof p.arms === 'string' ? ARMS[p.arms] : (p.arms ?? ARMS.down);
	const ph = p.phase ?? 0;
	let feet = [
		[-9, 0],
		[11, 0]
	];
	if (p.legs === 'run')
		feet = [
			[-9 - 9 * Math.cos(ph), -4 * Math.max(0, Math.sin(ph))],
			[11 + 9 * Math.cos(ph), -4 * Math.max(0, -Math.sin(ph))]
		];
	if (p.legs === 'dangle')
		feet = [
			[-5 + 4 * Math.sin(ph), 6],
			[9 - 4 * Math.sin(ph), 9]
		];
	const foot = (f) => ellipse(ctx, f[0] + 2, f[1] - 2, 6.5, 3.4, PAL.pink, lw);
	const shoulders = [
		[0, -34],
		[12, -33]
	];
	const hand = (n) => {
		limb(ctx, shoulders[n], arms[n], 6.5);
		ellipse(ctx, arms[n][0], arms[n][1], 3.6, 3.6, PAL.pink, lw * 0.9);
	};
	// Back leg and arm, then the body, then the front ones.
	foot(feet[0]);
	hand(0);
	stroke(
		ctx,
		[
			[-20, -16],
			[-25, -19]
		],
		lw * 1.2
	);
	ellipse(ctx, 1, -24, 21, 19, PAL.white, lw);
	ellipse(ctx, 7, -19, 12, 10, PAL.blush, 0);
	foot(feet[1]);
	// Head, turned up when looking at the knob.
	ctx.save();
	ctx.translate(11, -38);
	ctx.rotate((p.look ?? 0) * -0.42);
	ctx.translate(-11, 38);
	const back = 1 - (p.ears ?? 0) * 0.6;
	ellipse(ctx, 7, -59 + (1 - back) * 5, 5, 6.5 * back, PAL.pink, lw, -0.3);
	ellipse(ctx, 16, -46, 15, 14.5, PAL.white, lw);
	ellipse(ctx, 21, -60 + (1 - back) * 5, 5.5, 7 * back, PAL.pink, lw, 0.25);
	ellipse(ctx, 22, -39, 5, 4, PAL.pink, 0);
	const ex = 23;
	const ey = -48;
	const eye = p.eye ?? 'open';
	if (eye === 'open') ellipse(ctx, ex, ey, 2.4, 2.8, PAL.ink, 0);
	else if (eye === 'wide') {
		ellipse(ctx, ex, ey, 4.2, 4.2, PAL.white, lw * 0.8);
		ellipse(ctx, ex + 1, ey - 1 + (p.look ?? 0) * 1.2, 2, 2, PAL.ink, 0);
	} else if (eye === 'squint')
		stroke(
			ctx,
			[
				[ex - 3.5, ey],
				[ex + 4, ey]
			],
			2.6 / k
		);
	else if (eye === 'shut')
		stroke(
			ctx,
			[
				[ex - 3, ey - 3],
				[ex + 3, ey],
				[ex - 3, ey + 3]
			],
			2.2 / k
		);
	else if (eye === 'happy') {
		ctx.beginPath();
		ctx.moveTo(ex - 4, ey + 1);
		ctx.quadraticCurveTo(ex, ey - 5, ex + 4, ey + 1);
		ctx.lineWidth = 2.4 / k;
		ctx.strokeStyle = PAL.ink;
		ctx.stroke();
	}
	ellipse(ctx, 31, -44, 2.6, 2.3, PAL.pink, lw * 0.8);
	stroke(
		ctx,
		[
			[29, -41],
			[37, -38]
		],
		1.1 / k
	);
	stroke(
		ctx,
		[
			[29, -40],
			[35, -34]
		],
		1.1 / k
	);
	ctx.restore();
	hand(1);
	ctx.restore();
}

/**
 * A slab the characters stand on: aqua top on the floor grid, pink sides.
 * With `top: PAL.white` and `sides: true` it is a level of white grid cubes,
 * like the exhibits' bases in the world.
 */
export function drawPlinth(
	ctx,
	o,
	s,
	{
		w = 14,
		d = 8,
		h = 3.5,
		cells = [2, 1],
		top: topFill = PAL.aqua,
		sides = false,
		ink = PAL.ink
	} = {}
) {
	const o2 = { stroke: ink };
	const P = (x, y, z) => {
		const [a, b] = iso(x, y, z, s);
		return [o[0] + a, o[1] + b];
	};
	const top = [P(0, 0, 0), P(w, 0, 0), P(w, -d, 0), P(0, -d, 0)];
	poly(ctx, [P(w, 0, 0), P(w, -d, 0), P(w, -d, -h), P(w, 0, -h)], ramp([1, 0, 0]), o2);
	poly(ctx, [P(0, -d, 0), P(w, -d, 0), P(w, -d, -h), P(0, -d, -h)], ramp([0, -1, 0]), o2);
	poly(ctx, top, topFill, o2);
	ctx.beginPath();
	for (let n = 1; n < cells[0]; n++) {
		const x = (w * n) / cells[0];
		const a = P(x, 0, 0);
		const b = P(x, -d, 0);
		ctx.moveTo(a[0], a[1]);
		ctx.lineTo(b[0], b[1]);
		if (sides) {
			// Down the front face too, as the cubes' edges.
			const c = P(x, -d, -h);
			ctx.lineTo(c[0], c[1]);
		}
	}
	for (let n = 1; n < cells[1]; n++) {
		const y = (-d * n) / cells[1];
		const a = P(0, y, 0);
		const b = P(w, y, 0);
		ctx.moveTo(a[0], a[1]);
		ctx.lineTo(b[0], b[1]);
		if (sides) {
			const c = P(w, y, -h);
			ctx.lineTo(c[0], c[1]);
		}
	}
	ctx.lineWidth = 1;
	ctx.strokeStyle = PAL.ink;
	ctx.globalAlpha = 0.45;
	ctx.stroke();
	ctx.globalAlpha = 1;
	return P;
}

/** The lever: a small block on the slab, a rod, and the logo for a knob. */
export function drawLever(ctx, P, pivotXY, s, angleDeg, len, logo) {
	const [px, py] = pivotXY;
	const b = 1.6;
	const box = (x, y, z) => P(px + x, py + y, z);
	poly(ctx, [box(b, b, 0), box(b, -b, 0), box(b, -b, 1.6), box(b, b, 1.6)], ramp([1, 0, 0]));
	poly(ctx, [box(-b, -b, 0), box(b, -b, 0), box(b, -b, 1.6), box(-b, -b, 1.6)], ramp([0, -1, 0]));
	poly(ctx, [box(-b, b, 1.6), box(b, b, 1.6), box(b, -b, 1.6), box(-b, -b, 1.6)], PAL.white);
	const base = box(0, 0, 1.6);
	const a = (angleDeg * Math.PI) / 180;
	const knob = [base[0] + Math.sin(a) * len * s, base[1] - Math.cos(a) * len * s];
	stroke(ctx, [base, knob], Math.max(4.5, s * 0.75));
	stroke(ctx, [base, knob], Math.max(4.5, s * 0.75) - 3, PAL.white);
	ellipse(ctx, base[0], base[1], s * 0.55, s * 0.4, PAL.white, 1.6);
	const r = s * 1.7;
	if (logo?.complete && logo.naturalWidth) {
		ellipse(ctx, knob[0], knob[1], r * 1.08, r * 1.08, PAL.white, 1.6);
		ctx.drawImage(logo, knob[0] - r * 0.9, knob[1] - r * 0.9, r * 1.8, r * 1.8);
	} else ellipse(ctx, knob[0], knob[1], r * 0.7, r * 0.7, PAL.pink, 1.8);
	return knob;
}

function gearOutline(ctx, c, r, teeth, rot) {
	ctx.beginPath();
	const root = r - Math.max(3, r * 0.1);
	const step = TAU / teeth;
	for (let i = 0; i < teeth; i++) {
		const a = rot + i * step;
		const pts = [
			[a - step * 0.3, root],
			[a - step * 0.14, r],
			[a + step * 0.14, r],
			[a + step * 0.3, root]
		];
		pts.forEach(([t, rr], n) => {
			const x = c[0] + Math.cos(t) * rr;
			const y = c[1] + Math.sin(t) * rr;
			if (i === 0 && n === 0) ctx.moveTo(x, y);
			else ctx.lineTo(x, y);
		});
	}
	ctx.closePath();
}

/** A plain gear, flat to the screen, as the trigger's lever drives. */
export function drawGear(ctx, c, r, teeth, rot, fill = PAL.aqua) {
	gearOutline(ctx, c, r, teeth, rot);
	ctx.fillStyle = fill;
	ctx.fill();
	ctx.lineWidth = 1.5;
	ctx.strokeStyle = PAL.ink;
	ctx.stroke();
	ellipse(ctx, c[0], c[1], r * 0.22, r * 0.22, PAL.white, 1.4);
}

/* ---------------------------------------------------------------- solid parts */
// The grid triggers' parts are solids standing in the world, like the clock's
// gears and the scene's pipes: drawn through P (slab units to screen), shaded
// by the same ramp as the cubes, with the scene's softer, half-clear ink.
export const INK = 'rgba(26, 26, 26, 0.72)';
const VIEW = [-Math.SQRT1_2 * COS_E, Math.SQRT1_2 * COS_E, -SIN_E];

/**
 * A gear standing upright in the plane y = y0 (facing the viewer's left, as
 * the tower's left face and the lift's gear do), th thick behind that.
 * c: its hub [x, z]; n teeth of module m (pitch radius n m / 2); rot: its
 * turn in its plane. With `sunk`, only what is above z = 0 shows: it turns in
 * a slot in the slab's top, as the lift's gear does in the floor.
 */
export function drawSolidGear(ctx, P, { c, y0, th, n, m, rot, sunk = false, hub = PAL.pink }) {
	const step = TAU / n;
	const tip = (n * m) / 2 + 0.5 * m;
	const root = (n * m) / 2 - 0.65 * m;
	const outline = [];
	for (let i = 0; i < n; i++) {
		const t = rot + i * step;
		outline.push(
			[t - 0.3 * step, root],
			[t - 0.12 * step, tip],
			[t + 0.12 * step, tip],
			[t + 0.3 * step, root]
		);
	}
	const pt = (t, r, y) => [c[0] + Math.cos(t) * r, c[1] + Math.sin(t) * r, y];
	const front = outline.map(([t, r]) => pt(t, r, y0));
	const back = outline.map(([t, r]) => pt(t, r, y0 + th));
	// Outline points are [x, z, y]; the slab's points take [x, y, z].
	const S = (q) => P(q[0], q[2], q[1]);
	ctx.save();
	if (sunk) {
		// The slot: a dark gap along the slab's top, a little longer than the gear.
		const L = tip * 1.12;
		poly(
			ctx,
			[
				S([c[0] - L, 0, y0 - 0.15]),
				S([c[0] + L, 0, y0 - 0.15]),
				S([c[0] + L, 0, y0 + th + 0.15]),
				S([c[0] - L, 0, y0 + th + 0.15])
			],
			INK,
			{ line: 0 }
		);
		// Only above the slab's top: the half-plane above its front edge's line.
		const a = S([c[0] - 100, 0, y0]);
		const b = S([c[0] + 100, 0, y0]);
		ctx.beginPath();
		ctx.moveTo(a[0], a[1]);
		ctx.lineTo(b[0], b[1]);
		ctx.lineTo(b[0], b[1] - 1e4);
		ctx.lineTo(a[0], a[1] - 1e4);
		ctx.closePath();
		ctx.clip();
	}
	// The rim's sides that face the viewer, each shaded by where it faces.
	for (let i = 0; i < outline.length; i++) {
		const j = (i + 1) % outline.length;
		const du = front[j][0] - front[i][0];
		const dv = front[j][1] - front[i][1];
		const len = Math.hypot(du, dv) || 1;
		const nrm = [dv / len, 0, -du / len];
		if (nrm[0] * VIEW[0] + nrm[2] * VIEW[2] >= 0) continue;
		poly(ctx, [S(front[i]), S(front[j]), S(back[j]), S(back[i])], ramp(nrm), { line: 0 });
		const p = S(back[i]);
		const q = S(back[j]);
		ctx.beginPath();
		ctx.moveTo(p[0], p[1]);
		ctx.lineTo(q[0], q[1]);
		ctx.lineWidth = 1.3;
		ctx.strokeStyle = INK;
		ctx.stroke();
	}
	poly(ctx, front.map(S), PAL.white, { line: 1.5, stroke: INK });
	disc(ctx, P, [c[0], y0, c[1]], m * 1.1, hub);
	ctx.restore();
}

/** A disc in a plane y = const (a hub, a pipe's end), centre q = [x, y, z]. */
function disc(ctx, P, q, r, fill) {
	const pts = [];
	for (let i = 0; i < 24; i++) {
		const t = (i / 24) * TAU;
		pts.push(P(q[0] + Math.cos(t) * r, q[1], q[2] + Math.sin(t) * r));
	}
	poly(ctx, pts, fill, { line: 1.3, stroke: INK });
}

/**
 * A block of grid cubes, like the clock's wall that its back gear is mounted
 * on: the faces towards the viewer (+x, -y, top) with the cubes' edges on
 * them. Coloured as the world's floor stacks and the menu tower are: aqua,
 * pink on the shaded side. [x0, x1] x [y0, y1] x [z0, z1] in slab units; n:
 * how many cubes along x, y and z.
 */
export function drawGridBlock(
	ctx,
	P,
	[x0, x1],
	[y0, y1],
	[z0, z1],
	[nx, ny, nz],
	{ front: frontFill = PAL.aqua, right: rightFill = PAL.pink, top: topFill = PAL.aqua } = {}
) {
	const o = { line: 1.5, stroke: INK };
	const front = [P(x0, y0, z0), P(x1, y0, z0), P(x1, y0, z1), P(x0, y0, z1)];
	const right = [P(x1, y0, z0), P(x1, y1, z0), P(x1, y1, z1), P(x1, y0, z1)];
	const top = [P(x0, y0, z1), P(x1, y0, z1), P(x1, y1, z1), P(x0, y1, z1)];
	poly(ctx, front, frontFill, o);
	poly(ctx, right, rightFill, o);
	poly(ctx, top, topFill, o);
	const lerp = (a, b, t) => a + (b - a) * t;
	ctx.beginPath();
	const line = (a, b) => {
		const A = P(...a);
		const B = P(...b);
		ctx.moveTo(A[0], A[1]);
		ctx.lineTo(B[0], B[1]);
	};
	for (let i = 1; i < nx; i++) {
		const x = lerp(x0, x1, i / nx);
		line([x, y0, z0], [x, y0, z1]);
		line([x, y0, z1], [x, y1, z1]);
	}
	for (let i = 1; i < ny; i++) {
		const y = lerp(y0, y1, i / ny);
		line([x1, y, z0], [x1, y, z1]);
		line([x0, y, z1], [x1, y, z1]);
	}
	for (let i = 1; i < nz; i++) {
		const z = lerp(z0, z1, i / nz);
		line([x0, y0, z], [x1, y0, z]);
		line([x1, y0, z], [x1, y1, z]);
	}
	ctx.lineWidth = 1;
	ctx.strokeStyle = INK;
	ctx.globalAlpha = 0.6;
	ctx.stroke();
	ctx.globalAlpha = 1;
}

/**
 * A pipe from a to b (slab points [x, y, z]), as the scene's pipes: a white
 * body inside ink edges. w: its width in pixels.
 */
export function drawPipe(ctx, P, a, b, w) {
	const A = P(...a);
	const B = P(...b);
	stroke(ctx, [A, B], w, INK);
	stroke(ctx, [A, B], w - 3, PAL.white);
}

/**
 * The crank on a gear's axle, just in front of the gear: an arm from the hub,
 * and a handle sticking out towards the viewer, both built like the pipes.
 * hub: [x, y, z] (y: the arm's plane); angle: the arm's turn in that plane;
 * len: its length; r: the handle's radius; out: how far the handle sticks out.
 */
export function drawCrank(ctx, P, hub, angle, len, r, out, s) {
	const [x, y, z] = hub;
	const end = [x + Math.cos(angle) * len, y, z + Math.sin(angle) * len];
	drawPipe(ctx, P, hub, end, Math.max(5, 0.75 * s));
	disc(ctx, P, hub, 0.7, PAL.pink);
	// The handle: a short pipe towards the viewer, with its end cap.
	const tipAt = [end[0], y - out, end[2]];
	drawPipe(ctx, P, end, tipAt, Math.max(6, 2 * r * s * 0.92));
	disc(ctx, P, tipAt, r, PAL.white);
}

/** A lever on a gear's axle, in the gear's plane, with a round knob. */
export function drawLeverArm(ctx, P, hub, angle, len, r, s) {
	const [x, y, z] = hub;
	const end = [x + Math.cos(angle) * len, y, z + Math.sin(angle) * len];
	drawPipe(ctx, P, hub, end, Math.max(5, 0.75 * s));
	disc(ctx, P, hub, 0.7, PAL.pink);
	disc(ctx, P, end, r, PAL.white);
	disc(ctx, P, end, r * 0.5, PAL.pink);
}

/**
 * The gear as a hamster wheel. c: centre, R: outer radius, rot: turn
 * (radians, clockwise). Draws the back half; call drawWheelFront after the
 * hamster for the stand's front leg and the hub.
 */
export function drawWheel(ctx, c, R, rot, P, foot) {
	// Stand: an A-frame from the hub down to the slab, behind the wheel so it
	// never crosses the hamster.
	for (const [dx, dy] of [
		[-3, 2],
		[3, -2]
	]) {
		stroke(ctx, [c, P(foot[0] + dx, foot[1] + dy, 0)], 5);
		stroke(ctx, [c, P(foot[0] + dx, foot[1] + dy, 0)], 2, PAL.white);
	}
	gearOutline(ctx, c, R, 22, rot);
	ctx.fillStyle = PAL.white;
	ctx.fill();
	ctx.lineWidth = 1.6;
	ctx.strokeStyle = PAL.ink;
	ctx.stroke();
	const rim = R * 0.84;
	ellipse(ctx, c[0], c[1], rim, rim, PAL.aqua, 1.6);
	// Rungs round the inside of the wheel, turning with it.
	ctx.beginPath();
	for (let i = 0; i < 24; i++) {
		const a = rot + (i / 24) * TAU;
		ctx.moveTo(c[0] + Math.cos(a) * rim, c[1] + Math.sin(a) * rim);
		ctx.lineTo(c[0] + Math.cos(a) * rim * 0.86, c[1] + Math.sin(a) * rim * 0.86);
	}
	ctx.lineWidth = 1.2;
	ctx.strokeStyle = PAL.ink;
	ctx.stroke();
	// Spokes.
	ctx.beginPath();
	for (let i = 0; i < 5; i++) {
		const a = rot + (i / 5) * TAU;
		ctx.moveTo(c[0], c[1]);
		ctx.lineTo(c[0] + Math.cos(a) * rim * 0.86, c[1] + Math.sin(a) * rim * 0.86);
	}
	ctx.globalAlpha = 0.5;
	ctx.stroke();
	ctx.globalAlpha = 1;
	ellipse(ctx, c[0], c[1], R * 0.09, R * 0.09, PAL.pink, 1.6);
	return rim * 0.86;
}
/** Kept for callers: everything of the stand is now drawn behind the hamster. */
export function drawWheelFront() {}

/** The cube on its own, as the menu button: key art colours, sun from the left. */
export function drawCube(ctx, base, e, s, { sq = 1, tilt = 0 } = {}) {
	// base: screen point under the middle of the cube's bottom; e: edge in units.
	const sx = 1 / Math.sqrt(sq);
	const P = (x, y, z) => {
		const [a, b] = iso(x - e / 2, y + e / 2, z, s);
		const ca = Math.cos(tilt);
		const sa = Math.sin(tilt);
		const X = a * sx;
		const Y = b * sq;
		return [base[0] + X * ca - Y * sa, base[1] + X * sa + Y * ca];
	};
	const top = [P(0, 0, e), P(e, 0, e), P(e, -e, e), P(0, -e, e)];
	poly(ctx, [P(e, 0, 0), P(e, -e, 0), P(e, -e, e), P(e, 0, e)], ramp([1, 0, 0]));
	poly(ctx, [P(0, -e, 0), P(e, -e, 0), P(e, -e, e), P(0, -e, e)], ramp([0, -1, 0]));
	poly(ctx, top, ramp([0, 0, 1]));
	return top;
}

/** Where the cube sits when it is away: its footprint on the floor, dashed. */
export function drawSlot(ctx, base, e, s) {
	const P = (x, y) => {
		const [a, b] = iso(x - e / 2, y + e / 2, 0, s);
		return [base[0] + a, base[1] + b];
	};
	ctx.setLineDash([4, 4]);
	poly(ctx, [P(0, 0), P(e, 0), P(e, -e), P(0, -e)], null, { line: 1.2 });
	ctx.setLineDash([]);
}
