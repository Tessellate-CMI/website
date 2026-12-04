// Easing for the exhibits' loops. Every motion is worked out from the time
// alone, so a frame can be drawn at any moment and the loops never drift.

export const clamp = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
/** How far u is from a to b, as a share from 0 to 1. */
export const span = (u: number, a: number, b: number) => clamp((u - a) / (b - a));
/** Ease in and out (smoothstep). */
export const smooth = (x: number) => x * x * (3 - 2 * x);
/** Ease out with a small overshoot, the way a part driven home settles. */
export const home = (x: number) => {
	const c = 1.6;
	const y = clamp(x) - 1;
	return 1 + (c + 1) * y * y * y + c * y * y;
};
