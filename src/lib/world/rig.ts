// What the menu trigger's two machines share: their own renderer, camera and
// sun, the world's materials and ink, a little block of grid cubes, and the
// framing that sizes the canvas to what they show. The gear machine on wide
// screens (machine.ts) and the lift's call panel on phones (lift-panel.ts)
// are each built on one. They have a renderer of their own because they stay
// on screen while pages and their worlds come and go.
//
// Their axes: u along the wall (to the right on screen), n out of the wall's
// face (towards the viewer), z up; a cube is CELL across. The wall faces +x,
// the right-hand faces of the world's cubes, as the tower's names do.

import * as THREE from 'three';
import { CubeField } from '#lib/scene/cubes.ts';
import { edgesGeometry } from '#lib/scene/edges.ts';
import { hullGeometry } from '#lib/scene/geometry.ts';
import { trueLimits } from '#lib/scene/true-limits.ts';
import { CELL, SCREEN_RIGHT, SCREEN_UP, VIEW_DIR, palette } from '#lib/scene/iso.ts';
import {
	families,
	hullMaterial,
	inkScaleFor,
	lineMaterial,
	sun,
	toonMaterial
} from '#lib/scene/materials.ts';

type V3 = [number, number, number];

/** A grid cube: its cell along the wall (u), out of it (n) and up (z). */
export type Cube = { u: number; n: number; z: number; color: string };

const U: V3 = [0, 1, 0];
const N: V3 = [1, 0, 0];
const O: V3 = [0, -2 * CELL, 0];
/** A point given along the wall, out of it and up, in scene units. */
export const at = (u: number, n: number, z: number): THREE.Vector3 =>
	new THREE.Vector3(
		O[0] + U[0] * u + N[0] * n,
		O[1] + U[1] * u + N[1] * n,
		O[2] + U[2] * u + N[2] * n + z
	);

export type Rig = ReturnType<typeof createRig>;

export function createRig(canvas: HTMLCanvasElement, cubeList: Cube[]) {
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

	// The world's sun, with a shadow map of its own round the cubes.
	const box = new THREE.Box3();
	for (const c of cubeList) {
		box.expandByPoint(at(c.u * CELL, c.n * CELL, c.z * CELL));
		box.expandByPoint(at((c.u + 1) * CELL, (c.n + 1) * CELL, (c.z + 1) * CELL));
	}
	const centre = box.getCenter(new THREE.Vector3());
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
	/** Flat colour the light does not shade (as the tower's tiles: aqua stays aqua in shade). */
	const flat = (color: string) => track(new THREE.MeshBasicMaterial({ color }));
	const m = {
		cube: own(toonMaterial({ grid: 'face', edgeMask: true })),
		aqua: own(toonMaterial({ color: palette.aqua })),
		white: own(toonMaterial({ color: palette.white })),
		pink: own(toonMaterial({ color: palette.pink })),
		pipe: own(toonMaterial({ text: 'pipe', color: palette.aqua, textUnit: 1.25 })),
		lines: own(lineMaterial()),
		hull: track(hullMaterial(0.1)),
		tile: flat(palette.white),
		number: flat(palette.aqua),
		ink: flat(palette.ink)
	};

	/** A part with the world's ink: edges where faces fold, and an outline round it. */
	const decorate = (mesh: THREE.Mesh, edges = true, outline = true) => {
		mesh.castShadow = true;
		mesh.receiveShadow = true;
		if (edges) mesh.add(new THREE.LineSegments(track(edgesGeometry(mesh.geometry, 30)), m.lines));
		if (outline) mesh.add(new THREE.Mesh(track(hullGeometry(mesh.geometry)), m.hull));
	};
	/** A mesh of `geometry` in `parent`, inked (see decorate). */
	const part = (
		geometry: THREE.BufferGeometry,
		material: THREE.Material,
		parent: THREE.Object3D,
		edges = true,
		outline = true
	) => {
		const mesh = new THREE.Mesh(track(geometry), material);
		decorate(mesh, edges, outline);
		parent.add(mesh);
		return mesh;
	};
	/**
	 * Stand an object on the wall: its x along the wall, its y up and its z out
	 * of the wall, its origin at [u, z] on the wall and n out of it.
	 */
	const placeOnWall = (o: THREE.Object3D, c: [number, number], n = 0) => {
		o.matrixAutoUpdate = false;
		o.matrix.makeBasis(
			new THREE.Vector3(...U),
			new THREE.Vector3(0, 0, 1),
			new THREE.Vector3(...N)
		);
		o.matrix.setPosition(at(c[0], n, c[1]));
	};

	// --- The cubes, inked as the world's are: every cube's edges, the outline whole.
	const cubes = new CubeField(m.cube, cubeList.length);
	cubes.mesh.castShadow = true;
	cubes.mesh.receiveShadow = true;
	disposables.push(cubes);
	const cells = cubeList.map((c) => {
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

	// --- Framing: the cubes, and whatever else the machine says it can show.
	let extent = { x0: 0, x1: 0, y0: 0, y1: 0 };
	/** Frame the canvas round the cubes and these points (everything a moving part can reach). */
	function frame(points: THREE.Vector3[]) {
		const pts = [...points];
		for (const c of cubeList)
			for (const du of [0, 1])
				for (const dn of [0, 1])
					for (const dz of [0, 1])
						pts.push(at((c.u + du) * CELL, (c.n + dn) * CELL, (c.z + dz) * CELL));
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
		extent = { x0: x0 - pad, x1: x1 + pad, y0: y0 - pad, y1: y1 + pad };
	}

	let ppu = 1;
	let drawn = '';
	/** Size the drawing for `ppu` CSS pixels per scene unit; returns the canvas's CSS size. */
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

	/**
	 * Draw, unless nothing it shows has changed: `state` names the machine's
	 * own pose; the sun, and the flat faces' toon steps (which ease in time
	 * after the sun crosses them), are added here.
	 */
	function render(state: string) {
		const s = sun.value;
		let steps = 0;
		for (const f of Object.values(families))
			steps = steps * 7 + f.value.x + 3 * f.value.y + 5 * f.value.z;
		const key = `${state} ${s.x.toFixed(4)} ${s.y.toFixed(4)} ${s.z.toFixed(4)} ${steps.toFixed(4)}`;
		if (key === drawn) return;
		drawn = key;
		light.position.copy(centre).addScaledVector(s, -60);
		renderer.render(scene, camera);
	}

	/** A point of the scene, in the canvas's CSS pixels. */
	const toCanvas = (p: THREE.Vector3) => ({
		x: (p.dot(right) - extent.x0) * ppu,
		y: (extent.y1 - p.dot(up)) * ppu
	});

	return {
		scene,
		m,
		track,
		decorate,
		part,
		placeOnWall,
		frame,
		resize,
		render,
		toCanvas,
		/** Draw again at the next render (a part was added or changed). */
		invalidate: () => (drawn = ''),
		dispose() {
			for (const d of disposables) d.dispose();
			renderer.dispose();
		}
	};
}

/** What the trigger asks of either machine. */
export type Actor = {
	/**
	 * Size the drawing for `ppu` CSS pixels per scene unit and the screen's
	 * pixel ratio. Returns the canvas's size in CSS pixels.
	 */
	resize(ppu: number, dpr: number): { w: number; h: number };
	/**
	 * Draw it: the crank turned `turn` radians from rest (positive:
	 * anticlockwise as seen); `pressed` for a moment as it is pressed.
	 */
	draw(pose: { turn: number; pressed: boolean }): void;
	/** Where the drive leaves it for the world's tower, in the canvas's CSS pixels. */
	hub(): { x: number; y: number };
	/**
	 * How far from its left edge (CSS pixels) it may be slid off the screen
	 * out of use and still say MENU: where its sign starts. 0: never slid.
	 */
	shownFrom(): number;
	/** The page now open (its index), for a machine that shows it. */
	setHere(i: number): void;
	dispose(): void;
};
