// Every page is a piece of the home scene's world. One canvas sits behind the
// whole page and its camera follows the scroll one to one, as the hero's
// does. Text stands on boards on clear floor, each section's exhibit stands on
// the floor beside it, and section headings are built in the title lettering
// standing on the floor (the HTML heading stays for screen readers and search).
//
// The page's markup marks what the world needs to know:
//   [data-keep]     a block of text: the floor keeps clear of it and a board
//                   stands behind it
//   [data-head]     a heading to build in 3D; the .head-spot after it keeps
//                   the place the 3D word stands in
//   [data-station]  where a section's exhibit stands

import type { Box, Layout, PageWorldHandle, PageWorldOptions } from '#lib/scene/page-world.ts';
import { navLinks } from '#lib/content/site.ts';
import { afterPaint, trackLoad } from '#lib/scene/loading.ts';
import { isPhone, MIN_PX_PER_UNIT, phoneOptions } from './phone.ts';
import { menuOrigin } from './session.ts';

export type WorldSpec = {
	/** The page's name, on the right-hand wall. */
	title: string;
	/** Against the left wall, ending at the corner, as TESSE does on the home page. */
	number?: string;
	/** On phones, the name on the right-hand wall instead of `number` and `title`. */
	phoneTitle?: string;
	/** The home page: the logo on its stand, the 2027, the clock and the day blocks. */
	hero?: boolean;
	/** Each [data-station] spot's exhibit, in page order. */
	stations: PageWorldOptions['stations'];
	/** For the clock: when the fest opens (ms since 1970). */
	countdownTo?: number;
	/** Called before each layout pass, to place notes beside the world's own things. */
	arrange?(world: PageWorldHandle): void;
};

/** How far a board reaches past its text on phones, in pixels: layout.css's phone margins are this plus the gap left of a board. */
const PHONE_PAD = 12;
/** How far above a 3D heading an exhibit's base stops, in pixels (one column). */
const HEAD_CLEAR = 10;

const $$ = (selector: string) => [...document.querySelectorAll<HTMLElement>(selector)];

/**
 * Build the page's world on `canvas` and lay it out round the page. Resolves
 * to null if the page went away meanwhile (`alive` turned false); rejects if
 * the browser cannot draw it (no WebGL).
 */
export async function buildWorld(
	canvas: HTMLCanvasElement,
	spec: WorldSpec,
	alive: () => boolean
): Promise<PageWorldHandle | null> {
	await trackLoad(document.fonts.ready);
	if (!alive()) return null;
	// three.js and the scene: the biggest share of the wait (the loading screen).
	const { createPageWorld } = await trackLoad(import('#lib/scene/page-world.ts'), 4);
	// Building it holds the page up for a moment: let the loading screen show first.
	await afterPaint();
	if (!alive()) return null;

	const heads = $$('[data-head]');
	const labels = navLinks.map((l) => l.label);
	const callouts = navLinks.map((l) => ('callout' in l ? l.callout : undefined));
	const onlyRightWall = isPhone() && !!spec.phoneTitle;
	const world = createPageWorld(canvas, {
		title: onlyRightWall ? spec.phoneTitle! : spec.title,
		number: onlyRightWall ? undefined : spec.number,
		hero: spec.hero,
		stations: spec.stations,
		countdownTo: spec.countdownTo,
		viewWidth: 140,
		minPxPerUnit: MIN_PX_PER_UNIT,
		// Its board reaches 18 px past the text (as `box` below). (An event's
		// page puts its board under the name instead, wherever that stands.)
		openingLine: () => {
			const lead = document.querySelector('.opening:not(.home, .event-page) .lead');
			if (!lead) return null;
			const r = lead.getBoundingClientRect();
			return {
				x0: r.left - 18,
				y0: r.top + scrollY - 18,
				x1: r.right + 18,
				y1: r.bottom + scrollY + 18
			};
		},
		...phoneOptions(!!spec.hero),
		reducedMotion: matchMedia('(prefers-reduced-motion: reduce)').matches,
		headings: heads.map((h) => h.dataset.head ?? ''),
		// The menu's home, the same on every page: the home page's bunker, where
		// the logo's showcase stands (on the other pages the same spot in the
		// room, out in front of the corner), so the tower rises at one size in
		// one place everywhere and picking a page carries straight on, the next
		// page opening with the same tower standing. The crank winds the page
		// down to it. (Phones: half a screen down, see page-world.)
		menu: {
			origin: menuOrigin,
			labels,
			callouts,
			nameTone: 'aqua',
			at: 'showcase'
		}
	});

	const spacers = $$('.head-spot');
	const rect = (el: Element) => el.getBoundingClientRect();
	/** How close a 3D heading may run to the right edge of the screen, in pixels. */
	const EDGE = 32;
	const get = (): Layout => {
		const y = scrollY;
		spec.arrange?.(world);
		spacers.forEach((sp, n) => {
			// A long heading starting in the right-hand column of a narrow window
			// would run off the screen: it is set smaller to fit.
			world.fitHeading(n, document.documentElement.clientWidth - EDGE - rect(sp).left);
			const size = world.headingSize(n);
			sp.style.height = `${Math.ceil(size.h)}px`;
			sp.style.width = `${Math.ceil(size.w)}px`;
		});
		const blocks = $$('[data-keep]');
		const keep: Box[] = blocks.map((el) => {
			const r = rect(el);
			return { x0: r.left - 12, y0: r.top + y - 12, x1: r.right + 12, y1: r.bottom + y + 12 };
		});
		// The foot of the page keeps clear too.
		const foot = document.querySelector('footer');
		if (foot) {
			const r = rect(foot);
			keep.push({ x0: r.left, y0: r.top + y, x1: r.right, y1: r.bottom + y + 400 });
		}
		// The text is printed on boards standing in the world: one behind each
		// block of text, round all its parts but not the spot its 3D heading
		// stands in, and one behind the footer. Phones keep a narrower rim, so
		// a board stands as far from either edge of the screen (layout.css).
		const pad = isPhone() ? PHONE_PAD : 18;
		const box = (el: Element): Box => {
			const r = rect(el);
			return { x0: r.left - pad, y0: r.top + y - pad, x1: r.right + pad, y1: r.bottom + y + pad };
		};
		// A part holding blocks of its own (the gallery's photos, each on its
		// own board) is left to them.
		const ownBoards = (c: Element) => c.matches('[data-keep]') || !!c.querySelector('[data-keep]');
		const partsOf = (el: HTMLElement) => {
			const parts = [...el.children].filter(
				(c) =>
					!c.matches('.head-spot, .sr, [data-head]') && !ownBoards(c) && c.getClientRects().length
			);
			// A block that is only a 3D heading, or whose parts all have their own
			// boards, gets no board.
			if (!parts.length && (el.querySelector('.head-spot') || [...el.children].some(ownBoards)))
				return [];
			return parts.length ? parts : [el];
		};
		const around = (bs: Box[]): Box => ({
			x0: Math.min(...bs.map((b) => b.x0)),
			y0: Math.min(...bs.map((b) => b.y0)),
			x1: Math.max(...bs.map((b) => b.x1)),
			y1: Math.max(...bs.map((b) => b.y1))
		});
		const boards = blocks.flatMap((el) => {
			const parts = partsOf(el);
			return parts.length ? [around(parts.map(box))] : [];
		});
		if (foot) boards.push(box(foot.querySelector('.panel') ?? foot));
		return {
			boards,
			spots: $$('[data-station]').map((el) => {
				const r = rect(el);
				const spot = { x: r.left + r.width / 2, y: r.top + y + r.height * 0.78, w: r.width };
				// One column (narrow windows): the section's 3D heading stands under
				// its exhibit, and the exhibit's base must stop short of it.
				const head = el.closest('section')?.querySelector('.head-spot');
				const below = head && rect(head);
				if (!below || below.top < r.bottom) return spot;
				return { ...spot, above: below.top + y - HEAD_CLEAR };
			}),
			headings: spacers.map((sp, n) => {
				const r = rect(sp);
				// The word's first letter stands at the top left; its baseline is a cap below.
				return { x: r.left, y: r.top + y + world.headingSize(n).cap };
			}),
			keep
		};
	};
	world.place(get);

	return {
		...world,
		destroy() {
			world.destroy();
		}
	};
}
