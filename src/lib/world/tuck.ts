// Out of use the trigger keeps out of the way: half of it is slid off the
// left edge (on phones all but a sliver), and it comes out when the pointer
// nears the edge, when it has keyboard focus, and while the menu runs.
// Coming out never opens the menu. The stylesheet does the sliding, on the
// root's `trigger-out` class.

import { isPhone } from './phone.ts';

/** How near the trigger (px) the pointer brings it out, and how long it stays out after. */
const REACH = 48;
const LINGER = 450;
/** Phones' first visit: when the trigger slides out to show where the menu is, and for how long. */
const PEEK = { after: 2400, for: 1600 };
/** Set once a phone has seen the peek. */
const PEEKED = 'tessellate-trigger-peeked';

export function createTuck(options: {
	button: HTMLButtonElement;
	/** Whether the menu is in use (opening, open, closing...). */
	inUse(): boolean;
	/** The trigger's box on screen: its width and height, and its top. */
	box(): { w: number; h: number; top: number };
}) {
	const { button } = options;
	const root = document.documentElement;
	let near = false;
	let peeking = false;
	let tuckTimer = 0;
	let peekTimer = 0;

	/** Slide the trigger in or out, as things now stand. */
	const sync = () => {
		// Phones: it stays a sliver while the menu runs, so the tower's names
		// have the width; its crank still turns in the sliver.
		const out =
			near || peeking || (options.inUse() && !isPhone()) || button.matches(':focus-visible');
		root.classList.toggle('trigger-out', out);
	};

	// Phones have no pointer to bring the trigger out, so on a first visit,
	// once the page has settled, it slides fully out for a moment and tucks
	// again: that is where the menu is. (Once per device.)
	if (isPhone() && !hasPeeked())
		peekTimer = window.setTimeout(() => {
			if (options.inUse()) return;
			peeking = true;
			sync();
			peekTimer = window.setTimeout(() => {
				peeking = false;
				sync();
				try {
					localStorage.setItem(PEEKED, '1');
				} catch {
					// Storage blocked: it peeks on every visit, which is harmless.
				}
			}, PEEK.for);
		}, PEEK.after);

	const onPointerMove = (e: PointerEvent) => {
		if (e.pointerType === 'touch') return;
		const { w, h, top } = options.box();
		const want = e.clientX < w + REACH && e.clientY > top - REACH && e.clientY < top + h + REACH;
		clearTimeout(tuckTimer);
		if (want) {
			near = true;
			sync();
		} else if (near)
			tuckTimer = window.setTimeout(() => {
				near = false;
				sync();
			}, LINGER);
	};
	const onPointerLeave = () => {
		clearTimeout(tuckTimer);
		near = false;
		sync();
	};
	addEventListener('pointermove', onPointerMove);
	root.addEventListener('pointerleave', onPointerLeave);
	button.addEventListener('focus', sync);
	button.addEventListener('blur', sync);

	return {
		sync,
		destroy() {
			clearTimeout(tuckTimer);
			clearTimeout(peekTimer);
			removeEventListener('pointermove', onPointerMove);
			root.removeEventListener('pointerleave', onPointerLeave);
			button.removeEventListener('focus', sync);
			button.removeEventListener('blur', sync);
		}
	};
}

function hasPeeked() {
	try {
		return localStorage.getItem(PEEKED) === '1';
	} catch {
		// Storage blocked: it peeks on every visit, which is harmless.
		return false;
	}
}
