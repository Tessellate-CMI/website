// The menu: a lift. Every page keeps its menu at a fixed place on the grid
// (options.menu.at), where it waits subdued: a tower of the grid's own cubes
// sunk to a dais one cube high (or, on the home page, in a bunker under the
// logo's showcase), and beside it the gear that lifts it, half sunk in the
// floor. The page names are part of the tower, on its right face.
//
// Opening: the trigger's crank winds the page to that place, turns on as the
// page slows, and the gear turns the tower up out of the floor, names and
// all; whatever would stand in front of it goes down into the floor.
// Closing: the tower sinks back and the page stays where it is. Every move
// eases from rest to rest (smootherstep), and each starts before the last has
// quite finished.

import * as THREE from 'three';
import { CubeField } from '../../cubes.ts';
import { CELL, clamp01 } from '../../iso.ts';
import { toonMaterial } from '../../materials.ts';
import type { Boards } from '../boards.ts';
import type { CameraRig } from '../camera.ts';
import type { HomeStand } from '../home-stand.ts';
import type { Kit } from '../kit.ts';
import { progress, smootherstep } from '../motion.ts';
import type { Room } from '../room.ts';
import { corners, extentOf } from '../screen-shapes.ts';
import type { Terrain } from '../terrain.ts';
import type { Box, GridMenu, MenuLabel, PageWorldOptions } from '../types.ts';
import type { View } from '../view.ts';
import { buildBunker, type Bunker, type Down } from './bunker.ts';
import { clearInFront, findProps, type Prop, type StackDown } from './clearing.ts';
import { BUNKER_CLOSE, BUNKER_OPEN, GEAR, LOWER, RAISE, TRIP } from './constants.ts';
import { createParts } from './parts.ts';
import { planMenuHome, type MenuHome } from './plan.ts';
import { buildTower, type BuiltTower } from './tower.ts';

export type MenuDeps = {
	kit: Kit;
	world: THREE.Group;
	options: PageWorldOptions;
	view: View;
	camera: CameraRig;
	terrain: Terrain;
	room: Room;
	stand: HomeStand;
	boards: Boards;
	/** The page's blocks of text. */
	text: { keep: Box[] };
	/** Seconds since the world was built. */
	now(): number;
	wake(): void;
};

export type Menu = ReturnType<typeof createMenu>;

export function createMenu(deps: MenuDeps) {
	const { kit, world, options, view, camera, terrain, room, stand, boards, wake } = deps;
	const reduced = options.reducedMotion;

	// --- What the tower is made of ---
	const material = kit.track(toonMaterial({ grid: 'face', shadowless: true }));
	// (Room for the phones' covering tower, whose face fills the screen.)
	const pool = kit.track(new CubeField(material, 3200));
	world.add(pool.mesh);
	/** The light band across the tower's face, lit once it has been opened. */
	const band = material.uniforms.uBand.value as THREE.Vector2;
	// The gear stays put; the riser (the rack and the names) goes up with the tower.
	const rig = new THREE.Group();
	const riser = new THREE.Group();
	rig.add(riser);
	world.add(rig);
	const parts = createParts(kit);
	/** What never goes down for the tower. */
	const keepShown = new Set<THREE.Object3D>([
		terrain.walls.mesh,
		terrain.floorGroup,
		pool.mesh,
		rig,
		// The text's boards go down on their own (see sink).
		boards.group,
		...room.planes
	]);

	// --- Where it is, as built ---
	let home: MenuHome | null = null;
	let tower: BuiltTower | null = null;
	/** The tower's height in scene units (kept when there is no tower). */
	let towerHeight = CELL;
	let bunker: Bunker | null = null;

	// --- How far each part has moved, 0 to 1 ---
	/** How far up the tower is; at rest it shows one cube (none in the bunker). */
	let risen = 0;
	/** How far up the gear is (it sinks with a tower resting out of sight, and in the bunker). */
	let gearUp = 1;
	/** The bunker: how far the ground over it has gone down, and the floor come back round the tower. */
	let sunk = 0;
	let locked = 0;
	/** A dais: how far what stands in front has gone down. */
	let propsDown = 0;

	// --- What goes down ---
	/** Into the bunker: its own (the first `bunkerCount`), then what stands in front for one opening. */
	let downs: Down[] = [];
	let bunkerCount = 0;
	let lastSunk = -1;
	let lastLocked = -1;
	/** In front of a tower on a dais. */
	let props: Prop[] = [];
	let stacksDown: StackDown[] = [];
	let lastStacksDown = -1;

	// --- The drive ---
	let up = false;
	/** -1 lowering, 0 still, 1 raising; since drive0 (seconds). */
	let driveDir = 0;
	let drive0 = 0;
	let lastDrive = 0;
	/** Resolves the running open or close once nothing of the menu moves. */
	let settled: (() => void) | undefined;
	/** When the menu came to stand still, for the names that turn over (see flip.ts). */
	let stoodAt = Infinity;
	/** The name pointed at, and this page's. */
	let hot = -1;
	let current = -1;

	// --- The page's trip to the menu: a scroll ---
	let trip: { from: number; to: number; t0: number; dur: number } | null = null;
	let handOff: (() => void) | null = null;
	let travelling = false;
	/**
	 * The menu has the logo (and the sun with it) held facing the camera:
	 * from the moment it is called up, while the page travels to it, stands
	 * and sinks, until the pointer next moves once it is down. (Let go sooner,
	 * the pointer still resting on the trigger, now above the logo on the
	 * scrolled page, swung the sun behind the room: everything flipped into
	 * shade.)
	 */
	let holdingLogo = false;

	const plan = () => home?.plan ?? null;
	/** How far up the tower rests: one cube, or none for a covering or hidden tower. */
	const restRisen = () => {
		const p = plan();
		return p?.cover || p?.hidden ? 0 : CELL / towerHeight;
	};

	/** Take the tower down and dispose of it. */
	const clearRig = () => {
		riser.clear();
		rig.clear();
		rig.add(riser);
		parts.dispose();
		tower = null;
		// Rebuilt while the bunker is open (a page arriving through the tower
		// lays itself out again as its text settles): put what went down back
		// at rest first, or the bunker would measure the showcase where it lies
		// sunk, take that for its place, and never bring it back up. The next
		// frame sinks it again.
		for (const d of downs)
			if (d.o) {
				d.o.position.z = d.z;
				d.o.visible = true;
			}
		lastSunk = -1;
		downs = [];
		bunker = null;
	};
	kit.track({ dispose: clearRig });

	/**
	 * Phones: the lift comes to the page, not the page to the lift. The
	 * covering tower is planned at the scroll the menu was last called at,
	 * so it rises over the screen as it is, with no trip.
	 */
	let riseAt: number | null = null;

	/** Work out where the menu lives. Run at each layout pass, before the floor is built. */
	const place = () => {
		home = planMenuHome(options, view, terrain, deps.text.keep, riseAt);
		if (home?.pivot) camera.approach.pivot.copy(home.pivot);
	};

	/** Phones: plan and build the covering tower where the page is now, if it is not there. */
	const comeHere = () => {
		if (!options.menuFit || !home || Math.abs(window.scrollY - home.scroll) <= 1) return;
		riseAt = Math.round(window.scrollY);
		place();
		build();
	};

	/** The camera as it will stand at the menu's place, for measuring what is in front. */
	const fromHome = <T>(measure: () => T): T => {
		camera.place(home?.scroll ?? 0);
		const out = measure();
		camera.place();
		return out;
	};

	/** Clear the bunker's view of the tower (for one opening). */
	const clearBunkerView = (p: NonNullable<ReturnType<typeof plan>>) =>
		clearInFront(
			downs,
			bunkerCount,
			p,
			towerHeight,
			tower?.names ?? [],
			riser,
			camera,
			world,
			keepShown,
			terrain
		);

	/**
	 * A tower taller than the screen: the page stops short of its foot, so
	 * that the names, as drawn with the tower up, stand centred top to bottom.
	 */
	const centreNames = (h: MenuHome, t: BuiltTower) => {
		if (!t.names.length) return;
		const z = riser.position.z;
		riser.position.z = 0;
		riser.updateMatrixWorld(true);
		// Name by name: one box round them all would reach the top row's
		// height at the longest name's end, above anything drawn there.
		let y0 = Infinity;
		let y1 = -Infinity;
		for (const n of t.names) {
			const drawn = view.pageBox(new THREE.Box3().setFromObject(n.holder));
			y0 = Math.min(y0, drawn.y0);
			y1 = Math.max(y1, drawn.y1);
		}
		riser.position.z = z;
		riser.updateMatrixWorld(true);
		const mid = Math.round((y0 + y1) / 2 - view.height / 2);
		h.scroll = Math.max(0, Math.min(h.scroll, mid));
	};

	/** Build the tower, its rack, names and gear, at rest. Run after the floor. */
	const build = () => {
		pool.clear();
		clearRig();
		const p = plan();
		if (!p || !options.menu || !home) return;
		towerHeight = p.height * CELL;
		tower = buildTower(
			kit,
			parts,
			view,
			pool,
			riser,
			rig,
			p,
			options.menu.labels,
			options.menu.nameTone,
			{ words: options.menu.callouts ?? [], still: reduced },
			home.scroll
		);
		if (home.centreNames) centreNames(home, tower);
		if (p.bunker) {
			bunker = buildBunker(kit, parts, rig, world, terrain, stand, keepShown, p, towerHeight);
			downs = bunker.downs;
			bunkerCount = downs.length;
			// Rebuilt while the tower is up or on its way (a page arriving through
			// the tower lays itself out again as its text settles): what stands
			// in front of it goes down again, or it came back up in front of its
			// foot (the hero's screen, a page's 3D heading).
			if (up || driveDir > 0) fromHome(() => clearBunkerView(p));
		}
		if (!driveDir) {
			risen = up ? 1 : p.bunker ? 0 : restRisen();
			gearUp = up || (!p.bunker && !p.hidden) ? 1 : 0;
		}
		pose();
	};

	/** Pose the tower, rack, names and gear for how far each has moved. */
	const pose = () => {
		const p = plan();
		const m = pool.mesh.instanceMatrix.array as Float32Array;
		// In the bunker the tower waits two cubes down, so the pit shows as the
		// ground goes down into it.
		const deep = p?.bunker ? 2 * CELL : 0;
		const lift = risen * (towerHeight + deep) - deep;
		const bottom = lift - towerHeight;
		for (let n = 0; n < (tower?.cubes ?? 0); n++) {
			const z = pool.cubes[n].z + bottom;
			const o = n * 16;
			// Wholly under the floor: hidden (the floor hides what is part way),
			// unless it is in the open bunker's pit.
			const s = p?.bunker || z + CELL / 2 > 0.01 ? 1 : 0;
			m[o] = m[o + 5] = m[o + 10] = s;
			m[o + 14] = z;
		}
		pool.mesh.instanceMatrix.needsUpdate = true;
		riser.position.z = bottom;
		// The view closes in with the rise (see plan.ts).
		camera.approach.zoom = 1 + ((home?.zoom ?? 1) - 1) * clamp01(risen);
		// The cast shadows fade out as the tower rises: round the open menu
		// the stacks' shadows ran slantwise across the grid and every stepped
		// skyline cast a sawtooth. Each face keeps its own light or shade.
		// (Measured from where the tower rests, so a resting tower leaves them.)
		const rest = !p || p.bunker ? 0 : restRisen();
		kit.castShade.value = 1 - clamp01((risen - rest) / Math.max(1e-6, 1 - rest));
		// All the way down (a tower resting out of sight), the rack's top would
		// lie flush with the floor and its outline still show.
		riser.visible = !!p?.bunker || lift > 0.01;
		if (tower) {
			// The rack's teeth turn the gear: arc length on the pitch circle is the rise.
			tower.gear.rotation.x = lift / GEAR.pitchRadius + tower.gearPhase;
			tower.gearHolder.position.z = -(GEAR.pitchRadius + CELL) * (1 - gearUp);
			tower.gearHolder.visible = gearUp > 0;
		}
	};

	/** Names step out of the face: the one you point at, and a little, this page's. */
	const pushNames = (dt: number) => {
		let moving = false;
		const at = new THREE.Vector3();
		tower?.names.forEach((n, i) => {
			const want = i === hot ? 1.6 : i === current ? 0.7 : 0;
			const next = n.push + (want - n.push) * Math.min(1, dt * 14);
			const still = Math.abs(next - want) <= 0.01;
			if (!still) moving = true;
			n.push = still ? want : next;
			n.holder.matrix.setPosition(at.copy(n.base).addScaledVector(n.normal, n.push));
		});
		return moving;
	};

	/** Turn over the names with a callout. Returns true while one is turning. */
	const turnNames = (now: number) => {
		let turning = false;
		for (const n of tower?.names ?? [])
			if (n.flip?.update(now, now >= stoodAt, hot >= 0)) turning = true;
		return turning;
	};

	/** Raise or lower the tower. Returns true while anything of the menu moves. */
	const drive = (now: number) => {
		const dt = Math.min(0.05, Math.max(0, now - lastDrive));
		lastDrive = now;
		const pushing = pushNames(dt);
		if (!driveDir) return pushing;
		const t = now - drive0;
		const ease = (range: number[]) => smootherstep(progress(t, range[0], range[1]));
		const p = plan();
		if (p?.bunker) {
			if (driveDir > 0) {
				const T = BUNKER_OPEN;
				sunk = progress(t, T.sink[0], T.sink[1]);
				gearUp = ease(T.gear);
				risen = ease(T.lift);
				locked = ease(T.lock);
			} else {
				const T = BUNKER_CLOSE;
				locked = 1 - ease(T.lock);
				risen = 1 - ease(T.lift);
				gearUp = 1 - ease(T.gear);
				sunk = 1 - progress(t, T.sink[0], T.sink[1]);
			}
			pose();
			return pushing || t < (driveDir > 0 ? BUNKER_OPEN.end : BUNKER_CLOSE.end);
		}
		const rest = restRisen();
		if (driveDir > 0) {
			propsDown = ease(RAISE.props);
			risen = rest + (1 - rest) * ease(RAISE.lift);
			// Resting out of sight: the gear comes up first, to drive it.
			if (p?.hidden) gearUp = ease([0, 0.22]);
		} else {
			risen = 1 - (1 - rest) * ease(LOWER.lift);
			propsDown = 1 - ease(LOWER.props);
			if (p?.hidden) gearUp = 1 - ease([LOWER.lift[1] - 0.06, LOWER.end]);
		}
		pose();
		return pushing || t < (driveDir > 0 ? RAISE.end : LOWER.end);
	};

	const startTrip = (to: number, now: number, quick: boolean) => {
		// Phones (long pages): from further than a screen away, jump to a screen
		// short of the menu's place and glide only that last screen, instead of
		// flying the whole page past faster than the world can draw it.
		if (options.menuFit && Math.abs(to - window.scrollY) > view.height * 1.2)
			window.scrollTo(0, to + Math.sign(window.scrollY - to) * view.height);
		const from = window.scrollY;
		const d = Math.abs(to - from);
		trip =
			d < 1 || quick
				? null
				: { from, to, t0: now, dur: Math.min(TRIP.max, TRIP.min + d * TRIP.perPx) };
		if (!trip) {
			if (d >= 1) window.scrollTo(0, to);
			handOff?.();
			handOff = null;
		}
	};

	/** Carry the page to the menu. Returns true while it is on its way. */
	const travel = (now: number) => {
		if (!trip) {
			travelling = false;
			return false;
		}
		const u = clamp01((now - trip.t0) / trip.dur);
		window.scrollTo(0, trip.from + (trip.to - trip.from) * smootherstep(u));
		if (u >= TRIP.handOff && handOff) {
			handOff();
			handOff = null;
		}
		travelling = u < 1;
		if (u >= 1) trip = null;
		return u < 1;
	};

	/**
	 * Move the menu for time t (seconds). Returns true while anything of it
	 * (or the page's trip, `tripping`) is moving; once nothing is, the running
	 * open or close resolves. (Not for a name turning over: that goes on for as
	 * long as the menu stands.)
	 */
	const update = (t: number, tripping: boolean) => {
		const moving = drive(t) || tripping;
		if (settled && !moving) {
			const done = settled;
			settled = undefined;
			done();
		}
		return turnNames(t) || moving;
	};

	/** Lower (or raise) what goes down for the tower. Run after everything else has moved. */
	const sink = () => {
		const p = plan();
		for (const prop of props) {
			prop.o.visible = propsDown < 1;
			const z = prop.z - prop.drop * propsDown;
			// (The lettering is placed by its matrix, not its position.)
			if (prop.o.matrixAutoUpdate) prop.o.position.z = z;
			else prop.o.matrix.elements[14] = z;
		}
		// The text's boards go down too: the text steps back while the menu
		// stands, and the boards would be left blank. (Round the showcase, with
		// the bunker's own wave.)
		const down = p?.bunker ? sunk : propsDown;
		boards.group.position.z = -(boards.top() + CELL) * down;
		boards.group.visible = down < 1;
		// The floor's stacks in front of the tower go down with them. (Written
		// every frame while down: a cube set to grow in writes its whole matrix again.)
		if (stacksDown.length && (propsDown > 0 || propsDown !== lastStacksDown)) {
			lastStacksDown = propsDown;
			for (const d of stacksDown) {
				const m = d.pool.mesh.instanceMatrix;
				m.array[d.i * 16 + 14] = d.z - d.drop * propsDown;
				m.needsUpdate = true;
			}
		}
		if (!p?.bunker) return;
		// Open while anything of it is out of place, or the tower is up.
		const open = up || sunk > 0 || risen > 0;
		room.planes[0].visible = !open;
		if (bunker) {
			bunker.holedFloor.visible = open;
			bunker.plates.mesh.visible = open;
			bunker.pit.visible = open;
		}
		// Each thing goes down in its turn: a wave from the showcase outwards,
		// each part easing from rest to rest. (Only when it has moved: the floor
		// is a big pool to send again.)
		if (sunk === lastSunk && locked === lastLocked && !(sunk > 0 && !reduced)) return;
		lastSunk = sunk;
		lastLocked = locked;
		const touched = new Set<CubeField>();
		for (const d of downs) {
			let f = smootherstep(clamp01((sunk - d.at * 0.45) / 0.55));
			if (d.plate) f *= 1 - locked;
			if (d.o) {
				// (The logo bobs: it goes down from wherever it is this frame.)
				const z = d.o === stand.logo && !reduced ? d.o.position.z : d.z;
				d.o.position.z = z - d.drop * f;
				d.o.visible = f < 1;
			} else if (d.pool) {
				(d.pool.mesh.instanceMatrix.array as Float32Array)[d.i * 16 + 14] = d.z - d.drop * f;
				touched.add(d.pool);
			}
		}
		for (const pool of touched) pool.mesh.instanceMatrix.needsUpdate = true;
	};

	/**
	 * Run `measure` with everything the menu has sunk put back where it rests.
	 * (Notes placed by things that had sunk for the tower would move, the page
	 * lay itself out again, and the tower's clearing sink them again, round
	 * and round.)
	 */
	const atRest = <T>(measure: () => T): T => {
		const moved: [THREE.Object3D, number][] = [];
		for (const d of downs)
			if (d.o && d.o.position.z !== d.z) {
				moved.push([d.o, d.o.position.z]);
				d.o.position.z = d.z;
			}
		for (const p of props)
			if (p.o.matrixAutoUpdate && p.o.position.z !== p.z) {
				moved.push([p.o, p.o.position.z]);
				p.o.position.z = p.z;
			}
		const out = measure();
		for (const [o, z] of moved) o.position.z = z;
		return out;
	};

	/** Resolves once nothing of the menu moves. */
	const settle = () =>
		new Promise<void>((resolve) => {
			settled?.();
			settled = resolve;
			wake();
		});

	/**
	 * Where each name is on screen, for the links laid over them: its box,
	 * and the plate's own slanted outline (the boxes of names that run up the
	 * face overlap the row above, so pointing needs the outline).
	 */
	const nameLabels = (): MenuLabel[] =>
		(tower?.names ?? []).map((n) => {
			n.holder.updateMatrixWorld(true);
			const b = new THREE.Box3().setFromObject(n.holder);
			// The plate lies on the right face (+x) or the left one (-y); take its
			// side towards the viewer.
			const onRight = b.max.x - b.min.x < b.max.y - b.min.y;
			const face = onRight
				? [
						[b.max.x, b.min.y, b.min.z],
						[b.max.x, b.max.y, b.min.z],
						[b.max.x, b.max.y, b.max.z],
						[b.max.x, b.min.y, b.max.z]
					]
				: [
						[b.min.x, b.min.y, b.min.z],
						[b.max.x, b.min.y, b.min.z],
						[b.max.x, b.min.y, b.max.z],
						[b.min.x, b.min.y, b.max.z]
					];
			const quad = face.map(([x, y, z]) => {
				const p = camera.toScreen(x, y, z);
				return [p.x, p.y] as [number, number];
			});
			const extent = extentOf(corners(b).map((c) => camera.toScreen(c.x, c.y, c.z)));
			return { ...extent, quad };
		});

	const api: GridMenu = {
		approach(quick = reduced) {
			holdingLogo = true;
			comeHere();
			// Resolves when the trip is most of the way: the trigger is worked as
			// the page slows, not after it has stopped.
			const near = new Promise<void>((resolve) => (handOff = resolve));
			startTrip(home?.scroll ?? 0, deps.now(), quick);
			wake();
			return near;
		},
		async open(quick = reduced) {
			holdingLogo = true;
			comeHere();
			if (Math.abs(window.scrollY - (home?.scroll ?? 0)) > 1 && !trip) await api.approach(quick);
			const p = plan();
			if (!p) return { labels: [] };
			// What is in front of the tower, seen from the menu's place: the page
			// may still be on its way there (the crank takes over as it slows), or
			// have jumped there this moment (arriving through the tower), before
			// the camera has followed.
			fromHome(() => {
				if (!p.bunker) {
					({ props, stacksDown } = findProps(
						p,
						towerHeight,
						camera,
						world,
						keepShown,
						terrain,
						room,
						stand
					));
					lastStacksDown = -1;
				} else clearBunkerView(p);
			});
			const now = deps.now();
			drive0 = quick ? now - 1000 : now;
			driveDir = 1;
			up = true;
			band.set(1, 0);
			await settle();
			stoodAt = deps.now();
			return { labels: nameLabels() };
		},
		close(quick = reduced) {
			if (!up) return Promise.resolve();
			const now = deps.now();
			hot = -1;
			drive0 = quick ? now - 1000 : now;
			driveDir = -1;
			// (The page stays where it is: no trip back.)
			return settle().then(() => {
				driveDir = 0;
				propsDown = 0;
				sink();
				props = [];
				stacksDown = [];
				up = false;
				stoodAt = Infinity;
				wake();
			});
		},
		setHover(row) {
			hot = row;
			wake();
		},
		setCurrent(i) {
			current = i;
			wake();
		},
		// The trigger's gear meshes with this one tooth for tooth. Counted from
		// the tower at rest, so the trigger rests as it was drawn.
		teeth: () => ((risen - (plan()?.bunker ? 0 : restRisen())) * towerHeight) / GEAR.tooth,
		travelling: () => travelling
	};

	return {
		api,
		place,
		build,
		travel,
		update,
		sink,
		atRest,
		/** Whether the tower is up (or going up or down). */
		isUp: () => up,
		/** Whether the logo should face the camera, the menu being in use. */
		holdsLogo: () => holdingLogo || up || driveDir !== 0,
		/** The pointer moved: let the logo go, if the menu is done with it. */
		pointerMoved() {
			if (holdingLogo && !up && driveDir === 0 && !trip) holdingLogo = false;
		}
	};
}
