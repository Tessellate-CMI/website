// The open menu's links. The page names are built on the tower itself; the
// links lie over them, unseen, for pointing, clicking and the keyboard. Each
// is cut to its plate's slanted outline, so pointing at one name never lights
// the next.

import type { MenuLabel } from '#lib/scene/page-world.ts';

export type MenuLinks = ReturnType<typeof createMenuLinks>;

export function createMenuLinks(options: {
	pages: { href: string; label: string }[];
	/** Which page is open (its index, or -1). */
	here(): number;
	/** A name was pointed at or focused (or -1: none). */
	onHot(i: number): void;
	/** A name was picked. */
	onPick(i: number): void;
}) {
	const { pages } = options;
	let menu: HTMLElement | null = null;
	let hot = -1;

	const links = () => (menu ? [...menu.querySelectorAll<HTMLAnchorElement>('a')] : []);
	/** The link (its page's index) an event happened on. */
	const indexOf = (e: Event) => {
		const a = (e.target as Element).closest<HTMLElement>('a[data-i]');
		return a ? +a.dataset.i! : -1;
	};

	/** Light page i's link (and name), or -1 for none. */
	const setHot = (i: number) => {
		if (i === hot) return;
		hot = i;
		options.onHot(i);
		for (const a of links()) a.classList.toggle('hot', +a.dataset.i! === hot);
	};

	/** Lay a link over each name, where `labels` says it is on screen, and take focus. */
	const show = (labels: MenuLabel[]) => {
		menu = document.createElement('div');
		menu.className = 'site-menu';
		menu.setAttribute('role', 'dialog');
		menu.setAttribute('aria-modal', 'true');
		menu.setAttribute('aria-label', 'Pages');
		labels.forEach((r, n) => {
			const a = document.createElement('a');
			a.className = 'hit';
			a.href = pages[n].href;
			a.dataset.i = String(n);
			a.textContent = pages[n].label;
			if (n === options.here()) a.setAttribute('aria-current', 'page');
			const outline = r.quad
				.map(([x, y]) => `${(x - r.x0).toFixed(1)}px ${(y - r.y0).toFixed(1)}px`)
				.join(',');
			Object.assign(a.style, {
				left: `${r.x0}px`,
				top: `${r.y0}px`,
				width: `${r.x1 - r.x0}px`,
				height: `${r.y1 - r.y0}px`,
				clipPath: `polygon(${outline})`
			});
			menu!.append(a);
		});
		document.body.append(menu);
		menu.addEventListener('pointerover', (e) => setHot(indexOf(e)));
		menu.addEventListener('pointerleave', () => setHot(-1));
		for (const a of links()) a.addEventListener('focus', () => setHot(+a.dataset.i!));
		menu.addEventListener('click', (e) => {
			const i = indexOf(e);
			if (i < 0) return;
			e.preventDefault();
			options.onPick(i);
		});
		// The dialog takes focus; arrows or Tab move onto the pages.
		menu.tabIndex = -1;
		menu.focus({ preventScroll: true });
	};

	const hide = () => {
		menu?.remove();
		menu = null;
		hot = -1;
	};

	/**
	 * The keyboard, while the menu is open: Esc closes it, the arrows move
	 * through the pages, and Tab keeps focus in the menu (its links, then
	 * `button`, which closes it).
	 */
	const onKey = (e: KeyboardEvent, button: HTMLElement, close: () => void) => {
		if (!menu) return;
		const all = links();
		if (e.key === 'Escape') {
			close();
			button.focus();
		} else if (e.key === 'ArrowDown' || e.key === 'ArrowRight')
			all[(Math.max(hot, -1) + 1) % all.length].focus();
		else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft')
			all[(hot - 1 + all.length) % all.length].focus();
		else if (e.key === 'Tab') {
			const ring: HTMLElement[] = [...all, button];
			const n = ring.indexOf(document.activeElement as HTMLElement);
			(ring[(n + (e.shiftKey ? -1 : 1) + ring.length) % ring.length] ?? all[0]).focus();
		} else return;
		e.preventDefault();
	};

	return { show, hide, setHot, onKey };
}
