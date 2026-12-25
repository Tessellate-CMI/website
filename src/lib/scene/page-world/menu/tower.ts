// Building the menu tower at rest: a block of the grid's own cubes, the rack
// up its left face's far end, the page names on its right face, and the gear
// that lifts it, half sunk in the floor in front of the rack.

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { MODULE, gearGeometry } from '../../clockwork.ts';
import type { CubeField } from '../../cubes.ts';
import { edgesGeometry } from '../../edges.ts';
import { CELL, Z_ON_SCREEN, palette } from '../../iso.ts';
import { SCREEN_UP_V } from '../constants.ts';
import type { Kit } from '../kit.ts';
import { corners } from '../screen-shapes.ts';
import type { View } from '../view.ts';
import { GEAR } from './constants.ts';
import { buildNameTiles, type Callouts, type Name } from './name-tiles.ts';
import type { Parts } from './parts.ts';
import type { TowerPlan } from './plan.ts';

/** The middle of cell n along any axis. */
export const cellMiddle = (n: number) => n * CELL + 3;

/**
 * The cell the rack runs up: the left face's far end, or one cell in from it
 * in the logo's bunker, where the far end is drawn against TESSE's T and the
 * rack's teeth would read as a dotted line down the letter.
 */
export const rackCell = (plan: TowerPlan) => plan.i - plan.depth + (plan.bunker ? 1 : 0);

export type BuiltTower = {
	/** How many of the pool's cubes are the tower's. */
	cubes: number;
	/** Its height, in scene units. */
	height: number;
	names: Name[];
	gear: THREE.Object3D;
	/** What holds the gear (it sinks into the floor with it). */
	gearHolder: THREE.Object3D;
	/** The gear's turn with the tower down (a gap at the mesh point whenever a tooth of the rack is). */
	gearPhase: number;
};

/**
 * Build the tower in `pool` (its cubes), `riser` (what rises with it: the
 * rack and the names) and `rig` (what stays put: the gear).
 */
export function buildTower(
	kit: Kit,
	parts: Parts,
	view: View,
	pool: CubeField,
	riser: THREE.Object3D,
	rig: THREE.Object3D,
	plan: TowerPlan,
	labels: string[],
	nameTone: string | undefined,
	callouts: Callouts,
	homeScroll: number
): BuiltTower {
	const { i: ci, j: cj, depth, width, height: H } = plan;
	const height = H * CELL;
	// Only what can be seen from outside: the two faces in sight and the top.
	for (let i = ci - depth; i < ci; i++)
		for (let j = cj - width; j < cj; j++)
			for (let k = 0; k < H; k++) {
				if (i !== ci - 1 && j !== cj - 1 && k !== H - 1) continue;
				pool.add(cellMiddle(i), -cellMiddle(j), cellMiddle(k), palette.aqua);
			}
	const cubes = pool.cubes.length;

	// The rack, up the left face's far end.
	const vy = -cj * CELL;
	const rackX = cellMiddle(rackCell(plan));
	const root = 0.6;
	const toothDepth = 2.25 * MODULE * GEAR.scale;
	const pieces: THREE.BufferGeometry[] = [];
	const strip = new THREE.BoxGeometry(GEAR.thickness, root, height);
	strip.translate(rackX, vy - root / 2, height / 2);
	pieces.push(strip);
	for (let z = GEAR.tooth / 2; z < height - GEAR.tooth / 4; z += GEAR.tooth) {
		const tooth = new THREE.BoxGeometry(GEAR.thickness, toothDepth, GEAR.tooth * 0.48);
		tooth.translate(rackX, vy - root - toothDepth / 2, z);
		pieces.push(tooth);
	}
	parts.part(mergeGeometries(pieces)!, kit.materials.white, riser);
	for (const p of pieces) p.dispose();

	const names = buildNameTiles(parts, riser, labels, plan, height, nameTone, callouts);
	if (plan.cover) centreNames(names, view, homeScroll);

	// The gear, half sunk in front of the rack.
	const pitchY = vy - root - 1.25 * MODULE * GEAR.scale;
	const s = GEAR.scale;
	const gearGeo = gearGeometry(GEAR.teeth, GEAR.thickness / s, 0.9 / s)
		.translate(0, 0, -GEAR.thickness / s / 2)
		.scale(s, s, s)
		.rotateY(Math.PI / 2);
	const gearHolder = new THREE.Group();
	gearHolder.position.set(rackX, pitchY - GEAR.pitchRadius, 0);
	rig.add(gearHolder);
	const gear = parts.part(gearGeo, kit.materials.aqua, gearHolder);
	const axleGeo = new THREE.CylinderGeometry(0.75, 0.75, GEAR.thickness + 2.4, 20).rotateZ(
		Math.PI / 2
	);
	const axle = new THREE.Mesh(parts.keep(axleGeo), kit.materials.pipe);
	axle.add(new THREE.LineSegments(parts.keep(edgesGeometry(axleGeo, 30)), kit.lines));
	gear.add(axle);
	const step = (Math.PI * 2) / GEAR.teeth;
	const gearPhase = Math.PI / 2 + step - height / GEAR.pitchRadius;

	return { cubes, height, names, gear, gearHolder, gearPhase };
}

/**
 * Phones' covering tower: centre the names, as drawn, top to bottom on the
 * screen at the menu's place. Short names rise less than long ones on the
 * slant, so the block is placed by what is there; all rows move together, so
 * the columns stay aligned.
 */
function centreNames(names: Name[], view: View, homeScroll: number) {
	if (!names.length) return;
	const box = new THREE.Box3();
	for (const n of names)
		// (The holders' matrices are set by hand; their children sit at identity.)
		n.holder.traverse((o) => {
			const g = (o as THREE.Mesh).geometry;
			if (!g) return;
			g.computeBoundingBox();
			box.union(g.boundingBox!.clone().applyMatrix4(n.holder.matrix));
		});
	const eye = view.centerAt(homeScroll);
	let top = Infinity;
	let bottom = -Infinity;
	for (const c of corners(box)) {
		const y = view.height / 2 - c.sub(eye).dot(SCREEN_UP_V) / view.unitsPerPixel;
		top = Math.min(top, y);
		bottom = Math.max(bottom, y);
	}
	const dz = (((top + bottom) / 2 - view.height / 2) * view.unitsPerPixel) / Z_ON_SCREEN;
	for (const n of names) {
		n.base.z += dz;
		n.holder.matrix.setPosition(n.base);
	}
}
