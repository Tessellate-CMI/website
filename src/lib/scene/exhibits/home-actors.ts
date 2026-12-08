// What moves on the home and About pages' exhibits.

import * as THREE from 'three';
import type { ActorMaker } from './actor.ts';
import { numbered, sizeOf } from './model-parts.ts';
import { home, smooth, span } from './timing.ts';

const AXES = {
	x: new THREE.Vector3(1, 0, 0),
	y: new THREE.Vector3(0, 1, 0),
	z: new THREE.Vector3(0, 0, 1)
};
type Axis = keyof typeof AXES;
const q = new THREE.Quaternion();
const v = new THREE.Vector3();

/** The Integration Bee: the bars under the curve rise one after another, filling the area, stand, and drop back together. */
export const integrationBars: ActorMaker = (parts) => {
	const bars = numbered(parts, 'bar');
	if (!bars.length) return null;
	return (t) => {
		const u = t % 9;
		bars.forEach(([bar], n) => {
			const up = home(span(u, 0.4 + n * 0.32, 0.85 + n * 0.32));
			const down = smooth(span(u, 7.6, 8.3));
			bar.scale.z = Math.max(up * (1 - down), 0.03);
		});
	};
};

/** STEMS: the wheel rolls one turn and lays down a strip pi diameters long; when it gets there, the pi jumps. */
export const stemsWheel: ActorMaker = ({ byName }) => {
	const wheel = byName('wheel');
	const strip = byName('strip');
	if (!wheel || !strip) return null;
	wheel.position.z = wheel.position.z + 0.3;
	const r = sizeOf(wheel).z / 2;
	const run = sizeOf(strip).x;
	const x0 = wheel.position.x - 0.025;
	const pi = [byName('pi-body'), byName('pi-face')].filter(Boolean) as THREE.Mesh[];
	const piZ = pi.map((p) => p.position.z + 0.5);
	return (t) => {
		const u = (t + 2) % 9;
		const d = run * (smooth(span(u, 0, 2.8)) - smooth(span(u, 5.4, 7.6)));
		wheel.position.x = x0 + d;
		wheel.rotation.y = d / r + Math.PI;
		strip.scale.x = (d / run) + 0.02;
		const hop = Math.sin(Math.PI * span(u, 2.8, 3.25));
		pi.forEach((p, n) => (p.position.z = piZ[n] + hop * r * 0.6));
	};
};

/** The Cube Open: five turns scramble it, the same five undone in reverse solve it, then it rests. */
export const rubiksCube: ActorMaker = ({ all }) => {
	const cubies = all(/^cubie-(\d)-(\d)-(\d)$/).map(([mesh, m]) => ({
		mesh,
		start: new THREE.Vector3(+m[1] - 1, +m[2] - 1, +m[3] - 1),
		q0: mesh.quaternion.clone(),
		pos: new THREE.Vector3()
	}));
	if (cubies.length !== 27) return null;
	const SCRAMBLE: [Axis, number, number][] = [
		['z', 1, 1],
		['x', 1, -1],
		['y', -1, 1],
		['z', 0, -1],
		['x', 1, 1]
	];
	const moves = [...SCRAMBLE, ...SCRAMBLE.map(([a, l, d]) => [a, l, -d] as const).reverse()];
	const TURN = 0.5;
	const GAP = 0.3;
	/** When move k starts (with a pause once it is scrambled). */
	const at = (k: number) => k * (TURN + GAP) + (k >= SCRAMBLE.length ? 1.2 : 0);
	const period = at(moves.length) + 2;
	const turn = new THREE.Quaternion();
	return (t) => {
		const u = t % period;
		for (const c of cubies) {
			c.pos.copy(c.start);
			c.mesh.quaternion.copy(c.q0);
		}
		for (let k = 0; k < moves.length; k++) {
			const s = span(u, at(k), at(k) + TURN);
			if (s <= 0) break;
			const [axis, layer, dir] = moves[k];
			const angle = (dir * Math.PI) / 2;
			turn.setFromAxisAngle(AXES[axis], angle * (s < 1 ? home(s) : 1));
			for (const c of cubies) {
				if (Math.round(c.pos[axis]) !== layer) continue;
				c.mesh.quaternion.premultiply(turn);
				if (s >= 1) c.pos.applyQuaternion(turn).round();
			}
			// Only the turn in progress is partial; positions move when it ends.
			if (s < 1) break;
		}
	};
};

/** Chess: the rook tours the board along ranks and files. */
export const chessRook: ActorMaker = ({ byName }) => {
	const rook = byName('rook');
	const square = byName('square-0-0');
	if (!rook || !square) return null;
	const s = sizeOf(square).x;
	const base = rook.position.clone();
	rook.scale.set(0.7, 0.7, 0.7);
	const TOUR = [
		[0, 0],
		[0, 3],
		[2, 3],
		[2, 1],
		[3, 1],
		[3, 0],
		[0, 0]
	];
	const legs = TOUR.slice(1).map((to, n) => {
		const from = TOUR[n];
		const length = Math.abs(to[0] - from[0]) + Math.abs(to[1] - from[1]);
		return { from, to, time: 0.25 + 0.16 * length };
	});
	const PAUSE = 0.7;
	const period = legs.reduce((a, l) => a + l.time + PAUSE, 0);
	return (t) => {
		let u = t % period;
		for (const leg of legs) {
			if (u < PAUSE + leg.time) {
				const k = span(u, PAUSE, PAUSE + leg.time);
				const e = smooth(k);
				rook.position.set(
					base.x + (leg.from[0] + (leg.to[0] - leg.from[0]) * e) * s,
					base.y + (leg.from[1] + (leg.to[1] - leg.from[1]) * e) * s,
					// Lifted a little as it goes, put down at each stop.
					base.z + Math.sin(Math.PI * k) * s * 0.25
				);
				return;
			}
			u -= PAUSE + leg.time;
		}
	};
};

/** Board games: the die tumbles, edge over edge (round a square, or hopping in place). */
export const tumblingDie: ActorMaker = ({ byName }, { options }) => {
	const die = byName('die');
	if (!die) return null;
	const h = sizeOf(die).x / 2;
	const c0 = die.position.clone();
	const q0 = die.quaternion.clone();
	const pivot = new THREE.Vector3();
	const STEP = 1.3;
	const ROLL = 0.5;
	const LOOP: [number, number][] = [
		[1, 0],
		[0, 1],
		[-1, 0],
		[0, -1]
	];
	/** Tip over the bottom edge towards (dx, dy) by angle a. */
	const tip = (pos: THREE.Vector3, quat: THREE.Quaternion, dx: number, dy: number, a: number) => {
		pivot.set(pos.x + dx * h, pos.y + dy * h, pos.z - h);
		// The axis is up x direction: the top tips towards the direction.
		v.set(-dy, dx, 0);
		q.setFromAxisAngle(v, a);
		pos.sub(pivot).applyQuaternion(q).add(pivot);
		quat.premultiply(q);
	};
	const pos = new THREE.Vector3();
	const quat = new THREE.Quaternion();
	return (t) => {
		const n = Math.floor(t / STEP);
		const s = span(t - n * STEP, STEP - ROLL, STEP);
		pos.copy(c0);
		quat.copy(q0);
		if (options.dieLoop) {
			// Round a square: four tumbles bring it back to where it began,
			// turned. A cube's turns repeat within 12 loops.
			const done = n % 48;
			for (let k = 0; k < done; k++) {
				const [dx, dy] = LOOP[k % 4];
				tip(pos, quat, dx, dy, Math.PI / 2);
				if (k % 4 === 3) pos.copy(c0);
			}
			const [dx, dy] = LOOP[done % 4];
			tip(pos, quat, dx, dy, (Math.PI / 2) * home(s));
		} else {
			// In place: a hop, turning a face over at the top of it.
			const done = n % 24;
			for (let k = 0; k < done; k++)
				quat.premultiply(q.setFromAxisAngle(k % 2 ? AXES.x : AXES.y, Math.PI / 2));
			quat.premultiply(q.setFromAxisAngle(done % 2 ? AXES.x : AXES.y, (Math.PI / 2) * smooth(s)));
			pos.z += Math.sin(Math.PI * s) * h * 1.4;
		}
		die.position.copy(pos);
		die.position.z = die.position.z + 0.7;
		die.quaternion.copy(quat);
	};
};

/** The DJ night: the speakers' cones kick on the beat, the small ones off it. */
export const speakerCones: ActorMaker = ({ all }) => {
	const cones = all(/^cone-(\d+)$/);
	if (!cones.length) return null;
	return (t) => {
		const beat = t * 2;
		for (const [cone, m] of cones) {
			const small = +m[1] % 2 === 1;
			const phase = (beat + (small ? 0.5 : 0)) % 1;
			const e = Math.exp(-phase / 0.12);
			cone.scale.set(1 + e * 0.06, 1 + e * (small ? 0.5 : 0.35), 1 + e * 0.06);
		}
	};
};

/** Short films: the reel turns. */
export const filmReel: ActorMaker = ({ byName }) => {
	const reel = byName('reel');
	return reel ? (t) => (reel.rotation.y = -t * 1.3) : null;
};

/**
 * Sport: a shot into the goal, which shakes the net; the ball rolls back
 * out. Without a goal, the ball bounces where it is.
 */
export const football: ActorMaker = ({ byName }) => {
	const ball = byName('ball');
	if (!ball) return null;
	const r = sizeOf(ball).x / 2;
	const start = ball.position.clone();
	const goal = byName('goal');
	if (!goal)
		return (t) => {
			const u = (t * 1.6) % 1;
			const air = 4 * u * (1 - u);
			ball.position.z = start.z + air * r * 2.2;
			const squash = u < 0.08 || u > 0.92 ? 0.85 : 1;
			ball.scale.set(1 / Math.sqrt(squash), 1 / Math.sqrt(squash), squash);
		};
	const back = byName('goal-back');
	const g = new THREE.Box3().setFromObject(goal);
	const bb = back ? new THREE.Box3().setFromObject(back) : g;
	const end = new THREE.Vector3((g.min.x + g.max.x) / 2 + 1, (g.max.y + bb.max.y) / 2, start.z);
	const backY = back?.position.y ?? 0;
	const q0 = ball.quaternion.clone();
	const travel = new THREE.Vector3().subVectors(end, start);
	const far = travel.length();
	const spin = new THREE.Vector3(-travel.y, travel.x, 0).normalize();
	return (t) => {
		const u = t % 6;
		const out = span(u, 0.6, 1.5);
		const backAgain = smooth(span(u, 3.4, 5.2));
		const k = out * (1 - backAgain);
		ball.position.lerpVectors(start, end, k);
		ball.position.z = start.z + Math.sin(Math.PI * out) * (1 - backAgain) * 4.5;
		// A small bounce where it lands.
		const land = span(u, 1.5, 1.95);
		ball.position.z += Math.sin(Math.PI * land) * 1.2 * (1 - backAgain);
		ball.quaternion.copy(q0).premultiply(q.setFromAxisAngle(spin, (k * far) / r));
		if (back) {
			const shake = span(u, 1.45, 2.4);
			back.position.y = backY + Math.sin(shake * Math.PI * 3) * (1 - shake) * 0.9;
		}
	};
};

/** Think: the bulb has an idea every few seconds. */
export const ideaBulb: ActorMaker = ({ byName }) => {
	const bulb = byName('bulb');
	if (!bulb) return null;
	const z0 = bulb.position.z;
	return (t) => {
		const u = t % 3.5;
		const s = span(u, 2.6, 3.2);
		bulb.position.z = z0 + Math.sin(Math.PI * s) * 1.2;
		bulb.scale.setScalar(1 + Math.sin(Math.PI * s) * 0.12);
	};
};
