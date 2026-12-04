// The home page's two notes, placed by the things in the world they are
// about: the intro beside the clock, the days note beside the day blocks (or
// each under its thing when there is no room beside it).

import type { Box, PageWorldHandle } from '#lib/scene/page-world.ts';

/** The gap between a note and its thing, in pixels. */
const GAP = 28;

/**
 * Place `.clock-note` and `.blocks-note` inside `opening` by the clock and
 * the day blocks, and make `opening` tall enough to hold them. Run before
 * each layout pass (WorldSpec.arrange).
 */
export function placeHomeNotes(world: PageWorldHandle, opening: HTMLElement) {
	const anchors = world.anchors();
	if (!anchors) return;
	const root = getComputedStyle(document.documentElement);
	const gutter = parseFloat(root.fontSize) * 1.25;
	// Notes keep clear of the menu trigger on the left edge.
	const left = Math.max(gutter, (parseFloat(root.getPropertyValue('--actor-w')) || 0) + 16);
	const right = innerWidth - gutter;

	const clockNote = opening.querySelector<HTMLElement>('.clock-note')!;
	const blocksNote = opening.querySelector<HTMLElement>('.blocks-note')!;
	let end = placeBeside(clockNote, anchors.clock, left, right);
	if (within(anchors.blocks, anchors.clock)) {
		// The day blocks stand on the clock's plinth: their note goes under the clock's.
		blocksNote.style.left = clockNote.style.left;
		blocksNote.style.top = `${end + 32}px`;
		blocksNote.dataset.placed = '';
		end = blocksNote.offsetTop + blocksNote.offsetHeight;
	} else end = placeBeside(blocksNote, anchors.blocks, left, right);
	opening.style.height = `${Math.max(end, anchors.blocks.y1) + 80}px`;
}

/**
 * Put a note to the right of `box`, else to its left, else under it, keeping
 * between `left` and `right`. Returns where the note ends, down the page.
 */
function placeBeside(note: HTMLElement, box: Box, left: number, right: number) {
	const w = note.offsetWidth;
	const h = note.offsetHeight;
	const middle = (box.y0 + box.y1) / 2;
	if (box.x1 + GAP + w < right) {
		note.style.left = `${box.x1 + GAP}px`;
		note.style.top = `${middle - h / 2}px`;
	} else if (box.x0 - GAP - w > left) {
		note.style.left = `${box.x0 - GAP - w}px`;
		note.style.top = `${middle - h / 2}px`;
	} else {
		note.style.left = `${left}px`;
		note.style.top = `${box.y1 + 20}px`;
	}
	note.dataset.placed = '';
	return note.offsetTop + h;
}

/** Whether box a lies wholly within box b. */
const within = (a: Box, b: Box) => a.x0 >= b.x0 && a.x1 <= b.x1 && a.y0 >= b.y0 && a.y1 <= b.y1;
