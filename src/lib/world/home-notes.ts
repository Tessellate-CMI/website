// The home page's intro note, placed by the clock in the world: beside it,
// or under it when there is no room beside it (on most screens, as the
// clock's machines run back to the logo's stand), and dropped a little lower.

import type { Box, PageWorldHandle } from '#lib/scene/page-world.ts';

/** The gap between the note and the clock, in pixels. */
const GAP = 28;
/** The least gap between the note's text and the ribbon (its board reaches 18 px past the text). */
const RIBBON_GAP = 40;
/** How much lower the note stands than it would, in day-block heights (they scale with the world). */
const DROP = 0.6;

/**
 * Place `.clock-note` inside `opening` by the clock, and make `opening` tall
 * enough to hold it. Run before each layout pass (WorldSpec.arrange).
 */
export function placeHomeNotes(world: PageWorldHandle, opening: HTMLElement) {
	const anchors = world.anchors();
	if (!anchors) return;
	const root = getComputedStyle(document.documentElement);
	const gutter = parseFloat(root.fontSize) * 1.25;
	// The note keeps clear of the menu trigger on the left edge.
	const left = Math.max(gutter, (parseFloat(root.getPropertyValue('--actor-w')) || 0) + 16);
	const right = innerWidth - gutter;

	const clockNote = opening.querySelector<HTMLElement>('.clock-note')!;
	const drop = DROP * (anchors.blocks.y1 - anchors.blocks.y0);
	let end = placeBeside(clockNote, anchors.clock, left, right, drop);
	// Clear of the registrations ribbon, which runs across under the clock.
	const x = clockNote.offsetLeft;
	const by = world.ribbon(x - RIBBON_GAP, x + clockNote.offsetWidth + RIBBON_GAP);
	if (by && end + RIBBON_GAP > by.top && clockNote.offsetTop - RIBBON_GAP < by.foot) {
		clockNote.style.top = `${by.foot + RIBBON_GAP}px`;
		end = by.foot + RIBBON_GAP + clockNote.offsetHeight;
	}
	const foot = world.ribbon(0, innerWidth)?.foot ?? 0;
	opening.style.height = `${Math.max(end, anchors.clock.y1, foot) + 80}px`;
}

/**
 * Put a note to the right of `box`, else to its left, else under it, keeping
 * between `left` and `right`, and `drop` pixels lower. Returns where the note
 * ends, down the page.
 */
function placeBeside(note: HTMLElement, box: Box, left: number, right: number, drop: number) {
	const w = note.offsetWidth;
	const h = note.offsetHeight;
	const middle = (box.y0 + box.y1) / 2;
	if (box.x1 + GAP + w < right) {
		note.style.left = `${box.x1 + GAP}px`;
		note.style.top = `${middle - h / 2 + drop}px`;
	} else if (box.x0 - GAP - w > left) {
		note.style.left = `${box.x0 - GAP - w}px`;
		note.style.top = `${middle - h / 2 + drop}px`;
	} else {
		note.style.left = `${left}px`;
		note.style.top = `${box.y1 + 20 + drop}px`;
	}
	note.dataset.placed = '';
	return note.offsetTop + h;
}
