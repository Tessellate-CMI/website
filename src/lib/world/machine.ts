// The menu trigger's machine on wide screens, drawn in 3D by the world's own
// means (rig.ts): grid cubes with the world's line work, the toon materials,
// ink edges and outlines, lit by the world's sun (so it turns with the home
// page's logo like everything else).
//
// A wall of aqua grid cubes stands at the back of a base of white ones. On the
// wall turns the owner's large gear (the clock's "Spur Gear" design, built in
// tools/models/build.py) with a crank on its axle; it drives a small gear half
// sunk in a slot in the base, as the menu's lift gear is half sunk in the
// floor. That small gear passes the drive on to the world (its hub is the
// menu's origin). The base's front says MENU on split-flap tiles, as the
// tower's names are written.

import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { edgesGeometry } from '#lib/scene/edges.ts';
import { trackLoad } from '#lib/scene/loading.ts';
import { CELL, palette, pinkRamp } from '#lib/scene/iso.ts';
import { TILES } from '#lib/scene/page-world/menu/constants.ts';
import { flapWord } from './flap-tiles.ts';
import { at, createRig, type Actor, type Cube } from './rig.ts';

const MODEL_URL = new URL('../assets/models/trigger.glb', import.meta.url).href;

/** Teeth on the crank's gear and on the gear it drives (tools/models/build.py). */
export const TEETH = { big: 24, small: 12 };
/** The gears' module: their circular pitch (GEAR_PITCH in build.py) over pi. */
const MODULE = 1.28 / Math.PI;
const GEAR_TH = 2;

/** The base (two cubes along the wall, two deep, one high) and the wall on its back row (two by two). */
const BASE = 2;
const CUBES: Cube[] = [];
for (let u = 0; u < BASE; u++)
	for (let n = 0; n < 2; n++) CUBES.push({ u, n, z: -1, color: palette.white });
for (let u = 0; u < 2; u++)
	for (let z = 0; z < 2; z++) CUBES.push({ u, n: 0, z, color: palette.aqua });

/** The gears' back faces, a little in front of the wall. */
const PLANE = CELL + 0.35;
/** The large gear's axle [u, z] on the wall; the small one's, on the base's top. */
const BIG_AT: [number, number] = [5.2, 6.5];
const DIST = (MODULE * (TEETH.big + TEETH.small)) / 2;
const SMALL_AT: [number, number] = [BIG_AT[0] + Math.sqrt(DIST ** 2 - BIG_AT[1] ** 2), 0];
/** From the large gear towards the small one, in the gears' plane. */
const TOWARDS = Math.atan2(SMALL_AT[1] - BIG_AT[1], SMALL_AT[0] - BIG_AT[0]);
const TIP = { big: MODULE * (TEETH.big / 2 + 1), small: MODULE * (TEETH.small / 2 + 1) };
/** The crank (CRANK in build.py): its arm's length and the grip's reach out of its plane. */
const CRANK = { arm: 4.4, reach: 1.13 + 2.9, end: 0.72 };
/** Where the crank points at rest, from the axle: up and to the right. */
const REST = (35 * Math.PI) / 180;
const SHAFT_R = 0.6;
/**
 * MENU on the base's front: the tiles as tall as the tower's, narrower so the
 * four fit along the base with a margin each end.
 */
const SIGN = { h: TILES.row * CELL, margin: 0.6, gap: 0.4 };
const SIGN_W = (BASE * CELL - 2 * SIGN.margin - 3 * SIGN.gap) / 4;

export function createMachine(canvas: HTMLCanvasElement): Actor {
	const rig = createRig(canvas, CUBES);
	const { scene, m, track, decorate, placeOnWall } = rig;

	// --- The slot the small gear turns in, along the base's top.
	{
		const half = TIP.small + 0.3;
		const a = at(SMALL_AT[0] - half, PLANE - 0.3, 0.02);
		const b = at(SMALL_AT[0] + half, PLANE + GEAR_TH + 0.3, 0.02);
		const g = new THREE.PlaneGeometry(Math.abs(b.x - a.x), Math.abs(b.y - a.y));
		g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, 0.02);
		const slot = new THREE.Mesh(
			track(g),
			track(new THREE.MeshBasicMaterial({ color: pinkRamp[0] }))
		);
		slot.add(new THREE.LineSegments(track(edgesGeometry(g)), m.lines));
		scene.add(slot);
	}

	// --- MENU, on flap tiles standing out of the base's front, centred along it.
	let signFrom = 0;
	{
		const { holder, length } = flapWord(rig, 'MENU', SIGN.h, SIGN_W, SIGN.gap);
		signFrom = (BASE * CELL - length) / 2;
		placeOnWall(holder, [signFrom, -CELL / 2], 2 * CELL + TILES.out);
		scene.add(holder);
	}

	// --- Axles, from the wall out through each gear.
	const shaft = (c: [number, number], out: number, cap = false) => {
		const g = new THREE.CylinderGeometry(SHAFT_R, SHAFT_R, out - CELL + 0.1, 24)
			.rotateX(Math.PI / 2)
			.translate(0, 0, (out + CELL - 0.1) / 2);
		const mesh = new THREE.Mesh(track(g), m.pipe);
		decorate(mesh);
		placeOnWall(mesh, c);
		scene.add(mesh);
		if (!cap) return;
		// A collar holding the gear on.
		const cg = new THREE.CylinderGeometry(0.95, 0.95, 0.45, 32)
			.rotateX(Math.PI / 2)
			.translate(0, 0, out - 0.225);
		const collar = new THREE.Mesh(track(cg), m.white);
		decorate(collar);
		placeOnWall(collar, c);
		scene.add(collar);
	};
	shaft(BIG_AT, PLANE + GEAR_TH + 0.3);
	shaft(SMALL_AT, PLANE + GEAR_TH + 0.5, true);

	// --- The moving parts, from the model.
	const turning = {
		big: new THREE.Group(),
		small: new THREE.Group(),
		crank: new THREE.Group()
	};
	for (const [g, c, n] of [
		[turning.big, BIG_AT, PLANE],
		[turning.small, SMALL_AT, PLANE],
		[turning.crank, BIG_AT, PLANE + GEAR_TH + 0.05]
	] as [THREE.Group, [number, number], number][]) {
		const holder = new THREE.Group();
		placeOnWall(holder, c, n);
		holder.add(g);
		scene.add(holder);
	}
	const byName: Record<string, THREE.Material> = {
		aqua: m.aqua,
		white: m.white,
		pink: m.pink,
		pipe: m.pipe
	};
	trackLoad(new GLTFLoader().loadAsync(MODEL_URL)).then(
		(gltf) => {
			const model = gltf.scene;
			const meshes: THREE.Mesh[] = [];
			model.traverse((o) => (o as THREE.Mesh).isMesh && meshes.push(o as THREE.Mesh));
			for (const mesh of meshes) {
				track(mesh.geometry);
				const swap = (mt: THREE.Material) => {
					mt.dispose();
					return byName[mt.name] ?? m.white;
				};
				mesh.material = Array.isArray(mesh.material)
					? mesh.material.map(swap)
					: swap(mesh.material);
				decorate(mesh);
			}
			for (const [name, g] of [
				['gear-big', turning.big],
				['gear-small', turning.small],
				['crank', turning.crank]
			] as const) {
				const part = model.getObjectByName(name);
				if (part) g.add(part);
			}
			rig.invalidate();
		},
		() => {
			// No model: the wall and base still show, and the trigger still works.
		}
	);

	// --- Framing: everything it can show, whichever way the crank points.
	{
		const pts: THREE.Vector3[] = [];
		const reach = CRANK.arm + CRANK.end;
		for (let k = 0; k < 48; k++) {
			const t = (k / 48) * Math.PI * 2;
			for (const [c, r] of [
				[BIG_AT, Math.max(TIP.big, reach)],
				[SMALL_AT, TIP.small]
			] as [[number, number], number][])
				pts.push(at(c[0] + Math.cos(t) * r, PLANE + GEAR_TH, c[1] + Math.sin(t) * r));
			pts.push(
				at(
					BIG_AT[0] + Math.cos(t) * reach,
					PLANE + GEAR_TH + CRANK.reach + 0.2,
					BIG_AT[1] + Math.sin(t) * reach
				)
			);
		}
		// The sign's tiles stand out of the base's front.
		pts.push(at(0, 2 * CELL + TILES.out + 0.2, -CELL), at(BASE * CELL, 2 * CELL + TILES.out, 0));
		rig.frame(pts);
	}

	return {
		resize: rig.resize,
		draw({ turn }) {
			// A tooth of the large gear points at the small one at rest, and the
			// small one's gap faces it, so they mesh as they turn.
			turning.big.rotation.z = TOWARDS + turn;
			turning.crank.rotation.z = REST + turn;
			turning.small.rotation.z =
				TOWARDS + Math.PI + Math.PI / TEETH.small - (turn * TEETH.big) / TEETH.small;
			rig.render(turn.toFixed(4));
		},
		hub: () => rig.toCanvas(at(SMALL_AT[0], PLANE + GEAR_TH / 2, SMALL_AT[1])),
		// The sign's tiles' back left edge, the leftmost of them on screen.
		shownFrom: () => rig.toCanvas(at(signFrom, 2 * CELL, 0)).x,
		setHere() {
			// It shows no page.
		},
		dispose: rig.dispose
	};
}
