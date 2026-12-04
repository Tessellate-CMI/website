// Small pieces of maths for things that move: easing curves and a spring.

import * as THREE from 'three';
import { clamp01 } from '../iso.ts';

/** An angle's difference brought into -pi to pi, the shorter way round. */
export function turnBy(angle: number): number {
	return Math.atan2(Math.sin(angle), Math.cos(angle));
}

/** How far t is from a to b, as a share from 0 to 1. */
export function progress(t: number, a: number, b: number): number {
	return clamp01((t - a) / (b - a));
}

/** From rest to rest with no jolt at either end (smootherstep). */
export function smootherstep(x: number): number {
	const c = clamp01(x);
	return c * c * c * (c * (c * 6 - 15) + 10);
}

/**
 * Move s.x towards target like a weight on a critically damped spring (s.v
 * is its speed): it sets off gently, never overshoots, and behaves the same
 * at any frame rate. `ease` is roughly the time to settle; `speed` caps how
 * fast it goes. (Game Programming Gems 4, 1.10.)
 */
export function follow(
	s: { x: number; v: number },
	target: number,
	ease: number,
	speed: number,
	dt: number
) {
	const omega = 2 / ease;
	const x = omega * dt;
	const decay = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x);
	const reach = speed * ease;
	const change = THREE.MathUtils.clamp(s.x - target, -reach, reach);
	const to = s.x - change;
	const temp = (s.v + omega * change) * dt;
	s.v = (s.v - omega * temp) * decay;
	// (No clamp at the target, as Unity's SmoothDamp has: with a moving target
	// it stops the weight dead whenever the two cross, which shows as a jolt.)
	s.x = to + (change + temp) * decay;
}
