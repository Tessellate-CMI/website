// The menu button is a thing in the world, and what it does visibly causes
// the page change: a small machine on the left edge, halfway down the screen
// (machine.ts draws it). A gear on a wall of grid cubes, with a crank on its
// axle, drives a smaller gear half sunk in a white grid-cube base, as the
// lift's gear is half sunk in the floor. The base's front says MENU.
//
// Clicked, the crank winds the page down to the menu's place; there its gears
// turn tooth for tooth with the lift's gear, so the crank raises the menu
// tower out of the floor (page-world's menu), with the page names on its
// face. Closing, it turns back as the tower sinks and comes to rest where it
// started. Picking a page carries straight on: the next page opens with the
// tower standing and lowers it. Links in the page go the same way, without
// the menu.
//
// Out of use it keeps out of the way, slid part way off the left edge, as far
// as still leaves MENU in view (tuck.ts); it comes out when the pointer nears
// it. After six quiet seconds the crank is nudged now and then.
//
// Phones have the lift's call panel instead (lift-panel.ts), in the screen's
// bottom-right corner, under the thumb: pressing its button calls the tower,
// which rises over the screen where the page is (the page makes no trip).

import type { PageWorldHandle } from '#lib/scene/page-world.ts';
import { worldView } from '#lib/scene/frame.ts';
import { createLiftPanel } from './lift-panel.ts';
import { createMachine, TEETH } from './machine.ts';
import { createMenuLinks } from './menu-links.ts';
import { isPhone, viewWidth } from './phone.ts';
import type { Actor } from './rig.ts';
import { createAside } from './aside.ts';
import { createTuck } from './tuck.ts';

export type TriggerPage = { href: string; label: string };

export type TriggerOptions = {
	actor: HTMLCanvasElement;
	button: HTMLButtonElement;
	pages: TriggerPage[];
	/** Which page is open (its index in `pages`, or -1). */
	here: number;
	/** Go to another page of the site (SvelteKit's goto), replacing this history entry if asked. */
	navigate(href: string, replace: boolean): void;
	/** Phones: give the open menu a history entry of its own, so the back gesture closes it. */
	pushMenuEntry(): void;
	/** Take that entry back off (the menu was closed some other way). */
	popMenuEntry(): void;
};

export type Trigger = {
	/** A page's world, once it is built (or null if it could not be). */
	attach(world: Promise<PageWorldHandle | null>): void;
	/** The page's world is going away. */
	detach(): void;
	/** The page now open. */
	setHere(i: number): void;
	/** Follow a link in the page: work the trigger, raise the tower, then go. False if not now. */
	go(href: string): boolean;
	/** Where the menu's drive starts: the gear that passes it on, on screen. */
	origin(): { x: number; y: number };
	/** The back gesture took the menu's history entry off: close the menu. */
	back(): void;
	destroy(): void;
};

type Mode =
	| 'idle'
	| 'approaching'
	| 'opening'
	| 'open'
	| 'closing'
	| 'leaving'
	| 'going'
	// The tower standing on an arriving page, waiting for its world.
	| 'held';

const TAU = Math.PI * 2;
// The machine's size against the world's: its cubes a little smaller than
// the world's, and no smaller than this many pixels per scene unit (phones).
const SCALE = { k: 0.86, min: 7.4 };
/** The lift panel's pixels per scene unit on phones. */
const PANEL_PPU = 6.5;
// How much of the gear machine at most slides off the left edge out of use,
// and how much of its MENU sign stays clear of the edge (px).
const TUCK = { most: 0.45, signClear: 6 };
/** How long a press holds the lift panel's button in (ms). */
const PRESS_MS = 200;
const DUR = { close: 1240 };
const MIN_VIEW_HEIGHT = 78;

/** The world's pixels per scene unit in a window W x H (as the page world's resize, page-world/index.ts). */
function worldPpu(W: number, H: number) {
	const aspect = W / H;
	const vh = Math.max(viewWidth(W) / aspect, MIN_VIEW_HEIGHT);
	return W / (vh * aspect);
}
const clamp01 = (t: number) => (t < 0 ? 0 : t > 1 ? 1 : t);
function easeInOut(t: number) {
	t = clamp01(t);
	return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

export function createTrigger(options: TriggerOptions): Trigger {
	const { actor, button, pages } = options;
	let here = options.here;
	const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
	const root = document.documentElement;
	// The gear machine, or on phones the lift panel; made again if the window
	// crosses the phone breakpoint.
	let machine: Actor | null = null;
	let phone = isPhone();
	function build() {
		machine?.dispose();
		machine = null;
		try {
			machine = phone ? createLiftPanel(actor) : createMachine(actor);
			machine.setHere(here);
		} catch {
			// No WebGL: the world cannot be drawn either, and the page goes without.
		}
	}
	build();

	/* ------------------------------------------------------------ size */
	let BW = 0;
	let BH = 0;
	let top = 0;
	function measure() {
		if (isPhone() !== phone) {
			phone = isPhone();
			build();
		}
		const w = document.getElementById('world');
		const view = w ? worldView(w) : null;
		const W = view?.width || innerWidth;
		const H = view?.height || innerHeight;
		const ppu = phone ? PANEL_PPU : Math.max(worldPpu(W, H), SCALE.min) * SCALE.k;
		// Drawn at twice the screen's resolution (up to 3 device pixels to the
		// CSS pixel) and scaled down by the browser: at the screen's own
		// resolution its small gear teeth and letters came out jagged.
		const dpr = Math.min((devicePixelRatio || 1) * 2, 3);
		const size = machine?.resize(ppu, dpr) ?? { w: Math.round(17 * ppu), h: Math.round(25 * ppu) };
		BW = size.w;
		BH = size.h;
		// The gear machine on the left edge, halfway down the screen; the lift
		// panel in the bottom-right corner (the stylesheet places it).
		top = Math.round((H - BH) / 2);
		for (const n of [actor, button]) {
			n.style.width = `${BW}px`;
			n.style.height = `${BH}px`;
			n.style.top = phone ? '' : `${top}px`;
		}
		// Out of use the gear machine is slid part way off the edge, and the
		// page's text keeps clear only of what shows (phones: see the stylesheet).
		const sign = machine?.shownFrom() ?? 0;
		const tuck = sign ? Math.max(0, Math.min(TUCK.most * BW, sign - TUCK.signClear)) : 0;
		root.style.setProperty('--tuck', `${Math.round(tuck)}px`);
		root.style.setProperty('--actor-w', `${Math.round(BW - tuck + 6)}px`);
		root.style.setProperty('--actor-h', `${BH + 6}px`);
	}
	measure();

	/* ------------------------------------------------------------ timeline */
	let mode: Mode = 'idle';
	let seq: { dur: number; then?: () => void; t0: number } | null = null;
	let world: PageWorldHandle | null = null;
	function run(dur: number, then?: () => void) {
		const now = performance.now();
		seq = { dur, then, t0: reduced ? now - dur - 1 : now };
	}
	const T = (now: number) => (seq ? now - seq.t0 : 1e9);

	/* ------------------------------------------------------------ idle life */
	let quietSince = performance.now();
	let nudge: { start: number; end: number } | null = null;
	function idleTick(now: number) {
		if (reduced || mode !== 'idle') {
			quietSince = now;
			nudge = null;
			return;
		}
		if (!nudge && now - quietSince > 6000) nudge = { start: now, end: now + 700 };
		if (nudge && now > nudge.end) {
			nudge = null;
			quietSince = now;
		}
	}

	/* ------------------------------------------------------------ the crank */
	let crankSpin = 0; // turns made winding the page along (radians)
	let crankOmega = 0;
	let crankUnwind = 0; // what closing turns back so the crank comes to rest
	function crankTurn(now: number, t: number, dt: number) {
		const winding =
			mode === 'approaching' ||
			((mode === 'opening' || mode === 'going') && t < 240) ||
			!!world?.menu.travelling();
		const target = winding ? 9 : 0;
		crankOmega += (target - crankOmega) * Math.min(1, dt * (target ? 8 : 3));
		if (!reduced) crankSpin += crankOmega * dt;
		// The crank's gear turns tooth for tooth with the lift's.
		let turn = crankSpin + (world?.menu.teeth() ?? 0) * (TAU / TEETH.big);
		if (mode === 'closing') turn -= crankUnwind * easeInOut(t / DUR.close);
		if (nudge) {
			const u = clamp01((now - nudge.start) / (nudge.end - nudge.start));
			turn += Math.sin(u * Math.PI * 3) * 0.12 * (1 - u);
		}
		// Clockwise as seen, like a crank wound by a right hand.
		return -turn;
	}
	function draw(now: number, t: number, dt: number) {
		// (The machine skips frames where nothing it shows has changed.)
		machine?.draw({ turn: crankTurn(now, t, dt), pressed: now - pressedAt < PRESS_MS });
	}

	function origin() {
		const hub = machine?.hub() ?? { x: BW * 0.7, y: BH * 0.7 };
		// The gear machine as it stands out (the tower is placed by it, not by
		// where it is tucked); the lift panel wherever the stylesheet put it.
		if (!phone) return { x: 6 + hub.x, y: top + hub.y };
		// (Where it stands out, should it be stepping back out from aside.)
		return { x: actor.offsetLeft + hub.x, y: actor.offsetTop + hub.y };
	}

	/* ------------------------------------------------------------ the menu */
	const links = createMenuLinks({
		pages,
		here: () => here,
		onHot: (i) => world?.menu.setHover(i),
		onPick: (i) => pick(i)
	});

	/* ------------------------------------------------------------ actions */
	const lock = (on: boolean) => (root.style.overflow = on ? 'hidden' : '');
	/** While the tower stands, the page's own text steps back (it would sit on the tower). */
	const gridUp = (on: boolean) => root.classList.toggle('grid-up', on);
	const expanded = (on: boolean) => button.setAttribute('aria-expanded', String(on));

	function open() {
		if (mode !== 'idle' || !world) return;
		const w = world;
		lock(true);
		expanded(true);
		// Phones: the page's text stays on its boards while the page travels, and
		// steps back only as the tower starts up, so no blank boards fly past.
		const textLate = isPhone();
		if (!textLate) gridUp(true);
		if (isPhone() && !menuEntry) {
			options.pushMenuEntry();
			menuEntry = true;
		}
		const raise = () => {
			if (textLate) gridUp(true);
			w.menu.open().then(({ labels }) => {
				if (mode !== 'opening') return;
				mode = 'open';
				links.show(labels);
				if (closeWhenOpen) {
					closeWhenOpen = false;
					close();
				}
			});
		};
		// The crank winds the page in to the menu's place, turns on a little
		// (240 ms), and the lift starts.
		mode = 'approaching';
		w.menu.approach().then(() => {
			if (mode !== 'approaching') return;
			mode = 'opening';
			run(240, raise);
		});
	}
	function close() {
		if (mode !== 'open' && mode !== 'held') return;
		// Closed by the trigger (or Esc): take the menu's history entry back off.
		if (menuEntry) {
			menuEntry = false;
			options.popMenuEntry();
		}
		links.hide();
		mode = 'closing';
		// Turning back, the crank also undoes what winding the page along left
		// over a whole turn, so it comes to rest where it started.
		crankUnwind = crankSpin - TAU * Math.round(crankSpin / TAU);
		const down = world ? world.menu.close() : Promise.resolve();
		// The text comes back once the tower has gone down, not while it still stands.
		down.then(() => gridUp(false));
		run(DUR.close, () =>
			down.then(() => {
				mode = 'idle';
				crankSpin -= crankUnwind;
				crankUnwind = 0;
				lock(false);
				expanded(false);
			})
		);
	}

	// Set when this page is left through the tower; the next page then opens
	// with the tower standing and lowers it.
	let arriving = false;
	// The plain aqua screen holds the place until the arriving page's tower is drawn.
	let holdArrival = false;
	function leave(href: string) {
		arriving = true;
		holdArrival = true;
		// Phones: the menu's history entry gives way to the next page, so back
		// from there comes to this page as it was, not to its open menu.
		const replace = menuEntry;
		menuEntry = false;
		options.navigate(href, replace);
	}
	// Phones: the back gesture closes the menu. Opening it adds a history
	// entry; back takes it off and closes the menu, or closes it as soon as it
	// stands if it is still on its way.
	let menuEntry = false;
	let closeWhenOpen = false;
	function back() {
		if (!menuEntry) return;
		menuEntry = false;
		if (mode === 'open') close();
		else if (mode === 'approaching' || mode === 'opening') closeWhenOpen = true;
	}
	function pick(i: number) {
		if (mode !== 'open') return;
		if (i === here) return close();
		mode = 'leaving';
		links.setHot(i);
		run(240, () => leave(pages[i].href));
	}
	function go(href: string) {
		if (!world) return false;
		if (mode !== 'idle') return true;
		const w = world;
		mode = 'going';
		lock(true);
		// The trigger is worked, the tower rises, and the page changes under it.
		run(240, () => {
			gridUp(true);
			w.menu.open().then(() => leave(href));
		});
		return true;
	}

	// (The lift panel's button goes in for a moment at each press.)
	let pressedAt = -Infinity;
	const onClick = () => {
		pressedAt = performance.now();
		if (mode === 'idle') open();
		else close();
	};
	button.addEventListener('click', onClick);

	/* ------------------------------------------------------------ tucking away */
	const tuck = createTuck({
		button,
		inUse: () => mode !== 'idle',
		box: () => ({ w: BW, h: BH, top })
	});
	let tuckMode: Mode | '' = '';
	// Phones: the lift panel steps aside while it would cover the page's text.
	const aside = createAside({
		active: () => phone,
		box: () =>
			new DOMRect(button.offsetLeft, button.offsetTop, button.offsetWidth, button.offsetHeight)
	});

	const onKey = (e: KeyboardEvent) => links.onKey(e, button, close);
	addEventListener('keydown', onKey);

	/* ------------------------------------------------------------ pages */
	let token = 0;
	function attach(promise: Promise<PageWorldHandle | null>) {
		const mine = ++token;
		let drawn!: () => void;
		const ready = new Promise<void>((r) => (drawn = r));
		promise.then(
			(w) => {
				if (mine !== token) return;
				world = w;
				world?.menu.setCurrent(here);
				// A new page's text under the lift panel.
				aside.sync();
				drawn();
			},
			() => drawn()
		);
		if (!arriving) return;
		// Arriving through the tower: the page opens with it standing (the
		// screen stays aqua until it is built), then it sinks back.
		arriving = false;
		clearTimeout(strandedTimer);
		scrollTo(0, 0);
		mode = 'held';
		seq = null;
		lock(true);
		gridUp(true);
		expanded(false);
		void (async () => {
			await Promise.race([ready, new Promise((r) => setTimeout(r, 2500))]);
			if (mine !== token) return;
			if (world) await world.menu.open(true);
			holdArrival = false;
			await new Promise((r) => setTimeout(r, 250));
			if (mine === token) close();
		})();
	}
	function reset() {
		links.hide();
		seq = null;
		mode = 'idle';
		arriving = false;
		holdArrival = false;
		menuEntry = false;
		closeWhenOpen = false;
		crankSpin = 0;
		crankUnwind = 0;
		lock(false);
		gridUp(false);
		expanded(false);
	}
	let strandedTimer = 0;
	function detach() {
		token++;
		world = null;
		if (arriving) {
			// Leaving through the tower: hold the screen until the next page's is up.
			root.classList.add('arriving');
			// A page with no world of its own (an error page) never takes it down.
			strandedTimer = window.setTimeout(() => arriving && reset(), 3000);
			return;
		}
		// Left some other way (the browser's back button) with the menu up.
		if (mode !== 'idle') reset();
	}

	/* ------------------------------------------------------------ loop */
	let last = performance.now();
	let frame = 0;
	function tick(now: number) {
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
			tuck.sync();
		}
		draw(now, T(now), dt);
		if (!holdArrival) root.classList.remove('arriving');
		frame = requestAnimationFrame(tick);
	}
	frame = requestAnimationFrame(tick);
	// Close the menu only when the width changes. Phones change the height
	// whenever the address bar shows or hides, and that should not close it.
	let lastWidth = innerWidth;
	function onResize() {
		measure();
		if (innerWidth !== lastWidth) {
			lastWidth = innerWidth;
			close();
		}
	}
	addEventListener('resize', onResize);

	return {
		attach,
		detach,
		setHere(i) {
			here = i;
			machine?.setHere(i);
		},
		go,
		origin,
		back,
		destroy() {
			cancelAnimationFrame(frame);
			clearTimeout(strandedTimer);
			removeEventListener('resize', onResize);
			removeEventListener('keydown', onKey);
			button.removeEventListener('click', onClick);
			tuck.destroy();
			aside.destroy();
			links.hide();
			machine?.dispose();
		}
	};
}
