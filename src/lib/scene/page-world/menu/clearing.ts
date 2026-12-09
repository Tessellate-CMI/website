// Clearing the view of the menu tower: whatever would be drawn in front of
// it as it stands (its faces and its names) goes down into the floor while
// it is up, and comes back after.

import * as THREE from 'three';
import type { CubeField } from '../../cubes.ts';
import { CELL } from '../../iso.ts';
import type { CameraRig } from '../camera.ts';
import { VIEW } from '../constants.ts';
import type { HomeStand } from '../home-stand.ts';
import type { Room } from '../room.ts';
import {
	boxHidesPoint,
	boxesOverlap,
	convexHull,
	corners,
	extentOf,
	polygonsOverlap,
	type Point
} from '../screen-shapes.ts';
import type { Terrain } from '../terrain.ts';
import { waveAt, type Down } from './bunker.ts';
import { GEAR } from './constants.ts';
import type { Name } from './name-tiles.ts';
import type { TowerPlan } from './plan.ts';

/** A thing that goes down while a tower on a dais stands: from height z by `drop`. */
export type Prop = { o: THREE.Object3D; z: number; drop: number };
/** A floor cube that goes down with the props: its index in the floor's pool. */
export type StackDown = { pool: CubeField; i: number; z: number; drop: number };

type Screen = Pick<CameraRig, 'toScreen'>;

/** A box's extent on screen now. */
const shot = (camera: Screen, b: THREE.Box3) =>
	extentOf(corners(b).map((c) => camera.toScreen(c.x, c.y, c.z)));

/**
 * A box's outline on screen now: the hull of its corners. (Its extent,
 * `shot`, takes in the empty corners of a box drawn as a hexagon, enough to
 * send the logo's showcase down beside the tower without covering it.)
 */
const outline = (camera: Screen, b: THREE.Box3): Point[] =>
	convexHull(
		corners(b).map((c) => {
			const p = camera.toScreen(c.x, c.y, c.z);
			return [p.x, p.y];
		})
	);

/** The tower's block, standing. */
const towerBox = (plan: TowerPlan, height: number) =>
	new THREE.Box3(
		new THREE.Vector3((plan.i - plan.depth) * CELL, -plan.j * CELL, 0),
		new THREE.Vector3(plan.i * CELL, -(plan.j - plan.width) * CELL, height)
	);

/** Whether something reaching from minX (along x) and maxY (along y) is in front of the tower. */
const inFront = (plan: TowerPlan, minX: number, maxY: number) =>
	minX >= plan.i * CELL - 1 || -maxY >= plan.j * CELL - 1;

/**
 * For the bunker: add to `downs` whatever stands in front of the tower on
 * screen as it will stand (its faces and its names), outside the bunker too,
 * to go down with the bunker's wave and come back with it. `downs` keeps its
 * first `bunkerCount` (the bunker's own); the rest are replaced.
 */
export function clearInFront(
	downs: Down[],
	bunkerCount: number,
	plan: TowerPlan,
	towerHeight: number,
	names: Name[],
	riser: THREE.Object3D,
	camera: Screen,
	world: THREE.Group,
	keepShown: Set<THREE.Object3D>,
	terrain: Terrain
) {
	downs.length = bunkerCount;
	// The tower as it will stand, on screen.
	const z0 = riser.position.z;
	riser.position.z = 0;
	riser.updateMatrixWorld(true);
	const area = shot(camera, towerBox(plan, towerHeight));
	for (const n of names) {
		const r = shot(camera, new THREE.Box3().setFromObject(n.holder));
		area.x0 = Math.min(area.x0, r.x0);
		area.x1 = Math.max(area.x1, r.x1);
		area.y0 = Math.min(area.y0, r.y0);
		area.y1 = Math.max(area.y1, r.y1);
	}
	riser.position.z = z0;
	riser.updateMatrixWorld(true);

	const already = new Set(downs.map((d) => d.o ?? `${d.pool?.mesh.uuid}:${d.i}`));
	const bb = new THREE.Box3();
	const centre = new THREE.Vector3();
	const when = (x: number, y: number) => waveAt(x, y, plan.depth + plan.width);
	const things: THREE.Object3D[] = [];
	for (const o of world.children) {
		if (keepShown.has(o) || terrain.isProp(o)) continue;
		if (o.children.length && o.type === 'Group') things.push(...o.children);
		else things.push(o);
	}
	// (The list grows as groups reaching round the corner are opened up.)
	for (let n = 0; n < things.length; n++) {
		const o = things[n];
		if (already.has(o) || !o.visible) continue;
		bb.setFromObject(o);
		if (bb.isEmpty() || !boxesOverlap(shot(camera, bb), area)) continue;
		if (!inFront(plan, bb.min.x, bb.max.y)) {
			// A group reaching round the tower's corner (the clock's machines:
			// its screen, tank and vats): its pieces in front go on their own.
			if (o.type === 'Group') things.push(...o.children);
			continue;
		}
		bb.getCenter(centre);
		downs.push({
			i: 0,
			o,
			z: o.position.z,
			drop: bb.max.z - Math.min(0, bb.min.z) + CELL,
			at: when(centre.x, centre.y)
		});
	}
	// The floor's stacks in front of it.
	for (const pool of [...terrain.floorStrips, ...terrain.propPools.map((p) => p.pool)])
		pool.cubes.forEach((c, n) => {
			if (already.has(`${pool.mesh.uuid}:${n}`) || !inFront(plan, c.x - 3, c.y + 3)) return;
			const cube = new THREE.Box3(
				new THREE.Vector3(c.x - 3, c.y - 3, c.z - 3),
				new THREE.Vector3(c.x + 3, c.y + 3, c.z + 3)
			);
			if (!boxesOverlap(shot(camera, cube), area)) return;
			const i = Math.floor(c.x / CELL);
			const j = Math.floor(-c.y / CELL);
			downs.push({
				pool,
				i: n,
				z: c.z,
				drop: (terrain.stackAt(i, j) + 1) * CELL,
				at: when(c.x, c.y)
			});
		});
}

/**
 * For a tower on a dais: what stands in front of it on screen, to go down
 * while it is up. Each thing goes down whole; the floor's stacks one by one.
 */
export function findProps(
	plan: TowerPlan,
	towerHeight: number,
	camera: Screen,
	world: THREE.Group,
	keepShown: Set<THREE.Object3D>,
	terrain: Terrain,
	room: Room,
	stand: HomeStand
): { props: Prop[]; stacksDown: StackDown[] } {
	const props: Prop[] = [];
	const { i: ci, j: cj, depth, width } = plan;
	// The tower as it will stand, its names and its gear, on screen.
	const whole = new THREE.Box3(
		new THREE.Vector3((ci - depth) * CELL, -cj * CELL - GEAR.pitchRadius * 2, 0),
		new THREE.Vector3(ci * CELL + 2 * CELL, -(cj - width) * CELL, towerHeight)
	);
	const wholeExtent = shot(camera, whole);
	const wholeOutline = outline(camera, whole);
	/** Whether a box is drawn over the tower (its extent first: cheaper). */
	const covers = (b: THREE.Box3) => {
		const s = shot(camera, b);
		if (
			s.x1 < wholeExtent.x0 ||
			s.x0 > wholeExtent.x1 ||
			s.y1 < wholeExtent.y0 ||
			s.y0 > wholeExtent.y1
		)
			return false;
		return polygonsOverlap(outline(camera, b), wholeOutline);
	};
	// Nearness to the viewer, who looks along +x, -y: x - y.
	const towerBack = (ci - depth) * CELL + (cj - width) * CELL;
	const bb = new THREE.Box3();
	const part = new THREE.Box3();

	// What stands about, each thing going down whole. The stand's group holds
	// things apart (the showcase with its feed pipes, the screen, the tank,
	// the hopper, the clock's corner): each goes on its own. (The words on the
	// walls go by the line of sight, below.)
	const units: THREE.Object3D[][] = [];
	const standUnits = new Set<THREE.Object3D[]>();
	const words = new Set([...room.wallWords, ...room.wordYear.values()]);
	for (const o of world.children) {
		if (keepShown.has(o) || words.has(o) || terrain.isProp(o)) continue;
		if (o !== stand.group) {
			units.push([o]);
			continue;
		}
		const together = [...stand.showcase, ...stand.feedPipes];
		const own = [together, ...o.children.filter((c) => !together.includes(c)).map((c) => [c])];
		for (const u of own) standUnits.add(u);
		units.push(...own);
	}
	for (const unit of units) {
		const shown = unit.filter((o) => o.visible);
		bb.makeEmpty();
		for (const o of shown) bb.expandByObject(o);
		if (bb.isEmpty() || !covers(bb)) continue;
		// Only what lies wholly nearer than the tower's back; or for the stand's
		// things, any of it (the clock's corner reaches round behind a tower
		// standing over it on a narrow window, and was left in front of its
		// foot).
		const near = standUnits.has(unit) ? bb.max.x - bb.min.y : bb.min.x - bb.max.y;
		if (near < towerBack) continue;
		for (const o of shown) {
			part.setFromObject(o);
			props.push({
				o,
				z: o.matrixAutoUpdate ? o.position.z : o.matrix.elements[14],
				drop: part.max.z - Math.min(0, part.min.z) + CELL
			});
		}
	}

	// The page's name (and on the home page TESSE) on the wall, behind the
	// tower: down too, if the tower (grown on a narrow window, or in front of
	// TESSE on the home page) would stand in front of any of it, that is on
	// the line of sight from some point of the lettering. (Left standing, a
	// word cut off by the tower reads as a clash, the rack's teeth running
	// down a letter.)
	const tower = towerBox(plan, towerHeight);
	for (const word of room.wallWords) {
		if (!wordHiddenBy(word, tower)) continue;
		// (The 2027 goes with the word it lies by: left on the wall alone, it read as stray.)
		for (const o of [word, room.wordYear.get(word)]) {
			if (!o) continue;
			bb.setFromObject(o);
			props.push({ o, z: o.matrix.elements[14], drop: bb.max.z + CELL });
		}
	}

	// And the floor's stacks in front of it, beyond its right face (+x) or its
	// left one (-y), that would cover its faces or names on screen.
	const stacksDown: StackDown[] = [];
	for (const pool of terrain.floorStrips)
		pool.cubes.forEach((c, n) => {
			if (!inFront(plan, c.x - 3, c.y + 3)) return;
			part.min.set(c.x - 3, c.y - 3, c.z - 3);
			part.max.set(c.x + 3, c.y + 3, c.z + 3);
			if (!covers(part)) return;
			const i = Math.floor(c.x / CELL);
			const j = Math.floor(-c.y / CELL);
			stacksDown.push({ pool, i: n, z: c.z, drop: (terrain.stackAt(i, j) + 1) * CELL });
		});
	return { props, stacksDown };
}

/**
 * Whether more than a sliver of a word on the wall is hidden behind the
 * tower. (A sliver of it behind the tower's corner is no matter: a share of
 * its length. Counted by its points instead, a word whose hidden letters
 * were straight (MERCH's M and E) and whose others were round passed for a
 * sliver with a third of it gone.)
 */
function wordHiddenBy(word: THREE.Object3D, tower: THREE.Box3) {
	word.updateMatrixWorld(true);
	// Along the word, as it reads.
	const along = new THREE.Vector3().setFromMatrixColumn(word.matrixWorld, 0).normalize();
	const v = new THREE.Vector3();
	let lo = Infinity;
	let hi = -Infinity;
	let hiddenLo = Infinity;
	let hiddenHi = -Infinity;
	word.traverse((n) => {
		const mesh = n as THREE.Mesh;
		if (!mesh.isMesh) return;
		const pos = mesh.geometry.getAttribute('position');
		for (let k = 0; k < pos.count; k += 3) {
			v.fromBufferAttribute(pos, k).applyMatrix4(mesh.matrixWorld);
			const s = v.dot(along);
			lo = Math.min(lo, s);
			hi = Math.max(hi, s);
			if (!boxHidesPoint(tower.min, tower.max, v, VIEW)) continue;
			hiddenLo = Math.min(hiddenLo, s);
			hiddenHi = Math.max(hiddenHi, s);
		}
	});
	return hiddenHi - hiddenLo > (hi - lo) * 0.08;
}
