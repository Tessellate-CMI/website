// The home page's showcase, as in the key art: the fest's logo floating over
// a stand in a halo, the machines piped to the stand (a tank and a hopper),
// and the 2027 lettered on the wall behind LLATE.

import * as THREE from 'three';
import { textGeometry } from '../geometry.ts';
import { assemble, hopper, pipe, pipes, tank } from '../factory.ts';
import { CELL } from '../iso.ts';
import { haloMaterial } from '../materials.ts';
import {
	CORNER,
	HALO_HEIGHT,
	HALO_RADIUS,
	LOGO_HOVER,
	LOGO_REST,
	LOGO_SCALE,
	MANTLE_TOP,
	PIPE_GAP,
	PIPE_Z,
	STAND,
	STAND_CENTER,
	TEXT_SCALE_Y,
	YEAR_DEPTH,
	YEAR_RIGHT,
	YEAR_SIZE,
	YEAR_WIDTH
} from './constants.ts';
import { turnLogo, type Kit } from './kit.ts';
import { heroShiftOf, portraitOf } from './portrait.ts';
import type { Room } from './room.ts';
import type { Terrain } from './terrain.ts';
import type { PageWorldOptions } from './types.ts';

export type HomeStand = ReturnType<typeof createHomeStand>;

/** The middle of cell n, in scene units. */
const cellMiddle = (n: number) => CELL * (n + 0.5);

export function createHomeStand(
	kit: Kit,
	world: THREE.Group,
	options: PageWorldOptions,
	terrain: Terrain,
	room: Room
) {
	const shift = heroShiftOf(options);
	const portrait = portraitOf(options);
	const { materials } = kit;

	/**
	 * The stand, its machines and the clock, as one piece: phones move it to
	 * stand under the portrait title; elsewhere it stays at the origin. (Every
	 * page has it; only the home page fills it.)
	 */
	const group = new THREE.Group();
	group.position.set(shift.i * CELL, -shift.j * CELL, 0);
	world.add(group);
	group.updateMatrixWorld(true);
	/** Fix floor cells' heights, in the stand's own cells. */
	const fix = (i0: number, i1: number, j0: number, j1: number, h: number, color?: string) =>
		terrain.fix(i0 + shift.i, i1 + shift.i, j0 + shift.j, j1 + shift.j, h, color);

	const logo = new THREE.Group();
	/** The logo's showcase (its mantle, halo and the logo), which the menu's bunker lowers away. */
	const showcase: THREE.Object3D[] = [];
	/** The pipes that feed the stand, which withdraw into the floor with it. */
	const feedPipes: THREE.Object3D[] = [];
	if (!options.hero) return { group, fix, logo, showcase, feedPipes };

	// --- The stand, and the machines piped to it ---
	const plateEdge = STAND_CENTER + 14;
	fix(STAND.from, STAND.to - 1, STAND.from, STAND.to - 1, 1);
	/** The lane the pipes run along, both ways out of the stand. */
	const LANE = STAND.from + 2;
	const feedPipe = (piece: THREE.BufferGeometry) =>
		feedPipes.push(kit.solid(piece, materials.pipe, group, { edges: 0, cast: false }));
	// A causeway along i to the tank.
	fix(STAND.to, 20, LANE, LANE, 1);
	fix(21, 23, LANE - 1, LANE + 1, 1);
	kit.solid(
		assemble(tank([cellMiddle(22), -cellMiddle(LANE), CELL], 7.5, 16)),
		materials.kit,
		group
	);
	feedPipe(
		assemble(
			pipes(
				[
					[plateEdge - 1, -cellMiddle(LANE), PIPE_Z],
					[cellMiddle(22) - 6, -cellMiddle(LANE), PIPE_Z]
				],
				[0, PIPE_GAP, 0]
			)
		)
	);
	// A causeway along j to the hopper.
	fix(LANE, LANE, STAND.to, 18, 1);
	fix(LANE - 1, LANE + 1, 17, 21, 1);
	kit.solid(assemble(hopper([cellMiddle(LANE), -cellMiddle(20), CELL])), materials.kit, group);
	feedPipe(
		assemble([
			pipe([
				[cellMiddle(LANE), -plateEdge + 1, PIPE_Z],
				[cellMiddle(LANE), -cellMiddle(20) + 1, PIPE_Z]
			])
		])
	);

	// --- The mantle on top of the stand: a square plate, then two stepped drums ---
	const disc = (radius: number, h: number) =>
		new THREE.CylinderGeometry(radius, radius, h, 64).rotateX(Math.PI / 2);
	const tiers: [THREE.BufferGeometry, THREE.Material, number][] = [
		[new THREE.BoxGeometry(28, 28, 3), materials.aqua, CELL + 1.5],
		[disc(13.2, 2.5), materials.pink, CELL + 4.25],
		[disc(12.2, 1.5), materials.aqua, CELL + 6.25]
	];
	for (const [geometry, material, z] of tiers) {
		const tier = kit.solid(geometry, material, group, { edges: 40 });
		tier.position.set(STAND_CENTER, -STAND_CENTER, z);
		showcase.push(tier);
	}

	// --- The halo, and the logo floating in it ---
	const halo = new THREE.Mesh(
		kit.track(
			new THREE.CylinderGeometry(HALO_RADIUS, HALO_RADIUS, HALO_HEIGHT, 64, 1, true).rotateX(
				Math.PI / 2
			)
		),
		kit.track(haloMaterial(HALO_HEIGHT))
	);
	halo.position.set(STAND_CENTER, -STAND_CENTER, MANTLE_TOP + HALO_HEIGHT / 2);
	halo.renderOrder = 2;
	group.add(halo);
	showcase.push(halo, logo);
	logo.position.set(STAND_CENTER, -STAND_CENTER, LOGO_HOVER);
	logo.scale.setScalar(LOGO_SCALE);
	turnLogo(logo, LOGO_REST);
	group.add(logo);
	logo.add(kit.logoMesh());

	// --- The 2027, lying flat against the wall cubes behind LLATE, a body only ---
	const year = kit.solid(
		textGeometry('2027', 'regular', YEAR_SIZE, YEAR_SIZE, YEAR_DEPTH),
		materials.textOuter,
		world,
		{ cast: false }
	);
	year.matrixAutoUpdate = false;
	year.matrix
		.makeBasis(new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, -1, 0))
		// Portrait: over TESSE's flat T and E at the start of its row (its round S
		// stands where LLATE's flat T does on wide screens, and pushed through).
		.setPosition(
			portrait ? CORNER + 1 : YEAR_RIGHT - YEAR_WIDTH,
			-CELL - YEAR_DEPTH,
			0.75 * TEXT_SCALE_Y + 0.5
		);
	room.guard(year);
	room.wordYear.set(portrait ? room.wallWords[0] : room.titleWord, year);

	return { group, fix, logo, showcase, feedPipes };
}
