/*
 * Direction 7 lab: the menu button causes the page change, the way the
 * cupid's arrow does on kissbranding.co.uk, built from Tessellate's own world.
 *
 *   ?trigger=crank  A crank on the gear train, with the logo for its handle.
 *                   Clicked, it turns: that carries the page to the menu's
 *                   place, and there its gears turn tooth for tooth with the
 *                   lift's gear in the floor, which raises the menu tower out
 *                   of the grid. Closing, it turns back as the tower sinks.
 *   ?trigger=lever  The same tower, raised by throwing a lever instead.
 *   ?trigger=cube   The cube hops out, opens into its net, and copies of the
 *                   net tile the screen. The net's six faces are the six pages.
 *   ?hover=1        The trigger winds up while the pointer is on it. Off by
 *                   default: the owner's rule is that hover does nothing.
 *
 * The hamster is parked for now: its triggers (the wheel, the lever it pulls,
 * and the two together) are still below, but not offered. Add 'both',
 * 'hamster-lever' or 'wheel' back to KINDS to see them.
 *
 * Picking a page carries straight on under the cover. The next page opens
 * with the cover on and takes it off in reverse, back into the trigger. Links
 * in the page go the same way, without the menu.
 */
import { view, unproject, cellPt, iso, poly, PAL, ease, clamp01, K1, SIN_E, COS_E } from './iso.js';
import {
	layoutNet,
	tiling,
	drawCrosses,
	netFaces,
	faceCentre,
	openState,
	closeState,
	FLAT,
	CUBE
} from './net.js';
import {
	drawGear,
	drawHamster,
	drawPlinth,
	drawLever,
	drawWheel,
	drawWheelFront,
	drawCube,
	drawSlot,
	drawCrank,
	drawSolidGear,
	drawGridBlock,
	drawLeverArm,
	INK,
	ARMS
} from './figures.js';
import { floorCells, makeBands, drawCell, flight } from './bands.js';
import { phone, CONCEPT, CONCEPTS } from './phone.js';
/** Phones: the menu as built for them (see phone.js); `now` is the old squeeze. */
const PHONE_MENU = !!phone() && CONCEPT !== 'now';
// The footer's words (src/lib/content/pages.ts).
import { footer, esc, link } from './content.js';

export const OPENING = Date.parse('2027-01-23T00:00:00+05:30');
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const pad = (n) => String(n).padStart(2, '0');
const lerp = (a, b, t) => a + (b - a) * t;
const el = (html) => {
	const t = document.createElement('template');
	t.innerHTML = html.trim();
	return t.content.firstElementChild;
};

const PAGES = [
	{ id: 'home', href: 'index.html', label: 'Home' },
	{ id: 'about', href: 'about.html', label: 'About' },
	{ id: 'events', href: 'page.html?p=events', label: 'Events' },
	{ id: 'gallery', href: 'page.html?p=gallery', label: 'Gallery' },
	{ id: 'merch', href: 'page.html?p=merch', label: 'Merch' },
	{ id: 'visit', href: 'page.html?p=visit', label: 'Visit' }
];
export const MENU_ROWS = PAGES.length;
export const MENU_LABELS = PAGES.map((p) => p.label);
// How the menu's names are lettered on the tower (page-world's name styles).
const NAME_STYLES = ['plaque', 'tag', 'framed', 'numbered', 'inverse', 'block', 'paint', 'title'];
// The numbered plaques' colours, shown in the lab bar. (Other styles still
// work by URL, ?names=.)
const NAME_TONES = ['ink', 'pink', 'aqua', 'mint', 'blush', 'night'];
// Links copied from the v6 pages point at pages the lab does not have.
const MAP = {
	'index.html': 'index.html',
	'about.html': 'about.html',
	'events.html': 'page.html?p=events',
	'event.html': 'page.html?p=events',
	'gallery.html': 'page.html?p=gallery',
	'merch.html': 'page.html?p=merch',
	'visit.html': 'page.html?p=visit',
	'404.html': 'page.html?p=visit'
};
const query = new URLSearchParams(location.search);
const pageId = document.body.dataset.page || query.get('p') || '';
const here = PAGES.findIndex((p) => p.id === pageId);

function session(key, value) {
	try {
		if (value === undefined) return sessionStorage.getItem(key);
		if (value === null) sessionStorage.removeItem(key);
		else sessionStorage.setItem(key, value);
	} catch {
		// Storage blocked: the lab still works, it only forgets between pages.
	}
	return value;
}
// The hamster's triggers ('both', 'hamster-lever', 'wheel') are parked.
const KINDS = ['crank', 'lever', 'cube'];
const KIND_LABEL = {
	crank: 'Crank',
	lever: 'Lever',
	cube: 'Cube',
	both: 'Wheel + lever',
	'hamster-lever': 'Hamster lever',
	wheel: 'Wheel'
};
const TRIGGER = KINDS.includes(query.get('trigger'))
	? session('tess7-trigger', query.get('trigger'))
	: KINDS.includes(session('tess7-trigger'))
		? session('tess7-trigger')
		: 'crank';
/** Triggers that raise the menu tower out of the grid (page-world's menu). */
const GRID = TRIGGER === 'crank' || TRIGGER === 'lever';
/** The wheel-and-lever hamster (parked). */
const MILLER = TRIGGER === 'both';
// Numbered plaques, unless the URL asks for another style (not remembered).
export const MENU_NAME_STYLE = NAME_STYLES.includes(query.get('names'))
	? query.get('names')
	: 'numbered';
// Aqua, unless the URL asks for another tone (not remembered, so the choice
// made stays the default everywhere).
export const MENU_NAME_TONE = NAME_TONES.includes(query.get('tone')) ? query.get('tone') : 'aqua';
const HOVER = query.has('hover')
	? session('tess7-hover', query.get('hover') === '1' ? '1' : '0') === '1'
	: session('tess7-hover') === '1';
document.documentElement.dataset.trigger = TRIGGER;

/* ================================================================ canvases */
const fx = el(`<canvas id="fx" aria-hidden="true"></canvas>`);
const actor = el(`<canvas id="actor" aria-hidden="true"></canvas>`);
const button = el(
	`<button id="trigger" type="button" aria-label="Menu" aria-haspopup="dialog" aria-expanded="false"></button>`
);
document.body.append(fx, actor, button);
const fctx = fx.getContext('2d');
const actx = actor.getContext('2d');
const logo = new Image();
logo.src = '../../../src/lib/assets/logo-mark.webp';

// The trigger's box and where the slab's back corner sits in it, in slab units.
const GEO = {
	crank: { w: 15, h: 19.8, o: [4.5, 6.3], k: 0.9 },
	lever: { w: 15, h: 19.8, o: [4.5, 6.3], k: 0.9 },
	both: { w: 26.6, h: 28.4, o: [14.5, 16.1], k: 0.8 }
}[TRIGGER] ?? { w: 19, h: 21, o: [6.9, 8.2], k: 1 };
let v;
let s; // the actor's pixels per world unit
let BW;
let BH;
let dpr;
let ax; // the actor box's top left, on screen
let ay;
function measure() {
	const w = document.getElementById('world');
	v = view(w?.clientWidth || innerWidth, w?.clientHeight || innerHeight);
	s = Math.max(v.ppu * 1.25, 8.5) * GEO.k;
	BW = Math.round(GEO.w * s);
	BH = Math.round(GEO.h * s);
	dpr = Math.min(devicePixelRatio || 1, 2);
	fx.width = Math.round(v.W * dpr);
	fx.height = Math.round(v.H * dpr);
	fx.style.width = `${v.W}px`;
	fx.style.height = `${v.H}px`;
	actor.width = Math.round(BW * dpr);
	actor.height = Math.round(BH * dpr);
	// On the left edge, halfway down the screen.
	ax = 6;
	ay = Math.round((v.H - BH) / 2);
	for (const n of [actor, button]) {
		n.style.width = `${BW}px`;
		n.style.height = `${BH}px`;
		n.style.top = `${ay}px`;
	}
	// Out of use it is tucked half off the edge (see "tucking away"); the
	// page keeps clear only the part that shows (lab.css).
	// On phones only a 30 px sliver shows, so the text keeps a narrow margin
	// rather than a column (phone.css); tapping the sliver opens the menu.
	const PH = phone();
	const sliver = PH && PH.concept !== 'now' && TUCK ? 30 : 0;
	const tuck = sliver ? BW - sliver : Math.round(TUCK * BW);
	const root = document.documentElement.style;
	root.setProperty('--sliver', `${sliver}px`);
	root.setProperty('--tuck', `${tuck}px`);
	root.setProperty('--actor-w', `${BW - tuck + 6}px`);
	root.setProperty('--actor-h', `${BH + 6}px`);
}
// How much of the trigger slides off the left edge while it is not in use.
const TUCK = GRID ? 0.45 : 0;
measure();

// The slab the trigger stands on, and points on it (world units, actor pixels).
const O = () => [GEO.o[0] * s, GEO.o[1] * s];
const PL = (x, y, z) => {
	const [a, b] = iso(x, y, z, s);
	return [O()[0] + a, O()[1] + b];
};
const toScreen = (p) => [ax + p[0], ay + p[1]];

/* ================================================================ timeline */
// idle | opening | open | closing | leaving | going | held (cover on, waiting
// for the page's world to load)
let mode = 'idle';
let seq = null;
let hot = -1;
let cover = null;
let fxDirty = true;
let hovering = false;
function run(name, dur, then) {
	const now = performance.now();
	seq = { name, dur, then, t0: reduced ? now - dur - 1 : now };
}
// Captures can hold the timeline at a moment (window.lab.seek).
let frozen = null;
const T = (now) => (seq ? (frozen ?? now - seq.t0) : 1e9);

/* ================================================================ idle life */
// Like the cupid: after six quiet seconds, a small thing every six seconds.
let quietSince = performance.now();
let idleAct = null;
let blinkAt = performance.now() + 2600;
function idleTick(now) {
	if (reduced || mode !== 'idle') {
		quietSince = now;
		idleAct = null;
		return;
	}
	if (!idleAct && now - quietSince > 6000) {
		const kinds = {
			crank: ['nudge'],
			lever: ['nudge'],
			'hamster-lever': ['look', 'hop', 'wave'],
			both: ['pause', 'look', 'pause'],
			wheel: ['steps', 'steps', 'look'],
			cube: ['hop', 'wobble']
		}[TRIGGER];
		const kind = kinds[Math.floor(Math.random() * kinds.length)];
		const dur = { steps: 1300, pause: 1300, nudge: 700 }[kind] ?? 900;
		idleAct = { kind, start: now, end: now + dur };
	}
	if (idleAct && now > idleAct.end) {
		idleAct = null;
		quietSince = now;
	}
	if (now > blinkAt + 140) blinkAt = now + 2200 + Math.random() * 2800;
}
const blinking = (now) => !reduced && now >= blinkAt && now < blinkAt + 130;
const idleU = (now, kind) =>
	idleAct?.kind === kind ? clamp01((now - idleAct.start) / (idleAct.end - idleAct.start)) : -1;
const breathe = (now) => (reduced ? 1 : 1 + 0.014 * Math.sin(now / 420));

function lerpArms(a, b, u) {
	const A = typeof a === 'string' ? ARMS[a] : a;
	const B = typeof b === 'string' ? ARMS[b] : b;
	return A.map((p, n) => [lerp(p[0], B[n][0], u), lerp(p[1], B[n][1], u)]);
}

/* ================================================================ the lever */
// The lever stands at the back right of the slab; pulled, its knob comes down
// to the hamster's chest. The hamster walks along one row of the slab.
const LV = { base: [12, -2], len: 9, rest: 18, grab: 14, stop: -64, end: -60 };
const ROW = -5.5;
const hk = (size = 7.2) => (s * size) / 70;
function knobAt(angle) {
	const b = PL(LV.base[0], LV.base[1], 1.6);
	const a = (angle * Math.PI) / 180;
	return [b[0] + Math.sin(a) * LV.len * s, b[1] - Math.cos(a) * LV.len * s];
}
/** The slab's top under screen x, along the hamster's row. */
function groundAt(x) {
	const wx = (x - O()[0]) / (Math.SQRT1_2 * s) - ROW;
	return O()[1] + K1 * (wx - ROW) * s;
}
/** Hanging from the knob, or standing on the slab once the feet reach it. */
function ride(angle) {
	const knob = knobAt(angle);
	const x = knob[0] - 14.5 * hk();
	const hang = knob[1] + 76 * hk();
	const g = groundAt(x);
	return { x, y: Math.min(hang, g), air: hang < g - 0.4 * s, knob };
}
const restAt = () => (MILLER ? wheelFeet() : PL(9.5, ROW, 0));
/** Hands on the knob (or only the front hand), in the hamster's own space. */
function armsTo(p, knob, one = false) {
	const sq = p.sq ?? 1;
	const x = (knob[0] - p.x) / (p.k / Math.sqrt(sq));
	const y = (knob[1] - p.y) / (p.k * sq);
	if (y < -82 || x < -6 || x > 40) return 'up';
	if (one) return [ARMS.hips[0], [x, y]];
	return [
		[x - 4.5, y],
		[x + 4.5, y]
	];
}

function leverOpenPose(t, base) {
	const rest = restAt();
	const p = { ...base, x: rest[0], y: rest[1] };
	let angle = LV.rest;
	let shake = 0;
	if (t < 80) {
		const u = ease.out(t / 80);
		Object.assign(p, {
			sq: 1 - 0.22 * u,
			look: -u,
			arms: lerpArms('down', 'back', u),
			eye: 'wide'
		});
	} else if (t < 150) {
		const u = ease.out((t - 80) / 70);
		const h = ride(LV.rest);
		Object.assign(p, {
			x: lerp(rest[0], h.x, u),
			y: lerp(rest[1], h.y, u) - Math.sin(u * Math.PI) * 1.2 * s,
			sq: 0.78 + 0.42 * u,
			look: -1,
			arms: 'up',
			eye: 'wide'
		});
	} else if (t < 240) {
		// Grabs the knob and rides it down; once the feet find the slab it pulls.
		angle =
			t < 175
				? lerp(LV.rest, LV.grab, ease.out((t - 150) / 25))
				: lerp(LV.grab, LV.stop, ease.in((t - 175) / 65));
		const h = ride(angle);
		Object.assign(p, {
			x: h.x,
			y: h.y,
			sq: h.air ? 1.14 : 0.9,
			look: t < 175 ? -1 : 0,
			eye: t < 175 ? 'squint' : 'shut',
			legs: h.air ? 'dangle' : 'stand',
			phase: t / 30
		});
		p.arms = armsTo(p, h.knob);
	} else {
		// The lever hits its stop: this is the moment the menu starts.
		const u = clamp01((t - 240) / 60);
		angle = t < 300 ? lerp(LV.stop, LV.end, u) - Math.sin(u * Math.PI) * 4 : LV.end;
		const h = ride(angle);
		shake = t < 320 ? Math.sin((t - 240) / 7) * 2.4 * (1 - clamp01((t - 240) / 80)) : 0;
		const r = ease.out((t - 300) / 140);
		Object.assign(p, {
			x: h.x,
			y: h.y,
			sq: t < 300 ? 0.86 + 0.14 * u : 1,
			eye: t < 300 ? 'shut' : t < 440 ? 'open' : 'happy'
		});
		p.arms = r < 1 ? armsTo(p, h.knob) : armsTo(p, h.knob, true);
	}
	return { angle, p, shake };
}

function leverClosePose(t, base, now) {
	const land = ride(LV.end);
	const rest = restAt();
	const p = { ...base, x: land.x, y: land.y, eye: 'happy', sq: breathe(now) };
	p.arms = armsTo(p, land.knob, true);
	let angle = LV.end;
	if (t < 0) return { angle, p };
	if (t < 80) {
		const u = ease.out(t / 80);
		Object.assign(p, { sq: 1 - 0.18 * u, look: -u, eye: 'wide' });
		p.arms = armsTo(p, land.knob);
	} else if (t < 260) {
		const u = ease.out((t - 80) / 180);
		angle = lerp(LV.end, LV.rest + 5, u);
		Object.assign(p, { sq: 1.12, look: -1, eye: 'squint' });
		p.arms = armsTo(p, knobAt(angle));
	} else {
		angle = lerp(LV.rest + 5, LV.rest, ease.io((t - 260) / 100));
		if (t < 420) {
			const u = ease.io((t - 260) / 160);
			Object.assign(p, {
				x: lerp(land.x, rest[0], u),
				y: lerp(land.y, rest[1], u) - Math.sin(u * Math.PI) * 1.4 * s,
				sq: 1.1,
				arms: lerpArms('up', 'down', u),
				eye: 'wide'
			});
		} else if (t < 470) {
			const u = Math.sin(((t - 420) / 50) * Math.PI);
			Object.assign(p, { x: rest[0], y: rest[1], sq: 1 - 0.2 * u, arms: 'down', eye: 'shut' });
		} else
			Object.assign(p, { x: rest[0], y: rest[1], arms: 'down', eye: 'open', sq: breathe(now) });
	}
	return { angle, p };
}

function leverIdlePose(now, base) {
	const rest = restAt();
	const p = {
		...base,
		x: rest[0],
		y: rest[1],
		sq: breathe(now),
		eye: blinking(now) ? 'shut' : 'open'
	};
	const look = idleU(now, 'look');
	if (look >= 0) p.look = -Math.min(1, Math.sin(look * Math.PI) * 2.2);
	const hop = idleU(now, 'hop');
	if (hop >= 0) {
		const u = Math.sin(hop * Math.PI);
		p.y -= u * 1.1 * s;
		p.sq = 1 + 0.1 * u;
	}
	const wave = idleU(now, 'wave');
	if (wave >= 0) p.arms = [ARMS.down[0], [30, -58 + Math.sin(wave * Math.PI * 6) * 6]];
	if (HOVER && hovering) Object.assign(p, { sq: 0.9, look: -1, arms: 'reach', eye: 'wide' });
	return p;
}

const lever = {
	DUR: { open: 1340, close: 1240, go: 1000 },
	actor(ctx, now, t) {
		const base = { k: hk(), sq: 1, look: 0, eye: 'open', arms: 'down', legs: 'stand' };
		let pose;
		if (mode === 'opening' || mode === 'going') pose = leverOpenPose(t, base);
		else if (mode === 'closing') pose = leverClosePose(t - 680, base, now);
		else if (mode === 'idle') pose = { angle: LV.rest, p: leverIdlePose(now, base) };
		else {
			// Menu open (or the cover still on): proud, a paw on the pulled lever.
			const land = ride(LV.end);
			const p = {
				...base,
				x: land.x,
				y: land.y,
				sq: breathe(now),
				eye: blinking(now) ? 'shut' : 'happy'
			};
			p.arms = armsTo(p, land.knob, true);
			pose = { angle: LV.end, p };
		}
		ctx.save();
		ctx.translate(pose.shake ?? 0, 0);
		drawPlinth(ctx, O(), s);
		drawLever(ctx, PL, LV.base, s, pose.angle, LV.len, logo);
		drawHamster(ctx, pose.p);
		ctx.restore();
	},
	fx(ctx, now, t) {
		netFx(ctx, t, {
			// The cube rises once the signal reaches it, and opens.
			netOpen: (t) => ({
				b: ease.out((t - 400) / 40),
				e: ease.back((t - 400) / 150),
				s: ease.io((t - 550) / 280),
				t: ease.io((t - 630) / 250)
			}),
			waveAt: 660,
			goAt: 240,
			// The net folds back into the cube, which sinks as the lever goes up.
			netClose: (t) => ({
				t: 1 - ease.io((t - 560) / 200),
				s: 1 - ease.io((t - 620) / 200),
				e: 1 - ease.in((t - 800) / 160),
				b: 1 - ease.in((t - 940) / 60)
			})
		});
		if (mode === 'opening') signal(ctx, t);
	}
};

/** The pulse that runs along the floor from the lever to the cube. */
function signal(ctx, t) {
	if (t < 240 || t > 700 || !cover?.path) return;
	const path = cover.path;
	path.forEach(([i, j], n) => {
		// A short pulse that travels: each cell lights as it arrives and fades fast.
		const lit = 240 + (n / path.length) * 170;
		const a = t < lit ? 0 : 1 - (t - lit) / 110;
		if (a <= 0) return;
		ctx.globalAlpha = a;
		poly(
			ctx,
			[
				cellPt(v, i, j, 0, cover.L.scroll),
				cellPt(v, i + 1, j, 0, cover.L.scroll),
				cellPt(v, i + 1, j + 1, 0, cover.L.scroll),
				cellPt(v, i, j + 1, 0, cover.L.scroll)
			],
			PAL.pink,
			{ line: 1.3 }
		);
		ctx.globalAlpha = 1;
	});
}

/* ================================================================ the cube */
const CUBE_E = 6;
const cubeBase = () => PL(7, -4, 0);
function hopXf(u, sq = 1) {
	// u: 0 at the slab, 1 where the net lies. Maps the net-sized cube's screen
	// points onto a cube travelling (and shrinking) between them.
	const from = toScreen(cubeBase());
	const to = cover.base;
	const e = ease.io(u);
	const scale = lerp(s / (cover.L.F * v.ppu), 1, e);
	const pos = [
		lerp(from[0], to[0], e),
		lerp(from[1], to[1], e) - Math.sin(u * Math.PI) * v.H * 0.22
	];
	const st = 1 + 0.16 * Math.sin(u * Math.PI);
	const k = sq * st;
	return ([x, y]) => [
		pos[0] + ((x - to[0]) * scale) / Math.sqrt(k),
		pos[1] + (y - to[1]) * scale * k
	];
}
const cube = {
	DUR: { open: 1380, close: 1270, go: 860 },
	actor(ctx, now, t) {
		drawPlinth(ctx, O(), s);
		const home =
			mode === 'idle' ||
			mode === 'going' ||
			(mode === 'opening' && t < 100) ||
			(mode === 'closing' && t >= 1200);
		if (!home) return drawSlot(ctx, cubeBase(), CUBE_E, s);
		let sq = breathe(now);
		let tilt = 0;
		const at = [...cubeBase()];
		if (mode === 'opening' || mode === 'going') sq = 1 - 0.25 * ease.out(Math.min(t, 100) / 100);
		if (mode === 'going' && t > 100) sq = lerp(0.75, 1, ease.back((t - 100) / 200));
		if (mode === 'closing') sq = 1 - 0.22 * Math.sin(clamp01((t - 1200) / 70) * Math.PI);
		const hop = idleU(now, 'hop');
		if (hop >= 0) {
			at[1] -= Math.sin(hop * Math.PI) * 1.4 * s;
			sq = hop < 0.15 || hop > 0.85 ? 0.88 : 1.08;
		}
		const wob = idleU(now, 'wobble');
		if (wob >= 0) tilt = Math.sin(wob * Math.PI * 4) * 0.08 * (1 - wob);
		if (HOVER && hovering && mode === 'idle') sq = 0.9;
		drawCube(ctx, at, CUBE_E, s, { sq, tilt });
	},
	fx(ctx, now, t) {
		netFx(ctx, t, {
			netOpen: (t) =>
				t < 560 ? null : { b: 1, e: 1, s: ease.io((t - 560) / 280), t: ease.io((t - 640) / 250) },
			waveAt: 680,
			goAt: 100,
			netClose: (t) =>
				t >= 840
					? null
					: { b: 1, e: 1, t: 1 - ease.io((t - 560) / 200), s: 1 - ease.io((t - 620) / 200) }
		});
		const netCross = cover.crosses[0];
		if (mode === 'opening' && t >= 100 && t < 560) {
			const u = clamp01((t - 100) / 380);
			const land = t > 480 ? 1 - 0.22 * Math.sin(((t - 480) / 80) * Math.PI) : 1;
			drawCrosses(ctx, v, cover.L, [{ cross: netCross, st: CUBE, colour: PAL.white }], {
				xf: hopXf(u, land),
				grid: u > 0.6
			});
		}
		if (mode === 'closing' && t >= 840 && t < 1200) {
			const u = 1 - clamp01((t - 840) / 360);
			drawCrosses(ctx, v, cover.L, [{ cross: netCross, st: CUBE, colour: PAL.white }], {
				xf: hopXf(u),
				grid: u > 0.6
			});
		}
	}
};

/* ================================================================ the net cover */
function makeNetCover(scroll) {
	const left = Math.min(v.W * 0.3, BW + 24);
	const L = layoutNet(v, {
		cx: left + (v.W - left) * 0.5,
		cy: v.H * 0.47,
		maxW: (v.W - left) * 0.86,
		maxH: v.H * 0.7,
		scroll
	});
	const crosses = tiling(v, L);
	const mid = faceCentre(v, L, [2, 0.5]);
	const src = toScreen(TRIGGER === 'cube' ? cubeBase() : PL(13, -6, 0));
	const far = (p) =>
		Math.max(...crosses.map((c) => Math.hypot(c.centre[0] - p[0], c.centre[1] - p[1]))) || 1;
	const fm = far(mid);
	const fs = far(src);
	for (const c of crosses) {
		c.d = Math.hypot(c.centre[0] - mid[0], c.centre[1] - mid[1]) / fm;
		c.dA = Math.hypot(c.centre[0] - src[0], c.centre[1] - src[1]) / fs;
	}
	const faces = netFaces(v, L);
	const roleIndex = Object.fromEntries(faces.map((f, n) => [f.role, n]));
	// The floor path from the lever to the cube's corner, one cell at a time.
	const a = unproject(v, src[0], src[1], scroll);
	const target = [L.i0 + L.F, L.j0 + L.F - 1];
	const path = [];
	let i = Math.floor(a.i);
	let j = Math.floor(a.j);
	for (let n = 0; n < 200 && (i !== target[0] || j !== target[1]); n++) {
		path.push([i, j]);
		if (i !== target[0]) i += Math.sign(target[0] - i);
		else j += Math.sign(target[1] - j);
	}
	return { kind: 'net', L, crosses, faces, roleIndex, path, base: faceCentre(v, L, [1.5, 0.5]) };
}

function netFx(ctx, t, o) {
	if (!cover) return;
	const { L, crosses } = cover;
	const items = [];
	for (const c of crosses) {
		let st = FLAT;
		if (mode === 'opening') st = c.isNet ? o.netOpen(t) : openState(t - (o.waveAt + 340 * c.d));
		else if (mode === 'going') st = openState(t - (o.goAt + 380 * c.dA));
		else if (mode === 'closing')
			st = c.isNet ? (o.netClose(t) ?? null) : closeState(t - 320 * (1 - c.d));
		if (!st) continue;
		items.push({
			cross: c,
			st,
			colour: c.isNet ? PAL.white : c.colour,
			faceColour: c.isNet && (mode === 'open' || mode === 'leaving') ? netFaceColour : null
		});
	}
	drawCrosses(ctx, v, L, items);
}
function netFaceColour(f) {
	const n = cover.roleIndex[f.role];
	if (n === hot) return PAL.pink;
	if (n === here) return PAL.blush;
	return null;
}

/* ================================================================ the wheel */
const WHEEL = { c: [7, -4, 7.5], R: 6.2 };
let rot = 0;
let omega = 0;
function wheelTarget(now, t) {
	if (mode === 'opening' || mode === 'going') return t < 300 ? 18 * ease.in(t / 300) : 18;
	if (mode === 'open') return 3.2;
	if (mode === 'leaving') return 18;
	if (mode === 'closing') return t < 700 ? -14 : 0;
	if (idleU(now, 'steps') >= 0) return 2.4;
	return 0;
}
function makeWheelCover(scroll) {
	const cells = floorCells(v, scroll);
	const c = toScreen(PL(...WHEEL.c));
	const R = WHEEL.R * s;
	const spawn = [c[0] + Math.cos(-0.9) * R, c[1] + Math.sin(-0.9) * R];
	cells.sort(
		(a, b) =>
			Math.hypot(a.cx - spawn[0], a.cy - spawn[1]) - Math.hypot(b.cx - spawn[0], b.cy - spawn[1])
	);
	cells.forEach((cell, n) => (cell.rank = n / cells.length));
	const gutter = parseFloat(getComputedStyle(document.documentElement).fontSize) * 1.25;
	const { bands, bandOf } = makeBands(v, cells, PAGES.length, Math.max(BW + 20, gutter));
	return { kind: 'wheel', cells, spawn, bands, bandOf };
}
const bandFill = (b) => (b === hot ? PAL.pink : b === here ? PAL.blush : PAL.white);
const wheel = {
	DUR: { open: 1250, close: 1000, go: 980 },
	actor(ctx, now, t, dt) {
		const target = wheelTarget(now, t);
		omega += (target - omega) * Math.min(1, dt * (reduced ? 60 : 7));
		if (!reduced) rot += omega * dt;
		drawPlinth(ctx, O(), s);
		const c = PL(...WHEEL.c);
		const R = WHEEL.R * s;
		const inner = drawWheel(ctx, c, R, rot, PL, [WHEEL.c[0], WHEEL.c[1]]);
		const running = Math.abs(omega) > 1;
		const p = {
			x: c[0] - 0.4 * s,
			y: c[1] + inner - 0.15 * s,
			k: hk(5.2),
			sq: running ? 1 : breathe(now),
			eye: blinking(now) ? 'shut' : running && Math.abs(omega) > 8 ? 'squint' : 'open',
			arms: running ? 'run' : 'down',
			legs: running ? 'run' : 'stand',
			phase: rot * 3.2,
			lean: running ? 0.22 : 0,
			ears: running ? Math.min(1, Math.abs(omega) / 10) : 0,
			face: omega < -1 ? -1 : 1
		};
		const look = idleU(now, 'look');
		if (look >= 0) p.look = -Math.min(1, Math.sin(look * Math.PI) * 2);
		if (HOVER && hovering && mode === 'idle')
			Object.assign(p, { sq: 0.88, lean: 0.25, arms: 'back', eye: 'wide' });
		if (mode === 'held') Object.assign(p, { eye: 'happy', arms: 'hips' });
		drawHamster(ctx, p);
		drawWheelFront(ctx, c, R, PL, [WHEEL.c[0], WHEEL.c[1]]);
	},
	fx(ctx, now, t) {
		if (!cover) return;
		const { cells, spawn, bandOf } = cover;
		const flying = [];
		for (const c of cells) {
			const land = 260 + c.rank * 640;
			if (mode === 'opening' || mode === 'going') {
				const u = (t - (land - 300)) / 300;
				if (u <= 0) continue;
				if (u < 1) {
					flying.push([c, flight(spawn, c, u)]);
					continue;
				}
				let flip = 0;
				let fill;
				const b = mode === 'opening' ? bandOf(c.row) : -1;
				if (b >= 0) {
					flip = clamp01((t - 920 - b * 45 - (c.cx / v.W) * 160) / 200);
					if (flip >= 0.5) fill = bandFill(b);
				}
				drawCell(ctx, c, { flip, fill });
			} else if (mode === 'closing') {
				// Every cell flies back into the wheel as it is, the farthest first.
				const launch = 120 + (1 - c.rank) * 500;
				const u = (t - launch) / 280;
				if (u >= 1) continue;
				const b = cover.withBands ? bandOf(c.row) : -1;
				const fill = b >= 0 ? bandFill(b) : undefined;
				if (u > 0) {
					flying.push([c, { ...flight(spawn, c, 1 - u), fill }]);
					continue;
				}
				drawCell(ctx, c, { fill });
			} else {
				const b = mode === 'held' ? -1 : bandOf(c.row);
				drawCell(ctx, c, { fill: b >= 0 ? bandFill(b) : undefined });
			}
		}
		for (const [c, f] of flying) drawCell(ctx, c, f);
	}
};

/* ================================================================ wheel + lever */
// The hamster lives in the wheel and jogs while nothing happens. Clicked, it
// leaps out (the wheel coasts on), rides the lever down and the lever version
// runs from there. Closing, it pushes the lever back up and hops back in.
const MILL = { c: [-4.5, -4, 9], R: 7.2 };
function millWheel() {
	const c = PL(...MILL.c);
	const R = MILL.R * s;
	return { c, R, inner: R * 0.84 * 0.86 };
}
function wheelFeet() {
	const w = millWheel();
	return [w.c[0] - 0.4 * s, w.c[1] + w.inner - 0.15 * s];
}
function jogPose(now, base) {
	const [x, y] = wheelFeet();
	const running = omega > 0.6;
	const p = {
		...base,
		x,
		y,
		sq: running ? 1 : breathe(now),
		eye: blinking(now) ? 'shut' : 'open',
		arms: running ? 'run' : 'down',
		legs: running ? 'run' : 'stand',
		phase: rot * 3.2,
		lean: running ? 0.14 : 0,
		ears: running ? 0.5 : 0
	};
	const look = idleU(now, 'look');
	if (look >= 0) p.look = -Math.min(1, Math.sin(look * Math.PI) * 2);
	if (HOVER && hovering && mode === 'idle')
		Object.assign(p, { sq: 0.9, look: -1, lean: 0, arms: 'back', legs: 'stand', eye: 'wide' });
	return p;
}
const both = {
	DUR: lever.DUR,
	actor(ctx, now, t, dt) {
		const lift = TRIGGER === 'grid' ? 0 : 680;
		const back = mode === 'closing' && t >= lift + 470;
		const inWheel = mode === 'idle' || mode === 'approaching' || back;
		let target = 0;
		// While the view travels to the menu and back, the hamster sprints:
		// its wheel is what carries you.
		if (TRIGGER === 'grid' && worldHandle?.menu.travelling?.()) target = 9;
		else if (inWheel && idleU(now, 'pause') < 0 && !(HOVER && hovering)) target = 2.4;
		// Out of the wheel it coasts to a stop; back in, it picks up again.
		omega += (target - omega) * Math.min(1, dt * (target ? 5 : 1.4));
		if (!reduced) rot += omega * dt;
		drawPlinth(ctx, PL(-10, 0, 0), s, { w: 24, cells: [4, 1] });
		const w = millWheel();
		drawWheel(ctx, w.c, w.R, rot, PL, [MILL.c[0], MILL.c[1]]);
		const base = { k: hk(), sq: 1, look: 0, eye: 'open', arms: 'down', legs: 'stand' };
		let pose;
		if (inWheel) pose = { angle: LV.rest, p: jogPose(now, base) };
		else if (mode === 'opening' || mode === 'going') pose = leverOpenPose(t, base);
		else if (mode === 'closing') pose = leverClosePose(t - lift, base, now);
		else {
			const land = ride(LV.end);
			const p = {
				...base,
				x: land.x,
				y: land.y,
				sq: breathe(now),
				eye: blinking(now) ? 'shut' : 'happy'
			};
			p.arms = armsTo(p, land.knob, true);
			pose = { angle: LV.end, p };
		}
		ctx.save();
		ctx.translate(pose.shake ?? 0, 0);
		if (TRIGGER === 'grid') {
			// The lever is keyed to a gear, which turns a second one set into
			// the slab: that one sets the grid going.
			const g = leverGears(pose.angle);
			drawGear(ctx, g.b, g.rb, 9, g.tb, PAL.white);
			drawGear(ctx, g.a, g.ra, 14, g.ta, PAL.aqua);
		}
		drawLever(ctx, PL, LV.base, s, pose.angle, LV.len, logo);
		drawHamster(ctx, pose.p);
		drawWheelFront(ctx, w.c, w.R, PL, [MILL.c[0], MILL.c[1]]);
		ctx.restore();
	},
	fx: (ctx, now, t) => lever.fx(ctx, now, t)
};

/* ================================================================ grid */
// The trigger changes the world itself: its gears set the floor going, and
// the grid rises into the menu tower (page-world's menu), with the page
// names on its faces.

/* ---------------------------------------------------------------- the crank */
// No character: the user's click is the hand. The trigger is a small machine
// on a white grid base, like the exhibits: a gear standing on a post with a
// crank on its axle drives a smaller gear half sunk in the base, as the lift's
// gear is half sunk in the floor, so the drive is seen going into the ground.
// Both stand upright in one plane, facing the way the tower's left face and
// its gear do. While the page travels to the menu's place the crank winds it
// there; then the gears turn tooth for tooth with the lift's gear, so the
// crank is what raises the tower, and turning back, lowers it.
// The wall of grid cubes at the back of the base that the big gear is
// mounted on, as the clock's back gear is: one cube deep, four high.
const WALL = { x: [4, 14], y: [-8 / 3, 0], z: [0, 10], n: [4, 1, 4] };
const CR = {
	y0: WALL.y[0] - 0.15 - 1.1, // the gears' front face, just in front of the wall
	th: 1.1, // their thickness
	m: 0.55, // their module: the crank's gear has 14 teeth, the small one 9
	sunk: [10.8, 0], // the small gear's hub [x, z], on the base's top
	dir: 120, // from the small gear up to the crank's gear, degrees in their plane
	arm: 5.4, // the crank's length, clear of the gear's teeth
	knob: 0.55, // the handle's radius
	out: 1.5, // how far the handle sticks out towards the viewer
	rest: 30 // the crank's angle at rest, in the gears' plane: pointing right,
	// so its handle shows while the trigger is tucked away
};
const TAU = Math.PI * 2;
// The base both grid triggers stand on: a level of white grid cubes, like the
// exhibits' bases in the world.
const BASE = { w: 10, cells: [4, 3], top: PAL.white, sides: true, ink: INK };
function crankGeo() {
	const d = (CR.m * (14 + 9)) / 2;
	const up = (CR.dir * Math.PI) / 180;
	const b = CR.sunk;
	const a = [b[0] + d * Math.cos(up), b[1] + d * Math.sin(up)];
	return { a, b, toB: up + Math.PI };
}
let crankSpin = 0; // turns made winding the page along (radians)
let crankOmega = 0;
let crankUnwind = 0; // what closing turns back so the crank comes to rest
function crankTurn(now, t, dt) {
	const winding =
		mode === 'approaching' ||
		((mode === 'opening' || mode === 'going') && t < 240) ||
		worldHandle?.menu.travelling?.();
	const target = winding ? 9 : 0;
	crankOmega += (target - crankOmega) * Math.min(1, dt * (target ? 8 : 3));
	if (!reduced) crankSpin += crankOmega * dt;
	let turn = crankSpin + (worldHandle?.menu.teeth?.() ?? 0) * (TAU / 14);
	if (mode === 'closing') turn -= crankUnwind * ease.io(t / crankTrigger.DUR.close);
	const nudge = idleU(now, 'nudge');
	if (nudge >= 0) turn += Math.sin(nudge * Math.PI * 3) * 0.12 * (1 - nudge);
	if (HOVER && hovering && mode === 'idle') turn -= 0.25;
	// Clockwise as seen, like a crank wound by a right hand.
	return -turn;
}
/** The base, the stand and the two gears, turned by `turn` (radians). */
function drawTrain(ctx, turn) {
	const g = crankGeo();
	const gear = { y0: CR.y0, th: CR.th, m: CR.m };
	drawPlinth(ctx, PL(4, 0, 0), s, BASE);
	drawGridBlock(ctx, PL, WALL.x, WALL.y, WALL.z, WALL.n);
	// At rest a tooth of the big gear points at the small one and the small
	// one's gap faces it, so they mesh as they turn.
	drawSolidGear(ctx, PL, {
		...gear,
		c: g.b,
		n: 9,
		rot: g.toB + Math.PI - Math.PI / 9 - turn * (14 / 9),
		sunk: true
	});
	drawSolidGear(ctx, PL, { ...gear, c: g.a, n: 14, rot: g.toB + turn });
	return [g.a[0], CR.y0 - 0.35, g.a[1]];
}
const crankTrigger = {
	DUR: { open: 1340, close: 1240, go: 1000 },
	actor(ctx, now, t, dt) {
		const turn = crankTurn(now, t, dt);
		const hub = drawTrain(ctx, turn);
		drawCrank(ctx, PL, hub, (CR.rest * Math.PI) / 180 + turn, CR.arm, CR.knob, CR.out, s);
	},
	fx: () => {}
};

/* ---------------------------------------------------------------- the lever */
// The lever as it was, with nobody pulling it: the click throws it, and it
// drives the same gear train as the crank.
function leverAngle(now, t) {
	if (mode === 'opening' || mode === 'going')
		return t < 240 ? lerp(LV.rest, LV.end, ease.in(t / 240)) : LV.end;
	if (mode === 'closing') {
		if (t < 80) return LV.end;
		if (t < 260) return lerp(LV.end, LV.rest + 5, ease.out((t - 80) / 180));
		return lerp(LV.rest + 5, LV.rest, ease.io((t - 260) / 100));
	}
	if (mode !== 'idle') return LV.end;
	const nudge = idleU(now, 'nudge');
	if (nudge >= 0) return LV.rest - Math.sin(nudge * Math.PI * 3) * 4 * (1 - nudge);
	if (HOVER && hovering) return LV.rest - 10;
	return LV.rest;
}
const leverTrigger = {
	DUR: { open: 1340, close: 1240, go: 1000 },
	actor(ctx, now, t) {
		// The same train as the crank's, with a lever keyed to the big gear:
		// thrown, it turns the gear; then the gear turns on with the lift's.
		const angle = leverAngle(now, t);
		const drive = (worldHandle?.menu.teeth?.() ?? 0) * (TAU / 14);
		const turn = -(((LV.rest - angle) * Math.PI) / 180 + drive);
		const hub = drawTrain(ctx, turn);
		// Upright is a quarter turn in the gears' plane. At rest it leans back
		// (-x, up the screen); thrown, it comes down towards +x, which is down
		// the screen, turning the gear with it.
		drawLeverArm(ctx, PL, hub, Math.PI / 2 + (angle * Math.PI) / 180, 6.6, 0.8, s);
	},
	fx: () => {}
};

function leverGears(angle) {
	const a = PL(LV.base[0], LV.base[1], 1.6);
	const ra = 2.3 * s;
	const rb = ra * (9 / 14);
	// The second gear sits down and to the left of the first, on the slab.
	const b = [a[0] - (ra + rb) * 0.87, a[1] + (ra + rb) * 0.5];
	// The lever turns the first gear; once it has tripped the drive, the gear
	// turns on with the lift's gear in the floor, tooth for tooth.
	const drive = worldHandle?.menu.teeth?.() ?? 0;
	const turn = ((LV.rest - angle) * Math.PI) / 180 + drive * ((Math.PI * 2) / 14);
	const tb = -turn * (14 / 9) + Math.PI / 9;
	return { a, ra, ta: turn, b, rb, tb };
}
/** Where the grid's drive starts: the gear that passes it on, on screen. */
function gridOrigin() {
	const [x, y] = toScreen(PL(crankGeo().b[0], CR.y0, crankGeo().b[1]));
	return { x, y };
}
/** For the world: where the menu's drive starts, and how many pages it lists. */
export const menuOrigin = () => gridOrigin();
let worldHandle = null;

const FACE = (() => {
	const S = Math.SQRT1_2;
	const sinE = SIN_E;
	const cosE = COS_E;
	return {
		right: `matrix(${S}, ${-S * sinE}, 0, ${cosE}, 0, 0)`,
		left: `matrix(${S}, ${S * sinE}, 0, ${cosE}, 0, 0)`,
		z: cosE
	};
})();
/** The page names laid on the block's faces, as IsoMenu.svelte did. */
function showGridMenu(placement) {
	if (placement.labels) {
		// The names are built on the tower itself; the links lie over them,
		// unseen, for pointing, clicking and the keyboard.
		const links = PAGES.map((p, n) => {
			const r = placement.labels[n];
			// Cut to the plate's slanted outline: the box alone overlaps the
			// row above, so pointing at one name lit the next.
			const clip = r.quad
				? `;clip-path:polygon(${r.quad.map(([x, y]) => `${(x - r.x0).toFixed(1)}px ${(y - r.y0).toFixed(1)}px`).join(',')})`
				: '';
			return `<a class="hit" href="${p.href}" data-i="${n}" style="left:${r.x0}px;top:${r.y0}px;width:${r.x1 - r.x0}px;height:${r.y1 - r.y0}px${clip}" ${n === here ? 'aria-current="page"' : ''}>${p.label}</a>`;
		});
		menu = el(
			`<div id="lab-menu" class="grid-menu built" role="dialog" aria-modal="true" aria-label="Pages">${links.join('')}<p class="lab-hud">${PHONE_MENU ? `Pages · back or the ${TRIGGER === 'lever' ? 'lever' : 'crank'} closes` : 'Pages · Esc closes'}</p></div>`
		);
		document.body.append(menu);
		wireMenu();
		return;
	}
	const { cornerX, cornerY, rowHeight, cube } = placement;
	const rows = PAGES.map(
		(p, n) =>
			`<li class="row" style="left:${cornerX}px;top:${cornerY + n * rowHeight}px;--i:${n};--row:${(rowHeight / FACE.z).toFixed(1)}px;--cube:${cube.toFixed(1)}px">` +
			`<span class="number raised" style="transform:${FACE.left} translateX(-100%)" data-text="${pad(n + 1)}" aria-hidden="true"><span class="face">${pad(n + 1)}</span></span>` +
			`<a class="label raised" href="${p.href}" data-i="${n}" style="transform:${FACE.right}" data-text="${p.label}" ${n === here ? 'aria-current="page"' : ''}><span class="face">${p.label}</span></a>` +
			`</li>`
	);
	menu = el(
		`<div id="lab-menu" class="grid-menu" role="dialog" aria-modal="true" aria-label="Pages"><ul>${rows.join('')}</ul><p class="lab-hud">Pages · Esc closes</p></div>`
	);
	document.body.append(menu);
	wireMenu();
	requestAnimationFrame(() => menu?.classList.add('open'));
}

const K = {
	crank: crankTrigger,
	lever: leverTrigger,
	cube,
	// Parked with the hamster.
	both,
	'hamster-lever': lever,
	wheel
}[TRIGGER];

/* ================================================================ the menu */
let menu = null;
const measureText = (() => {
	const c = document.createElement('canvas').getContext('2d');
	return (text) => {
		c.font = '900 100px FUNGIS';
		return c.measureText(text.toUpperCase()).width / 100;
	};
})();

function showMenu() {
	const items =
		cover.kind === 'net'
			? cover.faces.map((f, n) => {
					const w = f.x1 - f.x0;
					const size = Math.min((0.56 * w) / measureText(PAGES[n].label), 0.42 * w, 92);
					return `<a class="face" href="${PAGES[n].href}" data-i="${n}" style="left:${f.x0}px;top:${f.y0}px;width:${w}px;height:${f.y1 - f.y0}px;--i:${n};--size:${size.toFixed(1)}px">${paint(n)}</a>`;
				})
			: cover.bands.map((b, n) => {
					const h = b.y1 - b.y0;
					const size = Math.min(h * 1.05, 120);
					return `<a class="band" href="${PAGES[n].href}" data-i="${n}" style="left:${b.x0}px;top:${b.y0}px;right:0;height:${h}px;--i:${n};--size:${size.toFixed(1)}px">${paint(n)}</a>`;
				});
	menu = el(
		`<div id="lab-menu" role="dialog" aria-modal="true" aria-label="Pages">${items.join('')}<p class="lab-hud">Pages · Esc closes</p></div>`
	);
	document.body.append(menu);
	wireMenu();
}
function wireMenu() {
	const links = $$('a', menu);
	menu.addEventListener('pointerover', (e) => {
		const a = e.target.closest('a[data-i]');
		setHot(a ? +a.dataset.i : -1);
	});
	menu.addEventListener('pointerleave', () => setHot(-1));
	links.forEach((a) => a.addEventListener('focus', () => setHot(+a.dataset.i)));
	menu.addEventListener('click', (e) => {
		const a = e.target.closest('a[data-i]');
		if (!a) return;
		e.preventDefault();
		pick(+a.dataset.i);
	});
	// The dialog takes focus; arrows or Tab move onto the pages.
	menu.tabIndex = -1;
	menu.focus({ preventScroll: true });
}
function paint(n) {
	return `<span class="paint"><small>${pad(n + 1)}</small><span class="w">${PAGES[n].label}</span>${n === here ? '<small>You are here</small>' : ''}</span>`;
}
function setHot(i) {
	if (i === hot) return;
	hot = i;
	if (GRID) worldHandle?.menu.setHover(i);
	if (menu) $$('a', menu).forEach((a) => a.classList.toggle('hot', +a.dataset.i === hot));
}
function hideMenu() {
	menu?.remove();
	menu = null;
	hot = -1;
}

/* ================================================================ actions */
const lock = (on) => (document.documentElement.style.overflow = on ? 'hidden' : '');
const make = (scroll) => (TRIGGER === 'wheel' ? makeWheelCover(scroll) : makeNetCover(scroll));

function open() {
	if (mode !== 'idle') return;
	if (GRID) return openGrid();
	mode = 'opening';
	lock(true);
	cover = make(scrollY);
	button.setAttribute('aria-expanded', 'true');
	run('open', K.DUR.open, () => {
		mode = 'open';
		if (cover.kind === 'wheel') cover.withBands = true;
		showMenu();
	});
}
function close() {
	if (mode !== 'open' && mode !== 'held') return;
	if (GRID) return closeGrid();
	hideMenu();
	mode = 'closing';
	run('close', K.DUR.close, () => {
		mode = 'idle';
		cover = null;
		fxDirty = true;
		lock(false);
		button.setAttribute('aria-expanded', 'false');
	});
}
function leave(href) {
	// The pages' heads look for 'grid' to start with their text stepped back.
	session('tess7-arrive', GRID ? 'grid' : TRIGGER);
	// Phones: the menu's history entry gives way to the next page, so back
	// from there comes to this page as it was, not to its open menu.
	if (menuEntry) {
		menuEntry = false;
		location.replace(href);
	} else location.href = href;
}
// Phones: the back gesture closes the menu. Opening it pushes a history entry
// (scroll left alone); back pops it and closes the menu, or closes it as soon
// as it stands if it is still on its way; closing otherwise takes the entry
// back off.
let menuEntry = false;
let closeWhenOpen = false;
addEventListener('popstate', () => {
	if (!menuEntry) return;
	menuEntry = false;
	setTimeout(() => (history.scrollRestoration = 'auto'));
	if (mode === 'open') close();
	else if (mode === 'approaching' || mode === 'opening') closeWhenOpen = true;
});
function pick(i) {
	if (mode !== 'open') return;
	if (i === here) return close();
	mode = 'leaving';
	setHot(i);
	run('pick', 240, () => leave(PAGES[i].href));
}
function go(href) {
	if (mode !== 'idle') return;
	mode = 'going';
	lock(true);
	if (GRID) {
		// The trigger is worked, the grid rises, and the page changes under it.
		run('go', 240, () => {
			gridUp(true);
			const up = worldHandle ? worldHandle.menu.open() : Promise.resolve();
			up.then(() => leave(href));
		});
		return;
	}
	cover = make(scrollY);
	run('go', K.DUR.go, () => leave(href));
}
/** While the block stands, the page's own text steps back (it would sit on the block). */
const gridUp = (on) => document.documentElement.classList.toggle('grid-up', on);
function openGrid() {
	if (!worldHandle) return;
	lock(true);
	button.setAttribute('aria-expanded', 'true');
	// Phones: the page's text stays on its boards while the page travels, and
	// steps back only as the tower starts up (the boards go down then), so no
	// blank boards fly past.
	const textLate = PHONE_MENU;
	if (!textLate) gridUp(true);
	if (PHONE_MENU && !menuEntry) {
		history.scrollRestoration = 'manual';
		history.pushState({ tessMenu: true }, '');
		menuEntry = true;
	}
	const raise = () =>
		(textLate && gridUp(true), worldHandle.menu.open()).then((placement) => {
			if (mode !== 'opening') return;
			mode = 'open';
			showGridMenu(placement);
			if (closeWhenOpen) {
				closeWhenOpen = false;
				close();
			}
		});
	if (TRIGGER === 'lever') {
		// The lever is thrown first (240 ms); at its stop the page travels to
		// the menu's place and the lift starts.
		mode = 'opening';
		run('open', 240, raise);
		return;
	}
	// The crank winds the page in to the menu's place, turns on a little
	// (240 ms), and the lift starts.
	mode = 'approaching';
	worldHandle.menu.approach().then(() => {
		if (mode !== 'approaching') return;
		mode = 'opening';
		run('open', 240, raise);
	});
}
function closeGrid() {
	// Closed by the trigger (or Esc): take the menu's history entry back off.
	if (menuEntry) {
		menuEntry = false;
		history.back();
		setTimeout(() => (history.scrollRestoration = 'auto'), 50);
	}
	hideMenu();
	mode = 'closing';
	// Turning back, the crank also undoes what winding the page along left
	// over a whole turn, so it comes to rest where it started.
	crankUnwind = crankSpin - TAU * Math.round(crankSpin / TAU);
	const down = worldHandle ? worldHandle.menu.close() : Promise.resolve();
	// The text comes back once the block has gone down, not while it still stands.
	down.then(() => gridUp(false));
	run('close', K.DUR.close, () =>
		down.then(() => {
			mode = 'idle';
			crankSpin -= crankUnwind;
			crankUnwind = 0;
			lock(false);
			button.setAttribute('aria-expanded', 'false');
		})
	);
}

button.addEventListener('click', () => (mode === 'idle' ? open() : close()));

/* ================================================================ tucking away */
// Out of use, the trigger keeps out of the way: it is small, and half of it
// is slid off the left edge, so only the gear's right half and the crank's
// handle show. It comes out when the pointer nears the left edge, when it has
// keyboard focus, and while the menu runs. (Coming out never opens the menu:
// hovering still does nothing to the menu itself. On touch, tapping what
// shows opens it.)
let near = false;
let tuckTimer = 0;
let tuckMode = '';
/** Phones, a first visit: the trigger slides fully out once (see below). */
let peeking = false;
function syncTuck() {
	// (Phones: it stays a sliver while the menu runs, so the covering tower's
	// names have the width; its crank still turns in the sliver.)
	const sliverOnly = PHONE_MENU;
	const out =
		!TUCK ||
		near ||
		peeking ||
		(mode !== 'idle' && !sliverOnly) ||
		button.matches(':focus-visible');
	document.documentElement.classList.toggle('trigger-out', out);
}
// Phones have no pointer to bring the trigger out, so on a first visit, once
// the page has settled, it slides fully out for a moment and tucks again:
// that is where the menu is. (Once per device.)
if (PHONE_MENU && TUCK) {
	let seen = false;
	try {
		seen = localStorage.getItem('tess7-peeked') === '1';
	} catch {
		// Storage blocked: it peeks on every page; harmless.
	}
	if (!seen)
		setTimeout(() => {
			if (mode !== 'idle') return;
			peeking = true;
			syncTuck();
			setTimeout(() => {
				peeking = false;
				syncTuck();
				try {
					localStorage.setItem('tess7-peeked', '1');
				} catch {
					// See above.
				}
			}, 1600);
		}, 2400);
}
addEventListener('pointermove', (e) => {
	if (e.pointerType === 'touch') return;
	const reach = 48;
	const want = e.clientX < BW + reach && e.clientY > ay - reach && e.clientY < ay + BH + reach;
	clearTimeout(tuckTimer);
	if (want) {
		near = true;
		syncTuck();
	} else if (near)
		tuckTimer = setTimeout(() => {
			near = false;
			syncTuck();
		}, 450);
});
document.documentElement.addEventListener('pointerleave', () => {
	clearTimeout(tuckTimer);
	near = false;
	syncTuck();
});
button.addEventListener('focus', syncTuck);
button.addEventListener('blur', syncTuck);
button.addEventListener('pointerenter', () => (hovering = true));
button.addEventListener('pointerleave', () => (hovering = false));
addEventListener('keydown', (e) => {
	if (!menu) return;
	const links = $$('a', menu);
	if (e.key === 'Escape') {
		close();
		button.focus();
	} else if (e.key === 'ArrowDown' || e.key === 'ArrowRight')
		links[(Math.max(hot, -1) + 1) % links.length].focus();
	else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft')
		links[(hot - 1 + links.length) % links.length].focus();
	else if (e.key === 'Tab') {
		// Keep focus in the menu: its links, then the trigger that closes it.
		const ring = [...links, button];
		const n = ring.indexOf(document.activeElement);
		(ring[(n + (e.shiftKey ? -1 : 1) + ring.length) % ring.length] ?? links[0]).focus();
	} else return;
	e.preventDefault();
});

// Links in the page go the same way, without the menu.
for (const a of $$('main a[href], footer a[href], .corner[href]')) {
	const h = a.getAttribute('href');
	if (MAP[h]) a.setAttribute('href', MAP[h]);
}
document.addEventListener('click', (e) => {
	const a = e.target.closest('a[href]');
	if (!a || a.closest('#lab-menu') || a.hasAttribute('data-lab') || e.defaultPrevented) return;
	if (e.metaKey || e.ctrlKey || e.shiftKey || a.target) return;
	const h = a.getAttribute('href');
	if (!/^(index|about|page)\.html/.test(h)) return;
	e.preventDefault();
	go(h);
});

/* ================================================================ arriving */
let worldDrawn;
const worldReady = new Promise((r) => (worldDrawn = r));
/** Pages hand over the promise from setup(), so the cover lifts once the world is drawn. */
export function ready(p) {
	Promise.resolve(p).then(
		(world) => {
			worldHandle = world ?? null;
			worldHandle?.menu.setCurrent?.(here);
			worldDrawn();
		},
		(err) => {
			worldDrawn();
			console.error(err);
			const note = el(
				`<p class="lab-note" role="status">The 3D world did not load. Try a hard reload (Ctrl+Shift+R). If it still fails, check that <code>pnpm mockups</code> is running and that this page is open on port 5190.<small></small></p>`
			);
			// Say what actually failed, so it can be passed on.
			note.querySelector('small').textContent = String(err?.message ?? err);
			document.body.append(note);
		}
	);
}
// Arriving through the grid: the page opens with the block standing (the
// screen stays aqua until it is built), then the block sinks back.
let holdArrival = false;
if (session('tess7-arrive') && GRID) {
	session('tess7-arrive', null);
	scrollTo(0, 0);
	mode = 'held';
	lock(true);
	holdArrival = true;
	document.documentElement.classList.add('grid-up');
	queueMicrotask(async () => {
		await Promise.race([worldReady, new Promise((r) => setTimeout(r, 2500))]);
		if (worldHandle) await worldHandle.menu.open(true);
		holdArrival = false;
		await new Promise((r) => setTimeout(r, 250));
		close();
	});
} else if (session('tess7-arrive')) {
	session('tess7-arrive', null);
	scrollTo(0, 0);
	mode = 'held';
	lock(true);
	cover = make(0);
	if (cover.kind === 'wheel') cover.withBands = false;
	button.setAttribute('aria-expanded', 'false');
	const start = performance.now();
	queueMicrotask(async () => {
		await Promise.race([
			worldReady.then(() => new Promise((r) => setTimeout(r, 450))),
			new Promise((r) => setTimeout(r, 2200))
		]);
		if (performance.now() - start < 350) await new Promise((r) => setTimeout(r, 350));
		close();
	});
}

/* ================================================================ loop */
let last = performance.now();
function frame(now) {
	const dt = Math.min(0.05, (now - last) / 1000);
	last = now;
	if (seq && T(now) >= seq.dur) {
		const then = seq.then;
		seq = null;
		then?.();
	}
	idleTick(now);
	if (mode !== tuckMode) {
		tuckMode = mode;
		syncTuck();
	}
	const t = T(now);
	actx.setTransform(dpr, 0, 0, dpr, 0, 0);
	actx.clearRect(0, 0, BW, BH);
	K.actor(actx, now, t, dt);
	if (mode !== 'idle' || fxDirty) {
		fctx.setTransform(dpr, 0, 0, dpr, 0, 0);
		fctx.clearRect(0, 0, v.W, v.H);
		if (mode !== 'idle') K.fx(fctx, now, t);
		fxDirty = false;
	}
	// The plain aqua screen held the place until the cover (or the block) was there.
	if (!holdArrival) document.documentElement.classList.remove('arriving');
	requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

addEventListener('resize', () => {
	measure();
	if (mode === 'open') {
		hideMenu();
		cover = make(scrollY);
		if (cover.kind === 'wheel') cover.withBands = true;
		showMenu();
	}
	fxDirty = true;
});

/* ================================================================ page bits */
document.body.prepend(
	el(
		`<a class="corner tr btn pink" href="page.html?p=events">Register <span aria-hidden="true">↗</span></a>`
	)
);
const foot = $('footer[data-foot]');
if (foot) {
	foot.className = 'foot';
	foot.innerHTML = `
		<div class="panel"><p class="h2">${esc(footer.headline)}</p>
		<div class="cols">
			<div><span class="label">Find us</span><p>${footer.address.map(esc).join('<br>')}</p></div>
			<div><span class="label">Write</span><p><a class="ul" href="mailto:${esc(footer.email)}">${esc(footer.email)}</a>${footer.links.map((l) => `<br>${link(l, 'ul')}`).join('')}</p></div>
			<div><span class="label">Pages</span><p>${PAGES.map((p) => `<a class="ul" href="${p.href}">${p.label}</a>`).join('<br>')}</p></div>
			<div><span class="label">When</span><p>${footer.when.map(esc).join('<br>')}</p></div>
		</div>
		<div class="base label"><span>${esc(footer.copyright)}</span><a class="ul" href="#" id="top" data-lab>Back to top ↑</a></div></div>`;
	$('#top', foot).addEventListener('click', (e) => {
		e.preventDefault();
		scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' });
	});
}

// The lab's own controls (not part of the design).
const url = (k, val) => {
	const u = new URL(location.href);
	u.searchParams.set(k, val);
	return u.pathname.split('/').pop() + u.search;
};
document.body.append(
	el(`<nav class="labbar" aria-label="Lab">
		<span>Trigger</span>
		${KINDS.map((k) => `<a data-lab href="${url('trigger', k)}" ${k === TRIGGER ? 'aria-current="true"' : ''}>${KIND_LABEL[k]}</a>`).join('')}
		<a data-lab href="${url('hover', HOVER ? '0' : '1')}">Hover windup: ${HOVER ? 'on' : 'off'}</a>
		${phone() ? `<span>Phone</span>${CONCEPTS.map((k) => `<a data-lab href="${url('m', k)}" ${k === CONCEPT ? 'aria-current="true"' : ''}>${k}</a>`).join('')}` : ''}
		${GRID ? `<span>Tone</span>${NAME_TONES.map((k) => `<a data-lab href="${url('tone', k)}" ${k === MENU_NAME_TONE ? 'aria-current="true"' : ''}>${k}</a>`).join('')}` : ''}	</nav>`)
);

/* ================================================================ reveal */
const io = new IntersectionObserver(
	(entries) =>
		entries.forEach((e) => {
			if (!e.isIntersecting) return;
			e.target.classList.add('in');
			io.unobserve(e.target);
		}),
	{ rootMargin: '0px 0px -10% 0px' }
);
export function watch(root = document) {
	$$('[data-in]:not(.in)', root).forEach((n) => io.observe(n));
}

/** For captures and the README: drive the lab from outside. */
window.lab = {
	open,
	close,
	pick,
	go: (h) => go(h),
	hot: setHot,
	seek: (t) => (frozen = t),
	release: () => (frozen = null),
	get mode() {
		return mode;
	}
};
