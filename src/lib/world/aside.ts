// Phones: the lift's call panel stands in the screen's bottom-right corner,
// over the page, and the page's text scrolls under it. While it would cover
// some of that text it steps aside, slid off the right edge but for a strip
// narrower than the page's margin there (so it still shows where it is, and
// still opens the menu), and it comes back out over the open world between
// the boards. The stylesheet does the sliding, on the root's `panel-aside`
// class; `trigger-out` (the menu in use, keyboard focus) overrides it.

/** What the panel must not cover: the page's blocks of text, as world/setup.ts boards them. */
const TEXT = '[data-keep], footer.foot .panel';
/** Parts of a block that are not text: its 3D heading's spot, and what only screen readers get. */
const NOT_TEXT = '.head-spot, .sr, [data-head]';

export function createAside(options: {
	/** Whether the panel is in use now (the phone layout). */
	active(): boolean;
	/** The panel's box on screen, as it stands out. */
	box(): DOMRect;
}) {
	const root = document.documentElement;
	let queued = 0;

	/** The rectangles of text now near the screen, each block's text parts on their own. */
	const textRects = () =>
		[...document.querySelectorAll<HTMLElement>(TEXT)].flatMap((el) => {
			const parts = [...el.children].filter(
				(c) => !c.matches(NOT_TEXT) && c.getClientRects().length
			);
			return (parts.length ? parts : [el]).map((p) => p.getBoundingClientRect());
		});

	const sync = () => {
		queued = 0;
		if (!options.active()) {
			root.classList.remove('panel-aside');
			return;
		}
		// Its box as it stands out (the transform moves only what is drawn).
		const b = options.box();
		const covers = textRects().some(
			(r) => r.right > b.left && r.left < b.right && r.bottom > b.top && r.top < b.bottom
		);
		root.classList.toggle('panel-aside', covers);
	};
	const queue = () => {
		if (!queued) queued = requestAnimationFrame(sync);
	};

	addEventListener('scroll', queue, { passive: true });
	addEventListener('resize', queue);
	// The page's text moves without a scroll when it reflows or the page changes.
	const reflow = new ResizeObserver(queue);
	reflow.observe(document.body);
	queue();

	return {
		sync: queue,
		destroy() {
			cancelAnimationFrame(queued);
			removeEventListener('scroll', queue);
			removeEventListener('resize', queue);
			reflow.disconnect();
			root.classList.remove('panel-aside');
		}
	};
}
