import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { trackLoad } from './loading.ts';
import { assemble, pipe, type V3 } from './factory.ts';
import { edgesGeometry } from './edges.ts';
import { hullGeometry, textGeometry } from './geometry.ts';

// The countdown clock further down the home page, as the owner built it in
// Tessy.blend, with one more pair of digits (the days) on the left: every
// measure below is that file's, taken from the housing's front left corner on
// the floor.
//
// A long housing hangs clear of the floor. Digits in FUNGIS Bold stand out of
// its front, each with a hatched face plate a little smaller than the digit
// and just proud of it, with square colons between the pairs. A digit that is
// about to change sinks into the housing in its last 0.4 s, and the new one
// pushes out in its first 0.4 s, overshooting a little, along the file's own
// curves. Three pipes leave the front under the digits, drop to the floor, run
// forward, rise to three heights and turn away to the left. The gears are the
// owner's (the file's "Spur Gear" node group, helical, exported by
// tools/models/build.py as clock.glb): flat on the floor, a large one under
// the housing's left end, and a pinion under its front edge driving a gear in
// front; upright at the right-hand end, a gear half out of the housing with a
// knob on its axle, driving a pinion on a shaft that runs along the floor
// from in front of the housing to well behind it, where it carries a gear
// half sunk in the floor. The pinions turn a fifth of a turn a second.

const MODEL_URL = new URL('../assets/models/clock.glb', import.meta.url).href;

type Parts = {
	pink: THREE.Material;
	aqua: THREE.Material;
	/** Lettering materials: bodies and front faces. */
	textOuter: THREE.Material;
	textFront: THREE.Material;
	/** For the digits' own front faces, round their plates: the bodies' tone without streaks. */
	textPlain?: THREE.Material;
	pipes: THREE.Material;
	lines: THREE.Material;
	hull: THREE.Material;
	track<T extends { dispose(): void }>(x: T): T;
};

/** Every gear has teeth of this size, so any two can mesh. */
export const MODULE = 0.3276;

/** A spur gear in the XY plane, centred on the origin, extruded from z = 0 up. */
export function gearGeometry(teeth: number, thickness: number, hole: number): THREE.BufferGeometry {
	const pitch = (MODULE * teeth) / 2;
	const tip = pitch + MODULE;
	const root = pitch - MODULE * 1.25;
	const step = (Math.PI * 2) / teeth;
	const shape = new THREE.Shape();
	for (let i = 0; i < teeth; i++) {
		const a = i * step;
		// One tooth, centred on angle a: up the flank, across the tip, down again.
		const corners: [number, number][] = [
			[a - step * 0.3, root],
			[a - step * 0.14, tip],
			[a + step * 0.14, tip],
			[a + step * 0.3, root]
		];
		corners.forEach(([angle, radius], n) => {
			const x = Math.cos(angle) * radius;
			const y = Math.sin(angle) * radius;
			if (i === 0 && n === 0) shape.moveTo(x, y);
			else shape.lineTo(x, y);
		});
	}
	shape.closePath();
	if (hole > 0) shape.holes.push(new THREE.Path().absarc(0, 0, hole, 0, Math.PI * 2, true));
	return new THREE.ExtrudeGeometry(shape, {
		depth: thickness,
		bevelEnabled: false,
		curveSegments: 16
	});
}

export const radiusOf = (teeth: number) => (MODULE * teeth) / 2;

/** Tessy.blend's housing and runs, shared with page-world/home-clock.ts, which keeps the floor clear round them. */
export const CLOCK_LAYOUT = {
	/** Housing: length along x (the file's 51.064, plus 4), depth along y, bottom and top. */
	length: 55.064,
	depth: 13.562,
	bottom: 3.219,
	top: 16.781,
	/** The upright housing on the left that holds the days. */
	dLength: 13.562,
	dDepth: 37.562,
	dBottom: 3.219,
	dTop: 16.781 * 2,
	/** The block behind the DAYS / HOURS label (its length follows the word). */
	ddDepth: 6.781,
	ddBottom: 16.781,
	ddTop: 16.781 * 1.75,
	/** How far in front of the housing the pipes run along the floor and turn away. */
	pipeRun: 16.219,
	/** By default, how far left of the housing the pipes end (inside a cube stack). */
	pipeReach: 33,
	/** The shaft: how far right of the housing it lies, and how far its ends are in front of and behind its front. */
	shaftOut: 4.968,
	shaftFront: 24.219,
	shaftBack: 75.781
};

// --- The digits, as the file draws them -----------------------------------------
/** From one pair of digits to the next, and from a pair's first digit to its second. */
const PAIR = 17;
const SLOT = 8;
/** The first digit's origin (its pen position, not its ink) from the housing's left end. */
const FIRST = 1.032;
/** Each colon's left side, from its pair's first digit, and its width. */
const COLON_AT = 15.389;
const COLON_W = 1.096;
/** The baseline's height. */
const BASELINE = 7;
/**
 * The file scales its digits by 14.818, and Blender sets a FUNGIS glyph at
 * size 1 as 1000/1215 of an em (the font's full height, 965 up and 250 down,
 * is one unit).
 */
const SIZE = 14.818 * (1000 / 1215);
/** All the way out it stands 0.3 of its size from its back face; the plate 0.01 more. */
const OUT = 0.3 * 14.818;
const PROUD = 0.01 * 14.818;
/** The plate is the digit's own shape, just in front of it, its middle moved out by this. */
const PLATE_GROW = 1.003;
/** Seconds a digit takes to sink before it changes, and to push out after. */
const CHANGE = 0.4;
/**
 * The file's two curves (ValueToThickness), sampled at 41 points: how far out
 * a new digit is over its first 0.4 s, and an old one over its last.
 */
const RISE = [
	0, 0.007, 0.0297, 0.0604, 0.1015, 0.1529, 0.2173, 0.2941, 0.3828, 0.4804, 0.5816, 0.6798, 0.7696,
	0.8477, 0.9135, 0.9678, 1.0105, 1.0441, 1.0697, 1.0879, 1.1, 1.106, 1.1057, 1.0985, 1.0845,
	1.0647, 1.0415, 1.0177, 0.9963, 0.9788, 0.9661, 0.9584, 0.9551, 0.9559, 0.9607, 0.9685, 0.9773,
	0.9851, 0.9906, 0.9943, 0.9969
];
const SINK = [
	1, 0.9988, 0.9974, 0.9958, 0.9939, 0.9913, 0.9879, 0.9835, 0.9778, 0.9706, 0.9616, 0.9508, 0.938,
	0.9231, 0.9062, 0.8869, 0.8647, 0.8393, 0.8103, 0.777, 0.7393, 0.6971, 0.6498, 0.5979, 0.542,
	0.4836, 0.4244, 0.3667, 0.3119, 0.2616, 0.216, 0.1756, 0.1398, 0.1083, 0.081, 0.0572, 0.0367,
	0.019, 0.004, 0, 0
];
const sample = (table: number[], x: number) => {
	const f = Math.min(1, Math.max(0, x)) * (table.length - 1);
	const i = Math.min(table.length - 2, Math.floor(f));
	return table[i] + (table[i + 1] - table[i]) * (f - i);
};

// --- The gears, as the file places them, from the housing's front left corner -------
/** The pinions' speed, radians a second: the file turns them 30 degrees every 10 frames at 24 fps. */
const PINION_SPEED = 0.2 * Math.PI * 2;
/** The upright pair: the end gear's centre beyond the housing's end and its front face's depth, and its axle's height. */
const END = { out: 0.303, back: 3.492, z: 9.653 };
/** The shaft's height (it lies along y), and the depth of the front face of the gear it carries behind the housing. */
const SHAFT_Z = 2;
const SHAFT_GEAR_BACK = 14.599;
/** The flat pinion, from the housing's right end, and the gear it drives, from the pinion. */
const PINION = { x: -10.179, y: 0.159 };
const DRIVEN = { x: 1.888, y: -8.806 };
/** The large flat gear under the housing's left end. */
const UNDER = { x: 10.115, y: 1.39 };
/** The knob on the end gear's axle: its length, and how far it stands in front of the gear. */
const KNOB = { length: 2.514, ahead: 0.968 };
/** The pipes: where the first leaves the housing (from its right end), and how far apart they are. */
const PIPE_X = -25.337;
const PIPE_STEP = 4;

export function createClockwork(
	parts: Parts,
	options: {
		origin: [number, number];
		target: number;
		reducedMotion: boolean;
		/** The x where the front pipes end, inside something the caller places (default: pipeReach left of the housing). */
		pipeTo?: number;
		/** The y where the shaft's near end stops (default: the file's, shaftFront in front of the housing). */
		shaftFrom?: number;
		/** The y where the shaft's far end stops, inside something the caller places (default: the file's). */
		shaftTo?: number;
	}
) {
	const { pink, aqua, textOuter, textFront, pipes, lines, hull, track } = parts;
	const textPlain = parts.textPlain ?? textOuter;
	// The housing's front left corner on the floor. Its front faces -y.
	const [ox, oy] = options.origin;
	const L = CLOCK_LAYOUT;
	const right = ox + L.length;
	const group = new THREE.Group();

	const solid = (
		geometry: THREE.BufferGeometry,
		material: THREE.Material | THREE.Material[],
		opts: { edges?: number; cast?: boolean } = {},
		renderHull: boolean = false
	) => {
		const mesh = new THREE.Mesh(track(geometry), material);
		mesh.castShadow = opts.cast ?? true;
		mesh.receiveShadow = true;
		if (opts.edges !== 0) {
			mesh.add(new THREE.LineSegments(track(edgesGeometry(geometry, opts.edges ?? 30)), lines));
		}

		// The hull is the silhouette outline. Only the pipes, shaft and knob ask for
		// one: on the housing and digits it showed through as a visual bug.
		if (renderHull) mesh.add(new THREE.Mesh(track(hullGeometry(geometry)), hull));

		group.add(mesh);
		return mesh;
	};

	// --- Housing -------------------------------------------------------------------
	const height = L.top - L.bottom;
	solid(new THREE.BoxGeometry(L.length, L.depth, height), pink).position.set(
		ox + L.length / 2,
		oy + L.depth / 2,
		L.bottom + height / 2
	);

	const dHeight = L.dTop - L.dBottom;
	solid(new THREE.BoxGeometry(L.dLength, L.dDepth, dHeight), pink).position.set(
		ox + L.dLength / 2 - L.depth,
		oy - L.dDepth / 2 + L.depth,
		L.dBottom + dHeight / 2
	);

	const ddHeight = L.ddTop - L.ddBottom;
	const tlBox = solid(new THREE.BoxGeometry(1, L.ddDepth, ddHeight), pink);

	// --- Digits and colons -----------------------------------------------------------
	// A digit is built one unit deep, from its back face (z = 0) to its front
	// (z = 1), and stretched to how far out it stands.
	type Glyph = {
		body: THREE.BufferGeometry;
		bodyEdges: THREE.BufferGeometry;
		bodyHull: THREE.BufferGeometry;
		plate: THREE.BufferGeometry;
		plateEdges: THREE.BufferGeometry;
	};
	const glyphs = new Map<string, Glyph>();
	const glyph = (ch: string) => {
		let g = glyphs.get(ch);
		if (!g) {
			const body = textGeometry(ch, 'bold', SIZE, SIZE, 1).translate(0, 0, 1);
			body.computeBoundingBox();
			const c = body.boundingBox!.getCenter(new THREE.Vector3());
			const plate = textGeometry(ch, 'bold', SIZE, SIZE, 1)
				.translate(-c.x, -c.y, 1.06)
				.translate(c.x * PLATE_GROW, c.y * PLATE_GROW, 0);
			// The plate is inked only round its front face: its sides are a sliver.
			const all = edgesGeometry(plate, 30);
			const at = all.getAttribute('position');
			const kept: number[] = [];
			for (let k = 0; k < at.count; k += 2)
				if (at.getZ(k) > 0.99 && at.getZ(k + 1) > 0.99)
					for (const n of [k, k + 1]) kept.push(at.getX(n), at.getY(n), at.getZ(n));
			all.dispose();
			const plateEdges = new THREE.BufferGeometry();
			plateEdges.setAttribute('position', new THREE.Float32BufferAttribute(kept, 3));
			g = {
				body: track(body),
				bodyEdges: track(edgesGeometry(body, 30)),
				bodyHull: track(hullGeometry(body)),
				plate: track(plate),
				plateEdges: track(plateEdges)
			};
			glyphs.set(ch, g);
		}
		return g;
	};
	// Extruded lettering has its caps in group 0 and its sides in group 1.
	const bodyFaces = [textPlain, textOuter];
	const plateFaces = [textFront, textOuter];

	type Digit = { object: THREE.Group; body: THREE.Mesh; plate: THREE.Mesh };
	type Slot = { holder: THREE.Group; shown: string; made: Map<string, Digit> };
	const slots: Slot[] = [];
	const make = (slot: Slot, ch: string) => {
		let digit = slot.made.get(ch);
		if (!digit) {
			const g = glyph(ch);
			const body = new THREE.Mesh(g.body, bodyFaces);
			body.castShadow = true;
			body.receiveShadow = true;
			body.add(new THREE.LineSegments(g.bodyEdges, lines), new THREE.Mesh(g.bodyHull, hull));
			const plate = new THREE.Mesh(g.plate, plateFaces);
			plate.castShadow = true;
			plate.receiveShadow = true;
			plate.add(new THREE.LineSegments(g.plateEdges, lines));
			const object = new THREE.Group();
			object.add(body, plate);
			digit = { object, body, plate };
			slot.made.set(ch, digit);
		}
		return digit;
	};
	const show = (slot: Slot, ch: string, out: number) => {
		if (slot.shown !== ch) {
			if (slot.shown) slot.made.get(slot.shown)?.object.removeFromParent();
			slot.holder.add(make(slot, ch).object);
			slot.shown = ch;
		}
		const digit = slot.made.get(ch)!;
		digit.object.visible = out > 0.005;
		digit.body.scale.z = Math.max(OUT * out, 0.001);
		digit.plate.scale.z = OUT * out + PROUD;
	};
	// Standing on the housing's front: x along it, y up, z out of it (-y).
	const standing = (x: number) =>
		new THREE.Matrix4()
			.makeBasis(
				new THREE.Vector3(1, 0, 0),
				new THREE.Vector3(0, 0, 1),
				new THREE.Vector3(0, -1, 0)
			)
			.setPosition(x, oy, BASELINE);
	// Standing on the left housing
	const lStanding = (y: number) =>
		new THREE.Matrix4()
			.makeBasis(
				new THREE.Vector3(0, 1.5, 0),
				new THREE.Vector3(0, 0, 1.5),
				new THREE.Vector3(1, 0, 0)
			)
			.setPosition(ox, y - 23, BASELINE + 10);
	for (let n = 0; n < 2; n++) {
		const holder = new THREE.Group();
		holder.matrixAutoUpdate = false;
		holder.matrix.copy(lStanding(oy + FIRST + n * SLOT * 1.5));
		group.add(holder);
		slots.push({ holder, shown: '', made: new Map() });
	}
	for (let pair = 1; pair < 4; pair++) {
		for (let n = 0; n < 2; n++) {
			const holder = new THREE.Group();
			holder.matrixAutoUpdate = false;
			holder.matrix.copy(standing(ox + FIRST + (pair - 1) * PAIR + 4 + n * SLOT));
			group.add(holder);
			slots.push({ holder, shown: '', made: new Map() });
		}
		if (pair < 3) {
			// Two square dots, from inside the housing to as far out as the digits.
			const x = ox + FIRST + (pair - 1) * PAIR + 4 + COLON_AT + COLON_W / 2;
			for (const [z0, z1] of [
				[8.01, 9.274],
				[11.763, 13.037]
			]) {
				solid(new THREE.BoxGeometry(COLON_W, 5, z1 - z0), textOuter).position.set(
					x,
					oy - 1.719,
					(z0 + z1) / 2
				);
			}
		}
	}

	// --- Static Texts ---
	const ciStanding = () =>
		new THREE.Matrix4()
			.makeBasis(
				new THREE.Vector3(0, 0.52, 0),
				new THREE.Vector3(-0.52, 0, 0),
				new THREE.Vector3(0, 0, 0.52)
			)
			.setPosition(ox - 4, oy - 22, L.dTop);
	const ciHolder = new THREE.Group();
	ciHolder.matrixAutoUpdate = false;
	ciHolder.matrix.copy(ciStanding());
	group.add(ciHolder);
	slots.push({ holder: ciHolder, shown: '', made: new Map() });

	const tlStanding = () =>
		new THREE.Matrix4()
			.makeBasis(
				new THREE.Vector3(0.75, 0, 0),
				new THREE.Vector3(0, 0, 0.75),
				new THREE.Vector3(0, -1, 0)
			)
			.setPosition(ox + 5, oy + L.ddDepth, L.ddBottom + 4);
	const tlHolder = new THREE.Group();
	tlHolder.matrixAutoUpdate = false;
	tlHolder.matrix.copy(tlStanding());
	group.add(tlHolder);
	const tlSlot: Slot = { holder: tlHolder, shown: '', made: new Map() };
	slots.push(tlSlot);

	// --- Pipes ---------------------------------------------------------------------
	// Out of the front under the digits, down to the floor, forward, up to
	// three heights, then away to the left. Thin pipes cast no shadows: at this
	// size they would only be stray slivers.
	const run = oy - L.pipeRun;
	const tubes = [0, 1, 2].map((n) => {
		const x = right + PIPE_X + n * PIPE_STEP;
		const path: V3[] = [
			[x, oy + 1, 5],
			[x, oy - 2.219, 5],
			[x, oy - 2.219, 1],
			[x, run, 1],
			[x, run, 5 + n * 4],
			[options.pipeTo ?? ox - L.pipeReach, run, 5 + n * 4]
		];
		return pipe(path);
	});
	solid(assemble(tubes), pipes, { edges: 0, cast: false }, true);

	// --- Shaft and knob ----------------------------------------------------------------
	const shaftX = right + L.shaftOut;
	const shaftFrom = options.shaftFrom ?? oy - L.shaftFront;
	const shaftTo = options.shaftTo ?? oy + L.shaftBack;
	solid(
		new THREE.CylinderGeometry(1, 1, shaftTo - shaftFrom, 32),
		textOuter,
		{
			edges: 40,
			cast: false
		},
		true
	).position.set(shaftX, (shaftFrom + shaftTo) / 2, SHAFT_Z);
	const endX = right + END.out;
	solid(
		new THREE.CylinderGeometry(1, 1, KNOB.length, 32),
		textOuter,
		{
			edges: 40,
			cast: false
		},
		true
	).position.set(endX, oy + END.back - KNOB.ahead + KNOB.length / 2, END.z);

	// --- Gears -----------------------------------------------------------------------
	type Gear = { teeth: number; turn: THREE.Group; speed: number; phase: number };
	const gears: Gear[] = [];
	/**
	 * A gear of the owner's, its z = 0 face at `at`: flat ones lie on the floor;
	 * upright ones turn about +y, their front face towards the viewer. speed:
	 * radians a second about that axis; phase: where its first tooth points.
	 */
	const addGear = (teeth: number, at: V3, upright: boolean, speed: number, phase = 0) => {
		const mount = new THREE.Group();
		mount.position.set(...at);
		// Upright, the gear's x stays x, its y points down and its axis back (+y).
		if (upright) mount.rotation.x = -Math.PI / 2;
		const turn = new THREE.Group();
		mount.add(turn);
		group.add(mount);
		gears.push({ teeth, turn, speed, phase });
	};
	/**
	 * The phase that meshes a gear of `teeth` with one of `other` teeth at
	 * `phase`, the second lying in direction d from the first (angles in the
	 * gears' own plane): a gap of one faces a tooth of the other.
	 */
	const meshing = (teeth: number, other: number, phase: number, d: number) =>
		d + Math.PI - Math.PI / teeth + ((d - phase) * other) / teeth;
	const driven = (teeth: number) => (-PINION_SPEED * 12) / teeth;

	// Flat: the large gear under the left end turns on its own; the pinion
	// under the front edge drives the gear in front of it.
	addGear(64, [ox + UNDER.x, oy + UNDER.y, 0], false, PINION_SPEED);
	const pinion: V3 = [right + PINION.x, oy + PINION.y, 0];
	addGear(12, pinion, false, PINION_SPEED);
	addGear(
		32,
		[pinion[0] + DRIVEN.x, pinion[1] + DRIVEN.y, 0],
		false,
		driven(32),
		meshing(32, 12, 0, Math.atan2(DRIVEN.y, DRIVEN.x))
	);
	// Upright: the end gear, half out of the housing, drives the pinion on the
	// shaft, and the shaft turns the gear behind the housing with it. (In the
	// upright gears' plane, x is x and y is down.)
	const front = oy + END.back;
	addGear(32, [endX, front, END.z], true, driven(32));
	addGear(
		12,
		[shaftX, front, SHAFT_Z],
		true,
		PINION_SPEED,
		meshing(12, 32, 0, Math.atan2(-(SHAFT_Z - END.z), shaftX - endX))
	);
	addGear(48, [shaftX, oy + SHAFT_GEAR_BACK, SHAFT_Z], true, PINION_SPEED);

	// The gears' shapes come from the owner's node group, in clock.glb. Until
	// it loads, everything else stands and counts.
	const ready = trackLoad(new GLTFLoader().loadAsync(MODEL_URL)).then(
		(gltf) => {
			const made = new Map<
				number,
				{ g: THREE.BufferGeometry; e: THREE.BufferGeometry; h: THREE.BufferGeometry }
			>();
			for (const gear of gears) {
				let shape = made.get(gear.teeth);
				if (!shape) {
					const source = gltf.scene.getObjectByName(`gear-${gear.teeth}`) as THREE.Mesh | undefined;
					if (!source) continue;
					const g = track(source.geometry);
					shape = { g, e: track(edgesGeometry(g, 30)), h: track(hullGeometry(g)) };
					made.set(gear.teeth, shape);
				}
				// No gear casts a shadow: their teeth threw saw-tooth slivers across the cubes.
				const mesh = new THREE.Mesh(shape.g, aqua);
				mesh.receiveShadow = true;
				mesh.add(new THREE.LineSegments(shape.e, lines), new THREE.Mesh(shape.h, hull));
				gear.turn.add(mesh);
			}
			gltf.scene.traverse((o) => {
				const m = (o as THREE.Mesh).material;
				if (m) for (const x of Array.isArray(m) ? m : [m]) x.dispose();
			});
		},
		(err) => console.warn('Clock gears could not be loaded:', err)
	);

	const two = (n: number) => String(Math.min(n, 99)).padStart(2, '0');
	const label = (s: number) => {
		const days = Math.floor(s / 86400);
		const hours = Math.floor(s / 3600) % 24;
		const minutes = Math.floor(s / 60) % 60;
		const seconds = s % 60;
		const first = days > 0 ? two(days) : two(hours);
		const labelList = (first + two(hours) + two(minutes) + two(seconds)).split('');
		return labelList
			.concat(['COMING IN'])
			.concat([days > 1 ? 'DAYS' : days > 0 ? 'DAY' : hours == 1 ? 'HOUR' : 'HOURS']);
	};
	// The label's block is fitted to its word only when the word changes.
	let tlBoxWord = '';
	const setTlBoxLength = (shown: string) => {
		if (shown === tlBoxWord) return;
		const made = tlSlot.made.get(shown);
		if (!made) return; // Not built yet: try again next frame.
		tlBoxWord = shown;
		made.body.geometry.computeBoundingBox();
		const box = made.body.geometry.boundingBox;
		const length = (box ? box.max.x - box.min.x : 0) * 0.75 + 7.5;
		tlBox.scale.set(length, 1, 1);
		tlBox.position.set(ox + length / 2, oy - L.ddDepth / 2 + L.depth, L.ddBottom + ddHeight / 2);
	};
	const started = Date.now();

	return {
		group,
		/** Resolves once the gears are in. */
		ready,
		/** Call every frame. */
		update() {
			const now = Date.now();
			const left = Math.max(0, (options.target - now) / 1000);
			const whole = Math.floor(left);
			const shown = label(whole);
			const before = label(whole + 1);
			const after = whole > 0 ? label(whole - 1) : shown;
			// Seconds since this reading came up, and until it goes.
			const since = whole + 1 - left;
			const until = left - whole;
			slots.forEach((slot, i) => {
				let out = 1;
				if (!options.reducedMotion) {
					if (since < CHANGE && before[i] !== shown[i]) out = sample(RISE, since / CHANGE);
					else if (until < CHANGE && after[i] !== shown[i]) out = sample(SINK, 1 - until / CHANGE);
				}
				show(slot, shown[i], out);
			});
			setTlBoxLength(shown[shown.length - 1]);
			const seconds = options.reducedMotion ? 0 : (now - started) / 1000;
			for (const gear of gears) gear.turn.rotation.z = gear.phase + gear.speed * seconds;
		},
		dispose() {
			// Everything was handed to `track`; nothing of its own to free.
		}
	};
}
