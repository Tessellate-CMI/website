import * as THREE from 'three';
import { assemble, pipe, type V3 } from './factory.ts';
import { hullGeometry, textGeometry } from './geometry.ts';

// The countdown clock further down the home page, built to the Blender design
// (Tessy.blend). Dimensions and positions below are that file's, with one more
// pair of digits for the days.
//
// A long housing stands clear of the floor. Deep digits and square colons
// stand on its front; a digit that changes sinks flat into the housing and
// the new one pushes back out. Three pipes leave the front under the digits,
// drop to the floor, run forward, rise to three heights and turn along the
// floor into a cube stack. Flat gears lie on the floor under and in front of
// the housing. A thick gear stands half out of the housing's end and meshes
// with a pinion on a shaft along the floor; the shaft runs on through a cube
// to a large gear half sunk into the floor. Everything turns continuously.

type Parts = {
	pink: THREE.Material;
	aqua: THREE.Material;
	/** Lettering materials: bodies and front faces. */
	textOuter: THREE.Material;
	textFront: THREE.Material;
	pipes: THREE.Material;
	lines: THREE.Material;
	hull: THREE.Material;
	track<T extends { dispose(): void }>(x: T): T;
};

/** Every gear has teeth of this size, so any two can mesh. */
const MODULE = 0.3276;

/** A spur gear in the XY plane, centred on the origin, extruded from z = 0 up. */
function gearGeometry(teeth: number, thickness: number, hole: number): THREE.BufferGeometry {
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

const radiusOf = (teeth: number) => (MODULE * teeth) / 2;

/** Layout shared with hero.ts, which keeps the floor clear and builds the cube stacks. */
export const CLOCK_LAYOUT = {
	/** Housing: length along x, depth along y, and its bottom and top. */
	length: 72,
	depth: 13.5,
	bottom: 3.22,
	top: 16.78,
	/** Where the pipes turn along the floor, in front of the housing. */
	pipeRun: 14,
	/** How far left of the housing the pipes end (inside a cube stack). */
	pipeReach: 33,
	/** The shaft: how far right of the housing it lies, and its ends front and back. */
	shaftOut: 5,
	shaftFront: 24,
	shaftBack: 40
};

export function createClockwork(
	parts: Parts,
	options: { origin: [number, number]; target: number; reducedMotion: boolean }
) {
	const { pink, aqua, textOuter, textFront, pipes, lines, hull, track } = parts;
	// The housing's front left corner on the floor. Its front faces -y.
	const [ox, oy] = options.origin;
	const L = CLOCK_LAYOUT;
	const group = new THREE.Group();

	const solid = (
		geometry: THREE.BufferGeometry,
		material: THREE.Material | THREE.Material[],
		opts: { edges?: number; cast?: boolean } = {}
	) => {
		const mesh = new THREE.Mesh(track(geometry), material);
		mesh.castShadow = opts.cast ?? true;
		mesh.receiveShadow = true;
		if (opts.edges !== 0) {
			mesh.add(
				new THREE.LineSegments(track(new THREE.EdgesGeometry(geometry, opts.edges ?? 30)), lines)
			);
		}
		mesh.add(new THREE.Mesh(track(hullGeometry(geometry)), hull));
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

	// --- Digits and colons -----------------------------------------------------------
	// Each digit has a slot 8 wide; pairs are 18 apart, with a colon in the gap.
	const PITCH = 18;
	const SIZE = 14.818;
	const SLOT = 8;
	const DIGIT_DEPTH = 6;
	const BASELINE = 7;
	const glyphs = new Map<string, THREE.BufferGeometry>();
	const glyph = (ch: string) => {
		let geometry = glyphs.get(ch);
		if (!geometry) {
			geometry = textGeometry(ch, 'heavy', SIZE, SIZE, DIGIT_DEPTH);
			geometry.computeBoundingBox();
			const b = geometry.boundingBox!;
			// Centre the glyph in its slot.
			geometry.translate(-(b.min.x + b.max.x) / 2, 0, 0);
			glyphs.set(ch, geometry);
		}
		return geometry;
	};
	// As on the title, a digit is a body with a hatched face plate standing
	// slightly proud of it and nudged down and to the left.
	const PLATE = { along: -0.2, up: -0.15, out: 0.2 };
	const plates = new Map<string, THREE.BufferGeometry>();
	const plate = (ch: string) => {
		let geometry = plates.get(ch);
		if (!geometry) {
			geometry = textGeometry(ch, 'heavy', SIZE, SIZE, PLATE.out + 1);
			geometry.computeBoundingBox();
			const b = geometry.boundingBox!;
			geometry.translate(-(b.min.x + b.max.x) / 2 + PLATE.along, PLATE.up, PLATE.out);
			plates.set(ch, geometry);
		}
		return geometry;
	};

	type Slot = {
		holder: THREE.Group;
		/** The character on show, the one waiting to replace it, and when the change began. */
		shown: string;
		next: string;
		since: number;
		made: Map<string, THREE.Object3D>;
	};
	const slots: Slot[] = [];
	const standing = (x: number, z: number) =>
		new THREE.Matrix4()
			.makeBasis(
				new THREE.Vector3(1, 0, 0),
				new THREE.Vector3(0, 0, 1),
				new THREE.Vector3(0, -1, 0)
			)
			.setPosition(x, oy - DIGIT_DEPTH + 0.3, z);
	for (let pair = 0; pair < 4; pair++) {
		for (let n = 0; n < 2; n++) {
			const holder = new THREE.Group();
			holder.matrixAutoUpdate = false;
			holder.matrix.copy(standing(ox + 1 + pair * PITCH + n * SLOT + SLOT / 2, BASELINE));
			group.add(holder);
			slots.push({ holder, shown: '', next: '', since: 0, made: new Map() });
		}
		if (pair < 3) {
			// Two square dots, as deep as the digits so the next digit cannot hide them.
			const x = ox + 1 + pair * PITCH + 2 * SLOT + (PITCH - 2 * SLOT) / 2;
			for (const z of [8.64, 12.4]) {
				solid(new THREE.BoxGeometry(1.1, DIGIT_DEPTH, 1.27), textOuter).position.set(
					x,
					oy - DIGIT_DEPTH / 2 + 0.3,
					z
				);
			}
		}
	}
	const outlined = (geometry: THREE.BufferGeometry, material: THREE.Material) => {
		const mesh = new THREE.Mesh(geometry, material);
		mesh.castShadow = true;
		mesh.receiveShadow = true;
		mesh.add(new THREE.LineSegments(track(new THREE.EdgesGeometry(geometry, 30)), lines));
		mesh.add(new THREE.Mesh(track(hullGeometry(geometry)), hull));
		return mesh;
	};
	const make = (slot: Slot, ch: string) => {
		let object = slot.made.get(ch);
		if (!object) {
			object = new THREE.Group();
			object.add(outlined(glyph(ch), textOuter), outlined(plate(ch), textFront));
			slot.made.set(ch, object);
		}
		return object;
	};
	/** How far out of the housing a digit stands, 0 to 1: it scales about its back. */
	const extend = (object: THREE.Object3D, amount: number) => {
		object.visible = amount > 0.01;
		object.scale.z = Math.max(amount, 0.01);
		object.position.z = -DIGIT_DEPTH * (1 - amount);
	};
	// A change takes a third of a second, as in the design's animation: the
	// old digit sinks into the housing, then the new one pushes out.
	const SINK = 0.14;
	const PAUSE = 0.04;
	const RISE = 0.18;
	const smooth = (t: number) => t * t * (3 - 2 * t);
	const show = (slot: Slot, ch: string, now: number, instant: boolean) => {
		if (ch !== slot.next) {
			slot.next = ch;
			slot.since = slot.shown === '' || instant ? -1 : now;
		}
		if (slot.shown === slot.next && slot.since < 0) return;
		const t = slot.since < 0 ? Infinity : now - slot.since;
		if (t < SINK) {
			const object = slot.made.get(slot.shown);
			if (object) extend(object, 1 - smooth(t / SINK));
			return;
		}
		if (slot.shown !== slot.next) {
			slot.made.get(slot.shown)?.removeFromParent();
			slot.holder.add(make(slot, slot.next));
			slot.shown = slot.next;
		}
		const amount = Math.min(1, Math.max(0, (t - SINK - PAUSE) / RISE));
		extend(slot.made.get(slot.shown)!, smooth(amount));
		if (amount >= 1) slot.since = -1;
	};

	// --- Pipes -----------------------------------------------------------------------
	// Out of the front under the digits, down to the floor, forward, up to
	// three heights, then away to the left into a cube stack.
	const tubes = [42.7, 46.7, 50.7].map((x, n) => {
		const rise = 5 + n * 4;
		const run = oy - L.pipeRun;
		const path: V3[] = [
			[ox + x, oy + 1, 5],
			[ox + x, oy - 2.2, 5],
			[ox + x, oy - 2.2, 1],
			[ox + x, run, 1],
			[ox + x, run, rise],
			[ox - L.pipeReach, run, rise]
		];
		return pipe(path);
	});
	// Thin pipes cast no shadows: at this size they would only be stray slivers.
	solid(assemble(tubes), pipes, { edges: 0, cast: false });

	// --- Gears -----------------------------------------------------------------------
	type Gear = { mesh: THREE.Object3D; axis: 'y' | 'z'; speed: number; phase: number };
	const gears: Gear[] = [];
	/**
	 * A gear whose axis is the given world axis. Flat gears ('z') lie on the
	 * floor and are thin; upright ones ('y') are thick, with `at` on their front
	 * face. `speed` is in teeth per second, so meshing gears take opposite signs.
	 */
	const addGear = (teeth: number, axis: Gear['axis'], at: V3, speed: number, phase = 0) => {
		const flat = axis === 'z';
		const geometry = gearGeometry(teeth, flat ? 1.6 : 3.5, flat ? 0.5 : 0);
		// Standing up, the extrusion runs back along +y.
		if (!flat) geometry.rotateX(-Math.PI / 2);
		// Thin parts lying on the floor (flat gears, the shaft) cast no shadows:
		// theirs would only be slivers along their own edges.
		const mesh = solid(geometry, aqua, { cast: !flat });
		mesh.position.set(...at);
		gears.push({ mesh, axis, speed: (speed * Math.PI * 2) / teeth, phase });
		return mesh;
	};
	/** The phase that puts a gap of a gear where its neighbour, in `direction`, has a tooth. */
	const meshing = (teeth: number, other: number, direction: number) =>
		direction + Math.PI - Math.PI / teeth + (direction * other) / teeth;

	// Flat on the floor: a large one under the housing's left end, and a small
	// one under its front edge meshing with a medium one in front.
	const SMALL = 15;
	const MEDIUM = 40;
	const LARGE = 72;
	addGear(LARGE, 'z', [ox + 10.1, oy + 1.4, 0], SMALL);
	const sx = ox + L.length - 10.2;
	const sy = oy + 0.2;
	const direction = Math.atan2(-8.8, 1.9);
	const apart = radiusOf(SMALL) + radiusOf(MEDIUM);
	addGear(SMALL, 'z', [sx, sy, 0], 1);
	addGear(
		MEDIUM,
		'z',
		[sx + Math.cos(direction) * apart, sy + Math.sin(direction) * apart, 0],
		-1,
		meshing(MEDIUM, SMALL, direction)
	);

	// Half out of the housing's end: a thick gear with a knob on its face. Its
	// other half is inside the housing.
	const endX = ox + L.length + 0.3;
	const endY = oy + 3.5;
	const endZ = 9.65;
	addGear(MEDIUM, 'y', [endX, endY, endZ], -1);
	const knob = solid(new THREE.CylinderGeometry(1, 1, 2.5, 24), textOuter, {
		edges: 40,
		cast: false
	});
	knob.position.set(endX, endY + 0.25, endZ);

	// The pinion sits where the end gear's rim comes down: on a shaft along the
	// floor, which runs back through a cube to the large gear.
	const shaftX = ox + L.length + L.shaftOut;
	const shaftZ = endZ - Math.sqrt(apart * apart - (shaftX - endX) ** 2);
	const down = Math.atan2(shaftZ - endZ, shaftX - endX);
	const shaftLength = L.shaftFront + L.shaftBack;
	const shaft = solid(new THREE.CylinderGeometry(1, 1, shaftLength, 24), textOuter, {
		edges: 40,
		cast: false
	});
	shaft.position.set(shaftX, oy + (L.shaftBack - L.shaftFront) / 2, shaftZ);
	// An upright gear is built facing the other way from a flat one, so its
	// teeth run the opposite way round and the meshing phase is mirrored.
	addGear(
		SMALL,
		'y',
		[shaftX, endY, shaftZ],
		1,
		-down - Math.PI + Math.PI / SMALL - (down * MEDIUM) / SMALL
	);
	addGear(LARGE, 'y', [shaftX, oy + 17.2, shaftZ], LARGE / SMALL);

	const two = (n: number) => String(Math.min(n, 99)).padStart(2, '0');
	const started = Date.now();

	return {
		group,
		/** Call every frame. */
		update() {
			const now = Date.now();
			const left = Math.max(0, Math.floor((options.target - now) / 1000));
			const label =
				two(Math.floor(left / 86400)) +
				two(Math.floor(left / 3600) % 24) +
				two(Math.floor(left / 60) % 60) +
				two(left % 60);
			const seconds = (now - started) / 1000;
			slots.forEach((slot, i) => show(slot, label[i], seconds, options.reducedMotion));
			if (options.reducedMotion) return;
			// The end gear turns one tooth a second.
			for (const gear of gears) {
				gear.mesh.rotation[gear.axis] = gear.phase + gear.speed * seconds;
			}
		},
		dispose() {
			for (const g of glyphs.values()) g.dispose();
			for (const g of plates.values()) g.dispose();
		}
	};
}
