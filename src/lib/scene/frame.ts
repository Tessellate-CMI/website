// The world's canvas scrolls with the page (layout.css, #world-frame): the
// browser moves it in step with the text, and each drawing puts it back where
// the camera saw it. It reaches `over` pixels past the top and bottom of the
// screen so a quick scroll does not run past its edge before the next drawing.

/** The screen the world is laid out for (`width` by `height`) and the canvas's reach beyond it. */
export function worldView(canvas: HTMLElement) {
	const over = Math.max(0, -parseFloat(getComputedStyle(canvas).top) || 0);
	return {
		width: Math.max(1, canvas.clientWidth),
		height: Math.max(1, canvas.clientHeight - 2 * over),
		over
	};
}
