// Home: "REGISTRATIONS ARE NOW OPEN" on a ribbon two cubes tall, laid along
// the faces of the terrain's stacks under the clock. It runs the whole width
// of the screen and beyond, folding round the stacks' corners, and the words
// flow along it.
//
// The ribbon always runs to the right on screen: each step is one cube wide
// and goes along -j (over a +x face) or along +i (over a -y face). The route
// is the cheapest one through the relief: it follows the clock's plinth, then
// folds wherever the stacks already stand (never for a single cube), keeping
// below everything that is fixed. The terrain then gives way to it (see Ledge in terrain.ts): the cells
// behind it are built up to at least its height, so it never hangs in the air,
// and the ones in front stay too low to be drawn over it.
//
// A point of the route is a grid corner (i, j), counted here by its column
// s = i - j (across the screen) and its depth p = i + j (down the screen).

import * as THREE from 'three';
import { home as settle, span } from '../exhibits/timing.ts';
import { textShapes } from '../geometry.ts';
import { CELL, COS_E, SIN_E, palette } from '../iso.ts';
import { CLOCK_PLINTH } from './constants.ts';
import type { Kit } from './kit.ts';
import { heroShiftOf } from './portrait.ts';
import { cellIndex, type Terrain } from './terrain.ts';
import type { PageWorldOptions } from './types.ts';
import type { View } from './view.ts';

const TEXT = 'REGISTRATIONS ARE NOW OPEN';
/** The ribbon's height, in cubes and in scene units. */
const CUBES = 2;
const HEIGHT = CUBES * CELL;
/** Scene units of ribbon to one round of the words. */
const PERIOD = 24 * CELL;
/** The lettering's scale along and up the ribbon (a cap is 0.75), and its extra spacing. */
const LETTER = { x: 7.2, y: 9.2, tracking: 0.05 };
/** How fast the words flow, in scene units a second. */
const SPEED = 7;
/** How far the ribbon stands off the cubes. */
const OUT = 0.05;
/** Seconds it takes to rise out of the floor, as the exhibits do (exhibits/index.ts). */
const RISE = 0.9;
/** How far one step down the screen reaches, in cubes' height. */
const DROP = (SIN_E * Math.SQRT1_2) / COS_E;
/** Columns of ribbon past each side of the screen. */
const PAST = 5;
/** The tallest a stack against the ribbon stands. */
const TALLEST = 4;

/** What a step costs the route, against one cube added to or taken off the relief. */
const COST = { stray: 1.5, turn: 0.8 };

type Corner = { i: number; j: number };
export type RegistrationRibbon = ReturnType<typeof createRegistrationRibbon>;

export function createRegistrationRibbon(
	kit: Kit,
	world: THREE.Group,
	options: PageWorldOptions,
	view: View,
	terrain: Terrain
) {
	const shift = heroShiftOf(options);
	const plinth = {
		i0: CLOCK_PLINTH.i0 + shift.i,
		i1: CLOCK_PLINTH.i1 + shift.i,
		j1: CLOCK_PLINTH.j1 + shift.j + shift.clockJ
	};
	const material = kit.track(ribbonMaterial(kit.track(wordsTexture())));
	let corners: Corner[] = [];
	/** One mesh for each stretch between two folds, so the menu can lower each on its own. */
	let runs: THREE.Mesh<THREE.BufferGeometry, THREE.Material>[] = [];
	/** The cells behind it whose stacks have yet to grow in, and when the last of the rest has. */
	let waiting = new Set<number>();
	let standsAt = 0;

	/** Work out the route from the window and the relief, and have the terrain make way for it. */
	const route = () => {
		// The columns to cover.
		const middle = (view.center.x + view.center.y) / CELL;
		const half = (view.width * view.unitsPerPixel) / 2 / (CELL * Math.SQRT1_2) + PAST;
		const s0 = Math.floor(middle - half);
		const s1 = Math.ceil(middle + half);

		// The line it keeps to: up to a fold off the plinth's left end, along the
		// plinth's front to a fold past its right end, then level.
		const j = plinth.j1 + 3;
		const left = plinth.i0 + 5 - j;
		const right = plinth.i1 + 4 - j;
		const line = (s: number) => {
			if (s < left) return left + 2 * j + Math.min(left - s, 8);
			return s <= right ? s + 2 * j : right + 2 * j - 2;
		};
		const slack = (s: number) => (s >= left - 5 && s <= right ? 0 : 2);

		// The least depth in each column at which the ribbon's top edge, a cube
		// behind its face, is drawn below everything fixed (the plinth, the machines).
		const least = new Map<number, number>();
		terrain.eachFixed((i, j, h) => {
			for (let s = i - j - 1; s <= i - j + 1; s++)
				least.set(s, Math.max(least.get(s) ?? 0, i + j + 4 + (CUBES - h) / DROP));
		});

		/** How much the relief must change for a step from (i, j) one way or the other. */
		const effort = (i: number, j: number, along: 'i' | 'j') => {
			const [a, b] = along === 'i' ? [i, j - 1] : [i - 1, j - 1];
			let cost = Math.max(0, CUBES - terrain.reliefAt(a, b));
			// The cells down the screen from it, as far as a tall stack reaches.
			for (let d = 1; d <= 5; d++)
				cost += Math.max(0, terrain.reliefAt(a + d, b + d) - Math.floor((2 * d - 1) * DROP)) * 0.5;
			return cost;
		};

		// The cheapest way across: for each column, the best way to every depth
		// and way of arriving there. It folds only after two cubes or more the
		// same way (`long`): a face one cube wide is too narrow to read across.
		type Node = { p: number; along: 'i' | 'j'; long: boolean; cost: number; from: Node | null };
		const SPAN = 14;
		let nodes: Node[] = [];
		const start = line(s0) + ((line(s0) + s0) & 1);
		for (let d = -SPAN; d <= SPAN; d += 2)
			if (start + d >= (least.get(s0) ?? 0))
				nodes.push({ p: start + d, along: 'j', long: true, cost: Math.abs(d), from: null });
		for (let s = s0; s < s1; s++) {
			const best = new Map<string, Node>();
			for (const from of nodes)
				for (const along of ['i', 'j'] as const) {
					const long = along === from.along;
					if (!long && !from.long) continue;
					const p = from.p + (along === 'i' ? 1 : -1);
					if (p < (least.get(s + 1) ?? 0) || Math.abs(p - line(s + 1)) > SPAN) continue;
					const cost =
						from.cost +
						effort((from.p + s) / 2, (from.p - s) / 2, along) +
						COST.stray * Math.max(0, Math.abs(p - line(s + 1)) - slack(s + 1)) +
						(long ? 0 : COST.turn);
					const key = `${along}${long}${p}`;
					const was = best.get(key);
					if (!was || cost < was.cost) best.set(key, { p, along, long, cost, from });
				}
			nodes = [...best.values()];
		}
		let node: Node | null = nodes.reduce<Node | null>(
			(a, b) => (a && a.cost <= b.cost ? a : b),
			null
		);
		corners = [];
		for (let s = s1; node; s--, node = node.from)
			corners.unshift({ i: (node.p + s) / 2, j: (node.p - s) / 2 });
		if (corners.length < 2) {
			corners = [];
			terrain.setLedge(null);
			return;
		}

		const depth = new Map(corners.map((c) => [c.i - c.j, c.i + c.j]));
		// Behind it: as tall as the relief, but no taller than leaves what is fixed in view.
		const backs = new Map<number, number>();
		const back = (i: number, j: number) => {
			let most = TALLEST;
			for (let s = i - j - 1; s <= i - j + 1; s++) {
				const p = depth.get(s);
				const low = least.get(s);
				if (p !== undefined && low !== undefined)
					most = Math.min(most, CUBES + Math.floor((p - low) * DROP));
			}
			backs.set(cellIndex(i, j), Math.max(CUBES, Math.min(most, terrain.reliefAt(i, j))));
		};
		corners.forEach((c, n) => {
			// (At a fold into the terrain this is the cell between the two faces' own.)
			back(c.i - 1, c.j - 1);
			const next = corners[n + 1];
			if (next && next.i > c.i) back(c.i, c.j - 1);
		});
		terrain.setLedge({
			backs,
			/** How tall a stack in front may stand with its top drawn no higher than the ribbon's foot. */
			cap(i, j) {
				const p = depth.get(i - j);
				if (p === undefined || i + j < p) return Infinity;
				let gap = i + j - p;
				for (const s of [i - j - 1, i - j + 1])
					gap = Math.min(gap, i + j + 1 - (depth.get(s) ?? -Infinity));
				return Math.floor(gap * DROP + 1e-6);
			}
		});
	};

	const clearAway = () => {
		for (const mesh of runs) {
			world.remove(mesh);
			mesh.geometry.dispose();
		}
		runs = [];
	};
	kit.track({ dispose: clearAway });

	/** The cell behind the step from corner n to the next. */
	const behind = (n: number): [number, number] => {
		const { i, j } = corners[n];
		return corners[n + 1].i > i ? [i, j - 1] : [i - 1, j - 1];
	};

	/** Lay the ribbon along the route. Run after the floor is built. */
	const build = () => {
		clearAway();
		waiting = new Set();
		standsAt = 0;
		// (On a very wide, low window the floor's stacks end before the screen does.)
		let first = 0;
		let last = corners.length - 1;
		while (first < last && !terrain.stackAt(...behind(first))) first++;
		while (last > first && !terrain.stackAt(...behind(last - 1))) last--;
		for (let n = first; n < last; n++) waiting.add(cellIndex(...behind(n)));
		for (let from = first; from < last;) {
			const alongI = corners[from + 1].i > corners[from].i;
			let to = from + 1;
			while (to < last && corners[to + 1].i > corners[to].i === alongI) to++;
			runs.push(run(from, to, alongI));
			from = to;
		}
	};
	const run = (from: number, to: number, alongI: boolean) => {
		const position: number[] = [];
		const along: number[] = [];
		for (const [n, z] of [
			[from, 0],
			[to, 0],
			[to, HEIGHT],
			[from, HEIGHT]
		]) {
			// (Off both faces at once, so two runs meet exactly at a fold.)
			position.push(corners[n].i * CELL + OUT, -corners[n].j * CELL - OUT, z);
			along.push(n * CELL, z);
		}
		const g = new THREE.BufferGeometry();
		g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
		g.setAttribute('aAlong', new THREE.Float32BufferAttribute(along, 2));
		g.setAttribute('aSide', new THREE.Float32BufferAttribute(Array(4).fill(alongI ? 0 : 1), 1));
		g.setIndex([0, 1, 2, 0, 2, 3]);
		const mesh = new THREE.Mesh(g, material);
		world.add(mesh);
		return mesh;
	};

	/**
	 * Flow the words, and raise the ribbon, all of it at once, when the last
	 * cube behind it stands. `now` as the terrain's.
	 */
	const update = (now: number) => {
		for (const cell of waiting) {
			const at = terrain.standsAt(cell);
			if (at === undefined) continue;
			standsAt = Math.max(standsAt, at);
			waiting.delete(cell);
		}
		const { uRise, uFlow } = material.uniforms;
		if (waiting.size) uRise.value = 0;
		else uRise.value = options.reducedMotion ? 1 : settle(span(now, standsAt, standsAt + RISE));
		if (!options.reducedMotion) uFlow.value = (now * SPEED) % PERIOD;
	};

	/** Where the ribbon is drawn between page pixels x0 and x1 (at scroll 0): its top and its foot. */
	const extent = (x0: number, x1: number) => {
		let top = Infinity;
		let foot = -Infinity;
		const step = (CELL * Math.SQRT1_2) / view.unitsPerPixel;
		for (const c of corners) {
			const p = view.pagePoint(c.i * CELL, -c.j * CELL, 0);
			if (p.x < x0 - step || p.x > x1 + step) continue;
			foot = Math.max(foot, p.y);
			top = Math.min(top, p.y - (HEIGHT * COS_E) / view.unitsPerPixel);
		}
		return { top, foot };
	};

	return { route, build, update, extent };
}

/** One round of the words, white where there is ink. Drawn from the lettering's own outlines. */
function wordsTexture() {
	const canvas = document.createElement('canvas');
	canvas.width = 4096;
	canvas.height = Math.round((canvas.width * HEIGHT) / PERIOD);
	const c = canvas.getContext('2d')!;
	c.fillStyle = '#000';
	c.fillRect(0, 0, canvas.width, canvas.height);
	const k = canvas.width / PERIOD;
	c.setTransform(k, 0, 0, -k, 0, canvas.height);
	c.fillStyle = '#fff';
	const foot = (HEIGHT - 0.75 * LETTER.y) / 2;
	const shapes = textShapes(TEXT, 'heavy', LETTER.x, LETTER.y, LETTER.tracking, CELL, foot);
	for (const shape of shapes) {
		c.beginPath();
		for (const path of [shape, ...shape.holes]) {
			path.getPoints().forEach((p, n) => (n ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y)));
			c.closePath();
		}
		c.fill('evenodd');
	}
	const texture = new THREE.CanvasTexture(canvas);
	texture.wrapS = THREE.RepeatWrapping;
	texture.anisotropy = 8;
	return texture;
}

/**
 * Flat white, a shade darker on the faces turned to the side, inked along its
 * top and foot. It takes no shadows, so the words always read clearly.
 */
function ribbonMaterial(words: THREE.Texture) {
	return new THREE.ShaderMaterial({
		uniforms: {
			uWords: { value: words },
			uFlow: { value: 0 },
			/** How far it has risen out of the floor: 0 to 1, and a little over as it settles. */
			uRise: { value: 0 },
			uInk: { value: new THREE.Color(palette.ink) },
			uFront: { value: new THREE.Color(palette.white) },
			uSide: { value: new THREE.Color('#ffe3e5') }
		},
		vertexShader: /* glsl */ `
attribute vec2 aAlong;
attribute float aSide;
uniform float uRise;
varying vec2 vAlong;
varying float vSide;
void main() {
	vAlong = aAlong;
	vSide = aSide;
	vec3 p = position;
	// (Its foot never leaves the floor, though its top settles from above.)
	p.z = p.z > 0.0 ? p.z + ( uRise - 1.0 ) * ${HEIGHT.toFixed(1)} - 0.5 * step( uRise, 0.0 ) : min( 0.0, ( uRise - 1.0 ) * ${HEIGHT.toFixed(1)} );
	gl_Position = projectionMatrix * modelViewMatrix * vec4( p, 1.0 );
}
`,
		fragmentShader: /* glsl */ `
uniform sampler2D uWords;
uniform float uFlow;
uniform vec3 uInk;
uniform vec3 uFront;
uniform vec3 uSide;
varying vec2 vAlong;
varying float vSide;
void main() {
	// (The words run off to the left, so they are read as they come.)
	vec2 at = vec2( ( vAlong.x + uFlow ) / ${PERIOD.toFixed(1)}, vAlong.y / ${HEIGHT.toFixed(1)} );
	float ink = texture2D( uWords, at ).r;
	float edge = min( vAlong.y, ${HEIGHT.toFixed(1)} - vAlong.y ) / max( fwidth( vAlong.y ), 1e-5 );
	ink = max( ink, 1.0 - smoothstep( 0.8, 1.8, edge ) );
	gl_FragColor = vec4( mix( mix( uFront, uSide, vSide ), uInk, ink ), 1.0 );
	#include <colorspace_fragment>
}
`
	});
}
