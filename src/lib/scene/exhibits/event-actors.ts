// What moves on the Events page's exhibits, one for each category.

import * as THREE from 'three';
import type { ActorMaker } from './actor.ts';
import { numbered } from './model-parts.ts';
import { smooth, span } from './timing.ts';

/** The Fermithon: a bean hops off the heap to be counted. */
export const fermithonBean: ActorMaker = ({ byName }) => {
	const bean = byName('bean');
	if (!bean) return null;
	const z0 = bean.position.z;
	return (t) => {
		const s = span(t % 2.4, 0.2, 1.0);
		bean.position.z = z0 + Math.sin(Math.PI * s) * 3.5;
		bean.rotation.x = s * Math.PI * 2;
	};
};

/** The Quiz: the buzzer is slammed, and its collar flashes. */
export const quizBuzzer: ActorMaker = ({ byName }) => {
	const cap = byName('buzzer-cap');
	if (!cap) return null;
	const collar = byName('buzzer-ring');
	return (t) => {
		const u = t % 3.2;
		const press = span(u, 2.2, 2.3) * (1 - smooth(span(u, 2.36, 2.7)));
		cap.scale.set(1 + press * 0.08, 1 + press * 0.08, 1 - press * 0.42);
		const flash = u > 2.3 ? Math.exp(-(u - 2.3) / 0.25) : 0;
		collar?.scale.set(1 + flash * 0.14, 1 + flash * 0.14, 1);
	};
};

/** Antithesis: the pie chart on the slide turns. */
export const pieChart: ActorMaker = ({ byName }) => {
	const pie = byName('pie');
	return pie ? (t) => (pie.rotation.y = t * 0.7) : null;
};

/** The Art Jam: the paper crane bobs and flaps. */
export const paperCrane: ActorMaker = ({ byName }) => {
	const crane = byName('crane');
	if (!crane) return null;
	const z0 = crane.position.z;
	const wings = [byName('crane-wing-0'), byName('crane-wing-1')];
	return (t) => {
		crane.position.z = z0 + 0.8 + Math.sin(t * 1.6) * 0.8;
		const a = Math.sin(t * 3) * 0.5;
		// Rotating about +x raises the +y wing: the -y one turns the other way.
		if (wings[0]) wings[0].rotation.x = -a;
		if (wings[1]) wings[1].rotation.x = a;
	};
};

/** Board games: the meeple hops along its tiles and back. */
export const hoppingMeeple: ActorMaker = ({ byName }) => {
	const meeple = byName('meeple');
	const tile0 = byName('tile-0');
	const tile1 = byName('tile-1');
	if (!meeple || !tile0 || !tile1) return null;
	const step = tile1.position.x - tile0.position.x;
	const x0 = meeple.position.x;
	const z0 = meeple.position.z;
	const ROUTE = [0, 1, 2, 1, 0];
	const HOP = 0.45;
	const PAUSE = 0.6;
	const period = (ROUTE.length - 1) * (HOP + PAUSE);
	return (t) => {
		const u = t % period;
		const n = Math.min(ROUTE.length - 2, Math.floor(u / (HOP + PAUSE)));
		const s = span(u - n * (HOP + PAUSE), PAUSE, PAUSE + HOP);
		const at = ROUTE[n] + (ROUTE[n + 1] - ROUTE[n]) * smooth(s);
		meeple.position.x = x0 + at * step;
		meeple.position.z = z0 + Math.sin(Math.PI * s) * 4;
		// A little squash as it lands.
		const land = span(u - n * (HOP + PAUSE), PAUSE + HOP, PAUSE + HOP + 0.18);
		meeple.scale.z = 1 - Math.sin(Math.PI * land) * 0.12;
	};
};

/** Poker: the chips are dealt onto the stack one by one, stand, and are swept up again, top first. */
export const pokerChips: ActorMaker = (parts) => {
	const chips = numbered(parts, 'chip');
	if (!chips.length) return null;
	const zs = chips.map(([c]) => c.position.z);
	const last = chips.length - 1;
	return (t) => {
		const u = t % 8;
		chips.forEach(([chip], n) => {
			const fall = span(u, 0.4 + n * 0.28, 0.75 + n * 0.28);
			const up = span(u, 6 + (last - n) * 0.12, 6.45 + (last - n) * 0.12);
			chip.visible = fall > 0 && up < 1;
			chip.position.z = zs[n] + 9 * (1 - fall * fall) + 14 * up * up;
		});
	};
};

/** GeoGuessr: the globe turns. */
export const turningGlobe: ActorMaker = ({ byName }) => {
	const globe = byName('globe');
	return globe ? (t) => (globe.rotation.z = t * 0.45) : null;
};

/** GeoGuessr: now and then the pin is pulled up and stuck back in. */
export const globePin: ActorMaker = ({ byName }) => {
	const pin = byName('pin');
	if (!pin) return null;
	const z0 = pin.position.z;
	return (t) => {
		const u = t % 4.5;
		const lift = smooth(span(u, 3.0, 3.35)) * (1 - span(u, 3.5, 3.75) ** 2);
		const bounce = Math.sin(Math.PI * span(u, 3.75, 3.95)) * 0.5;
		pin.position.z = z0 + lift * 3.5 + bounce;
		pin.rotation.z = smooth(span(u, 3.0, 3.75)) * Math.PI * 2;
	};
};

/** Video games: the buttons are pressed in turn; then a rumble. */
export const gameController: ActorMaker = (parts) => {
	const buttons = numbered(parts, 'button');
	if (!buttons.length) return null;
	const pad = parts.byName('controller');
	const zs = buttons.map(([b]) => b.position.z);
	return (t) => {
		const u = t % 3.4;
		buttons.forEach(([b], n) => {
			const s = span(u, 0.3 + n * 0.42, 0.5 + n * 0.42);
			b.position.z = zs[n] - Math.sin(Math.PI * s) * 0.35;
		});
		if (pad) {
			const r = span(u, 2.3, 2.9);
			pad.rotation.z = r > 0 && r < 1 ? Math.sin(t * 70) * 0.025 * (1 - r) : 0;
		}
	};
};

/** CMI vs IMSc: the rope is pulled to and fro over the line. */
export const tugOfWar: ActorMaker = ({ byName }) => {
	const rope = byName('rope');
	if (!rope) return null;
	const x0 = rope.position.x;
	return (t) => {
		rope.position.x = x0 + Math.sin(t * 0.9) * 1.4 + Math.sin(t * 4.1) * 0.25;
	};
};

/** Volleyball: the ball is played over the net and back. */
export const volleyball: ActorMaker = ({ byName }) => {
	const ball = byName('vball');
	const net = byName('net');
	if (!ball || !net) return null;
	const start = ball.position.clone();
	const netX = new THREE.Box3().setFromObject(net).getCenter(new THREE.Vector3()).x;
	const across = 2 * (netX - start.x);
	return (t) => {
		const f = (t % 2) / 2;
		const back = Math.floor(t / 2) % 2 === 1;
		const k = back ? 1 - f : f;
		ball.position.x = start.x + across * k;
		ball.position.z = start.z + 4 * f * (1 - f) * 15;
		ball.rotation.y = (t * 6) % (Math.PI * 2);
	};
};

/**
 * Badminton: the shuttle is hit up off the racket, turns over at the top
 * (cork first, as it flies), and drops back on.
 */
export const shuttlecock: ActorMaker = ({ byName }) => {
	const shuttle = byName('shuttle');
	if (!shuttle) return null;
	const z0 = shuttle.position.z;
	return (t) => {
		const u = t % 3;
		const f = span(u, 0, 1.8);
		shuttle.position.z = z0 + 4 * f * (1 - f) * 11;
		shuttle.rotation.x = Math.PI * smooth(span(f, 0, 0.08)) * (1 - smooth(span(f, 0.42, 0.6)));
	};
};

/** The DJ night: the record spins. */
export const spinningRecord: ActorMaker = ({ byName }) => {
	const platter = byName('platter');
	return platter ? (t) => (platter.rotation.z = -t * 3.5) : null;
};
