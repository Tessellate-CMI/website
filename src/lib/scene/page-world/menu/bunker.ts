// The bunker the home page's menu tower rises out of, where the logo's
// showcase stands (on the other pages, the same spot). Opening, the ground
// over it goes down into it in a wave from the showcase outwards; a floor
// with a hole in it and a pink pit show round it while it is open.

import * as THREE from 'three';
import { CubeField } from '../../cubes.ts';
import { edgesGeometry } from '../../edges.ts';
import { CELL, palette } from '../../iso.ts';
import { HALO_HEIGHT, MANTLE_TOP, ROOM_EXTENT, STAND } from '../constants.ts';
import type { HomeStand } from '../home-stand.ts';
import type { Kit } from '../kit.ts';
import type { Terrain } from '../terrain.ts';
import { BUNKER_FRONT, GEAR } from './constants.ts';
import type { Parts } from './parts.ts';
import type { TowerPlan } from './plan.ts';
import { cellMiddle, rackCell } from './tower.ts';

/** How far the showcase goes down: out of sight under the floor. */
export const SHOWCASE_DROP = MANTLE_TOP + HALO_HEIGHT + CELL;

/**
 * Something that goes down into the floor while the menu stands: a cube in a
 * pool (`pool`, its index `i`) or a thing (`o`), from height z by `drop`, at
 * its turn `at` (0 first, 1 last).
 */
export type Down = {
	/** A floor plate over the bunker: it comes back up round the tower's foot. */
	plate?: boolean;
	pool?: CubeField;
	i: number;
	o?: THREE.Object3D;
	z: number;
	drop: number;
	at: number;
};

/** The middle of the showcase, in cells along i and j. */
const SHOWCASE_MIDDLE = (STAND.from + STAND.to) / 2;

/**
 * When the wave reaches world point (x, y): 0 at the showcase's middle, 1 at
 * distance `far` cells.
 */
export const waveAt = (x: number, y: number, far: number) =>
	Math.min(1, Math.hypot(x / CELL - SHOWCASE_MIDDLE, -y / CELL - SHOWCASE_MIDDLE) / far);

export type Bunker = {
	/** What goes down into it (the rest of a menu's `downs` are added per opening). */
	downs: Down[];
	/** The floor's plates over it. */
	plates: CubeField;
	/** The floor with the hole in it, shown while it is open. */
	holedFloor: THREE.Object3D;
	/** Its walls and floor, seen from inside. */
	pit: THREE.Object3D;
};

export function buildBunker(
	kit: Kit,
	parts: Parts,
	rig: THREE.Object3D,
	world: THREE.Group,
	terrain: Terrain,
	stand: HomeStand,
	/** What never goes down (the terrain's pools, the tower, the room, the boards). */
	keepShown: Set<THREE.Object3D>,
	plan: TowerPlan,
	towerHeight: number
): Bunker {
	const { i: ci, j: cj, depth, width } = plan;
	// The bunker: the tower's footprint and forward of it, so whatever stands
	// in front of the tower goes down too.
	const i0 = ci - depth;
	const j0 = cj - width;
	const i1 = ci + BUNKER_FRONT.i;
	const j1 = cj + BUNKER_FRONT.j;
	const inBunker = (i: number, j: number) => i >= i0 && i < i1 && j >= j0 && j < j1;
	const inTower = (i: number, j: number) => i >= i0 && i < ci && j >= j0 && j < cj;
	// The gear's slot, in front of the rack: no plate there.
	const slotJ = cj + Math.ceil((2 * GEAR.pitchRadius + 2) / CELL);
	const slotI = rackCell(plan);
	const inSlot = (i: number, j: number) => i >= slotI - 1 && i <= slotI && j >= cj && j <= slotJ;
	const isStand = (i: number, j: number) =>
		i >= STAND.from && i < STAND.to && j >= STAND.from && j < STAND.to;
	// When each cell goes: from the showcase's middle outwards.
	const far = Math.hypot(
		Math.max(i1 - SHOWCASE_MIDDLE, SHOWCASE_MIDDLE - i0),
		Math.max(j1 - SHOWCASE_MIDDLE, SHOWCASE_MIDDLE - j0)
	);
	const when = (x: number, y: number) => waveAt(x, y, far);

	const downs: Down[] = [];
	// The terrain's cubes in the bunker.
	for (const pool of [...terrain.floorStrips, ...terrain.propPools.map((p) => p.pool)])
		pool.cubes.forEach((c, n) => {
			const i = Math.floor(c.x / CELL);
			const j = Math.floor(-c.y / CELL);
			if (!inBunker(i, j)) return;
			const stand = isStand(i, j);
			downs.push({
				pool,
				i: n,
				z: c.z,
				drop: stand ? SHOWCASE_DROP : (terrain.stackAt(i, j) + 1) * CELL,
				at: stand ? 0 : when(c.x, c.y)
			});
		});

	// The floor over the bunker: a plate on each cell, flush with the floor
	// (unseen at rest: on bare floor it is the floor, in a stack it is inside
	// it). It goes down with the rest and, once the tower is up, comes back to
	// close the floor round its foot.
	const plates = parts.keep(
		new CubeField(
			kit.materials.cube,
			512,
			new THREE.BoxGeometry(CELL, CELL, 1).translate(0, 0, -0.49)
		)
	);
	rig.add(plates.mesh);
	for (let i = i0; i < i1; i++)
		for (let j = j0; j < j1; j++) {
			if (inTower(i, j) || inSlot(i, j)) continue;
			const n = plates.add(cellMiddle(i), -cellMiddle(j), 0, palette.aqua);
			if (n < 0) continue;
			plates.animate(n, 1, 0, 0);
			downs.push({
				pool: plates,
				i: n,
				z: 0,
				drop: 2 * CELL,
				at: when(cellMiddle(i), -cellMiddle(j)),
				plate: true
			});
		}

	// The showcase and its feed pipes go first; anything else standing in the
	// bunker goes in its turn.
	for (const o of stand.showcase)
		downs.push({ i: 0, o, z: o.position.z, drop: SHOWCASE_DROP, at: 0 });
	for (const o of stand.feedPipes)
		downs.push({ i: 0, o, z: o.position.z, drop: 3 * CELL, at: 0.15 });
	const bb = new THREE.Box3();
	const centre = new THREE.Vector3();
	const tooBig = () =>
		bb.max.x - bb.min.x > (i1 - i0) * CELL || bb.max.y - bb.min.y > (j1 - j0) * CELL;
	// Things on the floor, and the pieces of groups too big to go as a whole
	// (the clock's group holds its panel, tank and vats).
	const things: THREE.Object3D[] = [];
	for (const o of world.children) {
		if (keepShown.has(o) || stand.showcase.includes(o) || stand.feedPipes.includes(o)) continue;
		if (terrain.isProp(o)) continue;
		bb.setFromObject(o);
		if (bb.isEmpty()) continue;
		if (tooBig() && o.children.length) things.push(...o.children);
		else things.push(o);
	}
	for (const o of things) {
		bb.setFromObject(o);
		if (bb.isEmpty() || tooBig()) continue;
		bb.getCenter(centre);
		if (!inBunker(Math.floor(centre.x / CELL), Math.floor(-centre.y / CELL))) continue;
		downs.push({
			i: 0,
			o,
			z: o.position.z,
			drop: bb.max.z - Math.min(0, bb.min.z) + CELL,
			at: when(centre.x, centre.y)
		});
	}

	// The floor with the hole in it, shown while the bunker is open.
	const shape = new THREE.Shape();
	const E = ROOM_EXTENT;
	shape.moveTo(-E, E).lineTo(E, E).lineTo(E, -E).lineTo(-E, -E).closePath();
	const hole = new THREE.Path();
	hole
		.moveTo(i0 * CELL, -j0 * CELL)
		.lineTo(i0 * CELL, -j1 * CELL)
		.lineTo(i1 * CELL, -j1 * CELL)
		.lineTo(i1 * CELL, -j0 * CELL)
		.closePath();
	shape.holes.push(hole);
	const holedFloor = new THREE.Mesh(parts.keep(new THREE.ShapeGeometry(shape)), kit.materials.room);
	holedFloor.receiveShadow = true;
	holedFloor.visible = false;
	rig.add(holedFloor);

	// The pit: its walls and floor, seen from inside.
	const pitDepth = Math.max(towerHeight, SHOWCASE_DROP) + 3 * CELL;
	const w = (i1 - i0) * CELL;
	const h = (j1 - j0) * CELL;
	const pitGeo = parts.keep(new THREE.BoxGeometry(w, h, pitDepth));
	const pitMat = parts.keep(
		new THREE.MeshBasicMaterial({ color: palette.pink, side: THREE.BackSide })
	);
	const pit = new THREE.Mesh(pitGeo, pitMat);
	pit.position.set(i0 * CELL + w / 2, -j0 * CELL - h / 2, -pitDepth / 2);
	pit.add(new THREE.LineSegments(parts.keep(edgesGeometry(pitGeo)), kit.lines));
	pit.visible = false;
	rig.add(pit);

	return { downs, plates, holedFloor, pit };
}
