// Wide screens: out of use the gear machine keeps out of the way, slid part
// way off the left edge, as far as still leaves its MENU sign in view. It
// comes out when the pointer nears it, when it has keyboard focus, and while
// the menu runs; coming out never opens the menu. (Phones' lift panel stands
// in its corner, and steps aside only from the page's text: aside.ts.) The
// stylesheet does the sliding, on the root's `trigger-out` class.

/** How near the machine (px) the pointer brings it out, and how long it stays out after. */
const REACH = 48;
const LINGER = 450;

export function createTuck(options: {
	button: HTMLButtonElement;
	/** Whether the menu is in use (opening, open, closing...). */
	inUse(): boolean;
	/** The machine's box on screen, untucked: its width and height, and its top. */
	box(): { w: number; h: number; top: number };
}) {
	const { button } = options;
	const root = document.documentElement;
	let near = false;
	let tuckTimer = 0;

	/** Slide the machine in or out, as things now stand. */
	const sync = () => {
		const out = near || options.inUse() || button.matches(':focus-visible');
		root.classList.toggle('trigger-out', out);
	};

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
			removeEventListener('pointermove', onPointerMove);
			root.removeEventListener('pointerleave', onPointerLeave);
			button.removeEventListener('focus', sync);
			button.removeEventListener('blur', sync);
		}
	};
}
