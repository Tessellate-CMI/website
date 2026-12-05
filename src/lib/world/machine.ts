// The menu trigger's machine, drawn in 3D by the world's own means: grid
// cubes with the world's line work, the toon materials, ink edges and
// outlines, lit by the world's sun (the shared `sun`, so it turns with the
// home page's logo like everything else). It has a renderer of its own, as it
// stays on screen while pages and their worlds come and go.
//
// A wall of aqua grid cubes stands at the back of a base of white ones. On the
// wall turns the owner's large gear (the clock's "Spur Gear" design, built in
// tools/models/build.py) with a crank on its axle; it drives a small gear half
// sunk in a slot in the base, as the menu's lift gear is half sunk in the
// floor. That small gear passes the drive on to the world (its hub is the
// menu's origin).

import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { CubeField } from '#lib/scene/cubes.ts';
import { edgesGeometry } from '#lib/scene/edges.ts';
import { trackLoad } from '#lib/scene/loading.ts';
import { trueLimits } from '#lib/scene/true-limits.ts';
import { hullGeometry } from '#lib/scene/geometry.ts';
import { CELL, SCREEN_RIGHT, SCREEN_UP, VIEW_DIR, palette, pinkRamp } from '#lib/scene/iso.ts';
import {
	families,
	hullMaterial,
	inkScaleFor,
	lineMaterial,
	sun,
	toonMaterial
} from '#lib/scene/materials.ts';

type V3 = [number, number, number];

const MODEL_URL = new URL('../assets/models/trigger.glb', import.meta.url).href;

/** Teeth on the crank's gear and on the gear it drives (tools/models/build.py). */
export const TEETH = { big: 24, small: 12 };
/** The gears' module: their circular pitch (GEAR_PITCH in build.py) over pi. */
const MODULE = 1.28 / Math.PI;
const GEAR_TH = 2;

// The machine's own axes: u along the wall (to the right on screen), n out
// of the wall's face (towards the viewer), z up; a cube is CELL across. The
// wall faces +x, the right-hand faces of the world's cubes, so the crank's
// grip sticks out to the right, the side that shows while the machine is
// tucked half off the screen's left edge.
const U: V3 = [0, 1, 0];
const N: V3 = [1, 0, 0];
const O: V3 = [0, -2 * CELL, 0];
const at = (u: number, n: number, z: number): THREE.Vector3 =>
	new THREE.Vector3(
		O[0] + U[0] * u + N[0] * n,
		O[1] + U[1] * u + N[1] * n,
		O[2] + U[2] * u + N[2] * n + z
	);

/** The base (two cubes square, one high) and the wall on its back row (two by two). */
const CUBES: { u: number; n: number; z: number; color: string }[] = [];
for (let u = 0; u < 2; u++) {
	for (let n = 0; n < 2; n++) CUBES.push({ u, n, z: -1, color: palette.white });
	for (let z = 0; z < 2; z++) CUBES.push({ u, n: 0, z, color: palette.aqua });
}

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

export type Machine = {
	/**
	 * Size the drawing for `ppu` CSS pixels per scene unit and the screen's
	 * pixel ratio. Returns the canvas's size in CSS pixels.
	 */
	resize(ppu: number, dpr: number): { w: number; h: number };
	/** Draw it with the crank turned `turn` radians from rest (positive: anticlockwise as seen). */
	draw(turn: number): void;
	/** The small gear's hub, the drive's way out, in the canvas's CSS pixels. */
	hub(): { x: number; y: number };
	dispose(): void;
};

export function createMachine(canvas: HTMLCanvasElement): Machine {
	trueLimits(canvas);
	const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
	renderer.setClearColor(0x000000, 0);
	renderer.shadowMap.enabled = true;
	renderer.shadowMap.type = THREE.PCFShadowMap;
	const scene = new THREE.Scene();
	const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 400);
	camera.up.set(0, 0, 1);
	const view = new THREE.Vector3(...VIEW_DIR);
	const right = new THREE.Vector3(...SCREEN_RIGHT);
	const up = new THREE.Vector3(...SCREEN_UP);
	camera.position.copy(view).multiplyScalar(-200);
	camera.lookAt(0, 0, 0);

	// The world's sun, with a shadow map of its own round the machine.
	const centre = at(CELL, CELL, CELL / 2);
	const light = new THREE.DirectionalLight(0xffffff, 1);
	light.castShadow = true;
	light.shadow.mapSize.set(1024, 1024);
	light.shadow.bias = 0;
	light.shadow.normalBias = 0.04;
	Object.assign(light.shadow.camera, {
		left: -18,
		right: 18,
		top: 18,
		bottom: -18,
		near: 1,
		far: 120
	});
	light.target.position.copy(centre);
	scene.add(light, light.target);

	const disposables: { dispose(): void }[] = [];
	const track = <T extends { dispose(): void }>(x: T): T => {
		disposables.push(x);
		return x;
	};
	// Its own scale for the patterns and the ink: it is drawn at its own size,
	// not the world's.
	const upp = { value: 1 };
	const ink = { value: 1 };
	const noHeights = {
		value: track(new THREE.DataTexture(new Uint8Array(1), 1, 1, THREE.RedFormat))
	};
	const own = <T extends THREE.ShaderMaterial>(m: T) => {
		if (m.uniforms.uUnitsPerPixel) m.uniforms.uUnitsPerPixel = upp;
		if (m.uniforms.uInkScale) m.uniforms.uInkScale = ink;
		if (m.uniforms.uHeights) {
			m.uniforms.uHeights = noHeights;
			m.uniforms.uHeightsSize = { value: 1 };
		}
		return track(m);
	};
	const m = {
		cube: own(toonMaterial({ grid: 'face', edgeMask: true })),
		aqua: own(toonMaterial({ color: palette.aqua })),
		white: own(toonMaterial({ color: palette.white })),
		pink: own(toonMaterial({ color: palette.pink })),
		pipe: own(toonMaterial({ text: 'pipe', color: palette.aqua, textUnit: 1.25 })),
		lines: own(lineMaterial()),
		hull: track(hullMaterial(0.1))
	};
	const slotMaterial = track(new THREE.MeshBasicMaterial({ color: pinkRamp[0] }));

	/** A part with the world's ink: edges where faces fold, and an outline. */
	const decorate = (mesh: THREE.Mesh) => {
		mesh.castShadow = true;
		mesh.receiveShadow = true;
		mesh.add(new THREE.LineSegments(track(edgesGeometry(mesh.geometry, 30)), m.lines));
		mesh.add(new THREE.Mesh(track(hullGeometry(mesh.geometry)), m.hull));
	};

	// --- The cubes, inked as the world's are: every cube's edges, the outline whole.
	const cubes = new CubeField(m.cube, CUBES.length);
	cubes.mesh.castShadow = true;
	cubes.mesh.receiveShadow = true;
	disposables.push(cubes);
	const cells = CUBES.map((c) => {
		const p = at((c.u + 0.5) * CELL, (c.n + 0.5) * CELL, (c.z + 0.5) * CELL);
		cubes.animate(cubes.add(p.x, p.y, p.z, c.color), 1, 0, 0);
		return [Math.floor(p.x / CELL), Math.floor(-p.y / CELL), Math.floor(p.z / CELL)] as V3;
	});
	{
		// (As page-world/edge-masks.ts: faces looking along +i, +j and +k, cells
		// (x, -y, z) / CELL; bit 4f + e draws edge e of face f, bit 12 + 4f + e
		// draws its whole stroke.)
		const key = (c: V3) => c.join(',');
		const filled = new Set(cells.map(key));
		const solid = (c: V3) => filled.has(key(c));
		const NORMAL: V3[] = [
			[1, 0, 0],
			[0, 1, 0],
			[0, 0, 1]
		];
		const EDGES: V3[][] = [
			[
				[0, 1, 0],
				[0, -1, 0],
				[0, 0, -1],
				[0, 0, 1]
			],
			[
				[-1, 0, 0],
				[1, 0, 0],
				[0, 0, -1],
				[0, 0, 1]
			],
			[
				[-1, 0, 0],
				[1, 0, 0],
				[0, 1, 0],
				[0, -1, 0]
			]
		];
		const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
		cells.forEach((c, i) => {
			let mask = 0;
			NORMAL.forEach((nrm, f) => {
				if (solid(add(c, nrm))) return;
				EDGES[f].forEach((d, e) => {
					const bit = 1 << (f * 4 + e);
					const next = add(c, d);
					mask |= bit;
					if (!solid(next) && d[0] + d[1] + d[2] < 0) mask |= bit << 12;
				});
			});
			cubes.edges.array[i] = mask;
		});
		cubes.edges.needsUpdate = true;
	}
	scene.add(cubes.mesh);

	// --- The slot the small gear turns in, along the base's top.
	{
		const half = TIP.small + 0.3;
		const a = at(SMALL_AT[0] - half, PLANE - 0.3, 0.02);
		const b = at(SMALL_AT[0] + half, PLANE + GEAR_TH + 0.3, 0.02);
		const g = new THREE.PlaneGeometry(Math.abs(b.x - a.x), Math.abs(b.y - a.y));
		g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, 0.02);
		const slot = new THREE.Mesh(track(g), slotMaterial);
		slot.add(new THREE.LineSegments(track(edgesGeometry(g)), m.lines));
		scene.add(slot);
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
	/** Stand an object on the wall's plane: its z out of the wall, its x along it. */
	const placeOnWall = (o: THREE.Object3D, c: [number, number], n = 0) => {
		o.matrixAutoUpdate = false;
		o.matrix.makeBasis(
			new THREE.Vector3(...U),
			new THREE.Vector3(0, 0, 1),
			new THREE.Vector3(...N)
		);
		o.matrix.setPosition(at(c[0], n, c[1]));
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
			drawn = '';
		},
		() => {
			// No model: the wall and base still show, and the trigger still works.
		}
	);

	// --- Framing: everything it can show, whichever way the crank points.
	const extent = (() => {
		const pts: THREE.Vector3[] = [];
		for (const c of CUBES)
			for (const du of [0, 1])
				for (const dn of [0, 1])
					for (const dz of [0, 1])
						pts.push(at((c.u + du) * CELL, (c.n + dn) * CELL, (c.z + dz) * CELL));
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
		let x0 = Infinity;
		let x1 = -Infinity;
		let y0 = Infinity;
		let y1 = -Infinity;
		for (const p of pts) {
			const x = p.dot(right);
			const y = p.dot(up);
			x0 = Math.min(x0, x);
			x1 = Math.max(x1, x);
			y0 = Math.min(y0, y);
			y1 = Math.max(y1, y);
		}
		// Room for the outlines.
		const pad = 0.6;
		return { x0: x0 - pad, x1: x1 + pad, y0: y0 - pad, y1: y1 + pad };
	})();

	let ppu = 1;
	let drawn = '';
	function resize(p: number, dpr: number) {
		ppu = p;
		const w = Math.ceil((extent.x1 - extent.x0) * ppu);
		const h = Math.ceil((extent.y1 - extent.y0) * ppu);
		camera.left = extent.x0;
		camera.right = extent.x0 + w / ppu;
		camera.top = extent.y1;
		camera.bottom = extent.y1 - h / ppu;
		camera.updateProjectionMatrix();
		renderer.setPixelRatio(dpr);
		renderer.setSize(w, h, false);
		upp.value = 1 / (ppu * dpr);
		ink.value = inkScaleFor(ppu * dpr);
		m.hull.uniforms.uWidth.value = 0.8 / ppu;
		drawn = '';
		return { w, h };
	}

	function draw(turn: number) {
		const s = sun.value;
		// (The flat faces' toon steps ease in time after the sun crosses them.)
		let steps = 0;
		for (const f of Object.values(families))
			steps = steps * 7 + f.value.x + 3 * f.value.y + 5 * f.value.z;
		const key = `${turn.toFixed(4)} ${s.x.toFixed(4)} ${s.y.toFixed(4)} ${s.z.toFixed(4)} ${steps.toFixed(4)}`;
		if (key === drawn) return;
		drawn = key;
		// A tooth of the large gear points at the small one at rest, and the
		// small one's gap faces it, so they mesh as they turn.
		turning.big.rotation.z = TOWARDS + turn;
		turning.crank.rotation.z = REST + turn;
		turning.small.rotation.z =
			TOWARDS + Math.PI + Math.PI / TEETH.small - (turn * TEETH.big) / TEETH.small;
		light.position.copy(centre).addScaledVector(s, -60);
		renderer.render(scene, camera);
	}

	function hub() {
		const p = at(SMALL_AT[0], PLANE + GEAR_TH / 2, SMALL_AT[1]);
		return { x: (p.dot(right) - extent.x0) * ppu, y: (extent.y1 - p.dot(up)) * ppu };
	}

	return {
		resize,
		draw,
		hub,
		dispose() {
			for (const d of disposables) d.dispose();
			renderer.dispose();
		}
	};
}
