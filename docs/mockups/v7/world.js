/*
 * Direction 6: the page is a piece of the home scene's world.
 *
 *   ?setup=a  corridor: the world sits behind the whole page and scrolls with
 *             it, one to one, like the hero. Text sits on clear floor, each
 *             section's thing stands on the floor beside it.
 *   ?setup=b  the same, with each section's heading built in the title's
 *             lettering and standing on the floor.
 *   ?setup=c  window: the world stays in a frame beside the text; the camera
 *             glides to each section's thing as you reach it.
 */
// Served by `pnpm mockups` (Vite), the scene code is on the same origin;
// served by any other static server, it comes from the site's dev server.
import { menuOrigin, MENU_ROWS, MENU_LABELS, MENU_NAME_STYLE, MENU_NAME_TONE } from './lab.js';
import { worldOptions } from './phone.js';
const DEV = import.meta.env ? '' : 'http://localhost:5183';
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const $$ = (s, r = document) => [...r.querySelectorAll(s)];

export async function setup({ title, number, hero, stations, countdownTo, arrange }) {
	const which = new URLSearchParams(location.search).get('setup') || 'b';
	document.body.classList.add(`setup-${which}`);
	const canvas = document.getElementById('world');
	const sections = $$('main .s');
	const heads = which === 'b' ? $$('[data-head]') : [];
	if (which === 'b') {
		// The words stand in the world; the HTML heading stays for screen readers.
		for (const h of heads) {
			h.classList.add('sr');
			const spacer = document.createElement('div');
			spacer.className = 'head-spot';
			spacer.setAttribute('aria-hidden', 'true');
			h.after(spacer);
		}
	}
	if (which === 'c') {
		const frame = document.createElement('div');
		frame.className = 'window';
		canvas.replaceWith(frame);
		frame.append(canvas);
		document.getElementById('page').prepend(frame);
	}
	await document.fonts.ready;
	// The neon names' tube face, if it is coming (see lab.js); not for long.
	await Promise.race([
		document.fonts.load("600 40px 'Comfortaa'").catch(() => {}),
		new Promise((r) => setTimeout(r, 1500))
	]);
	const { createPageWorld } = await import(/* @vite-ignore */ `${DEV}/src/lib/scene/page-world.ts`);
	const world = createPageWorld(canvas, {
		title,
		number,
		hero,
		stations,
		countdownTo,
		mode: which === 'c' ? 'window' : 'corridor',
		viewWidth: which === 'c' ? 110 : 140,
		// Phones: the closer camera and the portrait home (phone.js).
		...worldOptions(hero),
		reducedMotion: reduced,
		headings: heads.map((h) => h.dataset.head),
		// The menu's home: on the home page the logo's bunker, elsewhere half a
		// screen down, so the tower stands level with the trigger (halfway down
		// the screen) on open floor, clear of the room's walls; the crank winds
		// the page down to it. (?menuAt= puts it so many screen heights down.)
		menu: {
			origin: menuOrigin,
			rows: MENU_ROWS,
			labels: MENU_LABELS,
			nameStyle: MENU_NAME_STYLE,
			nameTone: MENU_NAME_TONE,
			at: new URLSearchParams(location.search).has('menuAt')
				? Number(new URLSearchParams(location.search).get('menuAt'))
				: hero
					? 'showcase'
					: 0.5
		}
	});

	if (which === 'c') {
		const io = new IntersectionObserver(
			(entries) => {
				for (const e of entries) if (e.isIntersecting) world.focus(sections.indexOf(e.target));
			},
			{ rootMargin: '-45% 0px -45% 0px' }
		);
		sections.forEach((s) => io.observe(s));
		const top = new IntersectionObserver(
			(entries) => entries[0].isIntersecting && world.focus(-1),
			{ rootMargin: '-45% 0px -45% 0px' }
		);
		top.observe(document.querySelector('.opening'));
		return world;
	}

	const spacers = $$('.head-spot');
	const get = () => {
		const y = scrollY;
		arrange?.(world);
		spacers.forEach((sp, n) => {
			const size = world.headingSize(n);
			sp.style.height = `${Math.ceil(size.h)}px`;
			sp.style.width = `${Math.ceil(size.w)}px`;
		});
		const rect = (el) => el.getBoundingClientRect();
		const keep = $$('[data-keep]').map((el) => {
			const r = rect(el);
			return { x0: r.left - 12, y0: r.top + y - 12, x1: r.right + 12, y1: r.bottom + y + 12 };
		});
		// The foot of the page keeps clear too.
		const foot = document.querySelector('footer');
		if (foot) {
			const r = rect(foot);
			keep.push({ x0: r.left, y0: r.top + y, x1: r.right, y1: r.bottom + y + 400 });
		}
		// The text is printed on boards standing in the world (Layout.boards in
		// page-world): one behind each block of text, round all its parts but
		// not the spot its 3D heading stands in, and one behind the footer.
		const pad = 18;
		const box = (el) => {
			const r = rect(el);
			return { x0: r.left - pad, y0: r.top + y - pad, x1: r.right + pad, y1: r.bottom + y + pad };
		};
		const partsOf = (el) => {
			const parts = [...el.children].filter(
				(c) => !c.matches('.head-spot, .sr') && c.getClientRects().length
			);
			return parts.length ? parts : [el];
		};
		const around = (bs) => ({
			x0: Math.min(...bs.map((b) => b.x0)),
			y0: Math.min(...bs.map((b) => b.y0)),
			x1: Math.max(...bs.map((b) => b.x1)),
			y1: Math.max(...bs.map((b) => b.y1))
		});
		const boards = $$('[data-keep]').map((el) => around(partsOf(el).map(box)));
		if (foot) boards.push(box(foot.querySelector('.panel') ?? foot));
		return {
			boards,
			spots: $$('[data-station]').map((el) => {
				const r = rect(el);
				return { x: r.left + r.width / 2, y: r.top + y + r.height * 0.78 };
			}),
			headings: spacers.map((sp) => {
				const r = rect(sp);
				const size = world.headingSize(spacers.indexOf(sp));
				// The word's first letter stands at the top left; its baseline is a cap below.
				return { x: r.left, y: r.top + y + size.cap };
			}),
			keep
		};
	};
	world.place(get);
	let queued = 0;
	new ResizeObserver(() => {
		cancelAnimationFrame(queued);
		queued = requestAnimationFrame(() => world.place(get));
	}).observe(document.getElementById('page'));
	// The lab drives the world's menu block (see lab.js).
	return world;
}
