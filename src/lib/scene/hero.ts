import * as THREE from 'three';
import { CLOCK_LAYOUT, createClockwork } from './clockwork.ts';
import { CubeField } from './cubes.ts';
import { hullGeometry, logoGeometry, quadGeometry, textGeometry } from './geometry.ts';
import { assemble, chimney, hopper, panel, pipe, pipes, tank, vats, type V3 } from './factory.ts';
import {
	CELL,
	SCREEN_RIGHT,
	SCREEN_UP,
	VIEW_DIR,
	Z_ON_SCREEN,
	clamp01,
	easeOutBack,
	hash,
	noise,
	palette
} from './iso.ts';
import {
	clock,
	haloMaterial,
	heights,
	heightsSize,
	hullMaterial,
	lineMaterial,
	sun,
	toonMaterial,
	zoom
} from './materials.ts';
import { stage, type MenuDriver, type MenuPlacement } from './stage.ts';

export type HeroHandle = { destroy(): void };

// The point the camera looks at and how much of the scene is in view. The view
// is fitted to the lettering: at ordinary window shapes the two words span
// nearly the full width, as in the key art.
const CENTER = new THREE.Vector3(32.2, -38.8, 12);
const VIEW_WIDTH = 140;
const MIN_VIEW_HEIGHT = 78;

// Lettering, with the proportions of the text objects in the Blender file
// (scaled by 1.25 and snapped to the cube lattice). The fronts stand 3.5 cubes
// out from the walls, the backs sit flush against one layer of wall cubes, and
// the tops are level with the top of the third cube.
const TEXT_ZOOM = 1.25;
const CORNER = 21;
const TEXT_SCALE_X = 18.72 * TEXT_ZOOM;
const TEXT_SCALE_Y = 24;
const TEXT_DEPTH = 15;
const TEXT_TOP = 0.75 * TEXT_SCALE_Y;
// The two words meet in an inside corner, like the walls behind them: the
// last E of TESSE ends on the plane of LLATE's fronts, and the first L starts
// on the plane of TESSE's fronts, so no letter hides another. (In glyph units
// TESSE is 3.195 wide up to the E's right edge, and the L's stem starts at
// 0.05.)
const TESSE_START = 3.195 * TEXT_SCALE_X;
const LLATE_START = 0.05 * TEXT_SCALE_X;
// In the file every word is two objects: a body ("Text Outer") and a second
// copy with the "Text Front" material that stands slightly proud of it and is
// nudged sideways and down, which reads as a bevelled face plate. These are
// the plates' offsets from their bodies in Blender units: along the text, up,
// and out of the front, plus the plate's height relative to the body's.
const PLATE = {
	TESSE: { along: 0.1, up: -0.11, out: 0.248, height: 1 },
	LLATE: { along: -0.211, up: -0.154, out: 0.181, height: 19.518 / 19.736 }
};
// 2027 stands on top of LLATE with its back flat against the wall cubes, its
// right edge just past the right edge of the final E (which ends at x = 92.5).
const YEAR_SIZE = 12.5;
const YEAR_DEPTH = 2.25;
const YEAR_RIGHT = 96;
const YEAR_WIDTH = 2.306 * YEAR_SIZE;

// The logo's stand: a block of cubes (cells FROM..TO on both axes) with a
// stepped mantle on top. The logo hovers over its centre inside a halo.
const STAND = { from: 8, to: 13 };
const STAND_CENTER = (CELL * (STAND.from + STAND.to)) / 2;
const MANTLE_TOP = CELL + 7;
const LOGO_SCALE = 6;
const LOGO_HOVER = MANTLE_TOP + 1.55 * LOGO_SCALE + 2;
// The logo's corners sweep a circle of radius 1.645 * LOGO_SCALE as it turns;
// the halo is wider than that.
const HALO_RADIUS = 11.4;
const HALO_HEIGHT = 30;

// The countdown clock stands on a bare stretch of floor (cells I0..I1 by
// J0..J1) about one screen further down the page. X and Y are the front left
// corner of its housing; its pipes turn along the middle of floor row 24.
const CLOCK = { x: 102, y: -133, i0: 12, i1: 33, j0: 16, j1: 30 };
/**
 * The cubes the clock's pipes and shaft run into: [i, j, height]. The stack
 * the pipes end in, the single cube behind the pinion, and the stack at the
 * far end of the shaft.
 */
const CLOCK_STACKS = [
	[11, 24, 3],
	[29, 20, 1],
	[29, 15, 2]
] as const;

// Three pipes, one above the other, run along both walls. This is the middle
// one's row and height, and how far out from the wall they are.
const GALLERY_ROW = 6;
const GALLERY_Z = CELL * (GALLERY_ROW + 0.5);
const GALLERY_OUT = 14;
const GALLERY_STEP = 4;

// Height of the menu block's top face, in cubes. High enough that its side
// faces reach the bottom of the screen without going below the floor.
const MENU_CUBES = 27;
const MENU_TOP = MENU_CUBES * CELL;

const view = new THREE.Vector3(...VIEW_DIR);
const right = new THREE.Vector3(...SCREEN_RIGHT);
const up = new THREE.Vector3(...SCREEN_UP);

/** Two octaves of noise: broad plateaus with smaller steps on top. */
function relief(a: number, b: number, seed: number): number {
	return noise(a * 0.1, b * 0.1, seed) * 0.8 + noise(a * 0.3, b * 0.3, seed + 1) * 0.2;
}

/** Floor cells that must stay empty: under the lettering, around the stand, under the clock. */
function floorReserved(i: number, j: number): boolean {
	if (i <= 3 && j <= 16) return true;
	if (j <= 3 && i <= 16) return true;
	// A one-cell moat around the stand, so it reads as a stage.
	if (i >= STAND.from - 1 && i <= STAND.to && j >= STAND.from - 1 && j <= STAND.to) return true;
	if (i >= CLOCK.i0 && i <= CLOCK.i1 && j >= CLOCK.j0 && j <= CLOCK.j1) return true;
	return false;
}

/** Whether the lettering fills this floor cell (up to three cubes high). */
function letterCell(i: number, j: number): boolean {
	return (i >= 1 && i <= 3 && j >= 3 && j <= 15) || (i >= 3 && i <= 15 && j >= 1 && j <= 3);
}

// The two words as boxes [x0, x1, y0, y1], face plates included. Both stand on
// the floor and are TEXT_TOP high.
const LETTER_BOXES = [
	[CELL, CORNER + 0.4, -CORNER - TESSE_START, -CORNER + 0.2],
	[CORNER - 0.4, CORNER - LLATE_START + 3.157 * TEXT_SCALE_X, -CORNER - 0.3, -CELL]
];

/**
 * Whether a cube here would hide any part of the lettering from the camera,
 * which looks along (-1, 1, -1): true if some point of a letter box, moved
 * towards the camera, lands inside the cube.
 */
function hidesLettering(i: number, j: number, k: number): boolean {
	if (k <= 2 && letterCell(i, j)) return true;
	const z0 = CELL * k;
	for (const [x0, x1, y0, y1] of LETTER_BOXES) {
		// Distances t for which cube - box contains t * (1, -1, 1), per axis.
		const lo = Math.max(0, CELL * i - x1, y0 + CELL * j, z0 - TEXT_TOP);
		const hi = Math.min(CELL * (i + 1) - x0, y1 + CELL * (j + 1), z0 + CELL);
		if (hi - lo > 0.01) return true;
	}
	return false;
}

/**
 * Height of the cube stack on a floor cell. The whole floor is stepped. In
 * front of the lettering and the stand, stacks may only be as tall as their
 * distance allows without hiding them from the camera (see hidesLettering).
 */
function floorHeight(i: number, j: number): number {
	if (floorReserved(i, j)) return 0;
	const r = relief(i, j, 3);
	const bump = hash(i, j, 9);
	let h = Math.floor(Math.max(0, r - 0.3) * 12);
	if (bump < 0.03) h += 2;
	else if (bump < 0.1) h += 1;
	else if (bump > 0.94) h -= 1;
	h = Math.min(Math.max(h, 0), 6);
	while (h > 0 && hidesLettering(i, j, h - 1)) h--;
	// The same in front of the stand.
	if (Math.abs(i - j) < 8 && Math.max(i, j) > STAND.to) h = Math.min(h, Math.max(i, j) - STAND.to);
	// Leave room for the pipes that run along the walls.
	if (i === 2 || j === 2) h = Math.min(h, GALLERY_ROW - 1);
	return h;
}

/**
 * How many cubes stick out of a wall cell (a = along the wall, k = height).
 * Wall cubes are behind everything else as the camera sees it, so they can be
 * deep without hiding anything; the limits below only keep them from running
 * into the lettering, the 2027 and the pipes.
 */
function wallDepth(a: number, k: number, onRight: boolean): number {
	const seed = onRight ? 7 : 5;
	const r = relief(a, k, seed);
	const bump = hash(a, k, seed + 2);
	const span = 16;
	// Behind the lettering: one layer, flush with the backs of the letters, with gaps.
	if (a <= span && k <= 2) return r > 0.4 || bump < 0.2 ? 1 : 0;
	// A flat patch for the 2027.
	if (onRight && a >= 10 && a <= 16 && (k === 3 || k === 4)) return 1;
	let p = Math.floor(Math.max(0, r - 0.3) * 11);
	if (bump < 0.03) p += 2;
	else if (bump < 0.1) p += 1;
	else if (bump > 0.94) p -= 1;
	p = Math.min(Math.max(p, 0), 5);
	// Just above the lettering, step back gradually so its tops stay clear.
	if (a <= span && k <= 4) p = Math.min(p, k - 2);
	// Next to the 2027, stay clear of the camera's view of it.
	if (onRight && a >= 17 && a <= 19 && k >= 3 && k <= 7) p = Math.min(p, 2);
	if (Math.abs(k - GALLERY_ROW) <= 1) p = Math.min(p, 2);
	return p;
}

/** The room's aqua, with pink in patches. */
function cubeColor(i: number, j: number, k: number): string {
	const patch = noise(i * 0.19 + k * 0.23, j * 0.19 - k * 0.17, 11);
	return patch > 0.68 ? palette.pink : palette.aqua;
}

export function createHero(
	canvas: HTMLCanvasElement,
	options: { reducedMotion: boolean; menuRows: number; countdownTo: number }
): HeroHandle {
	const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
	renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
	renderer.shadowMap.enabled = true;
	renderer.shadowMap.type = THREE.PCFShadowMap;

	const scene = new THREE.Scene();
	scene.background = new THREE.Color(palette.aqua);

	const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 1500);
	camera.up.set(0, 0, 1);

	// One fixed sun. Its direction and strength live in iso.ts / materials.ts;
	// this light only exists to produce the shadow map.
	const light = new THREE.DirectionalLight(0xffffff, 1);
	light.castShadow = true;
	light.shadow.mapSize.set(4096, 4096);
	// Shadow hinting tuned by hand by the owner (bias was -0.0015). Do not
	// change these two values, or the map size, without asking.
	light.shadow.bias = 0;
	light.shadow.normalBias = 0.06;
	scene.add(light, light.target);

	const disposables: { dispose(): void }[] = [];
	const track = <T extends { dispose(): void }>(x: T): T => {
		disposables.push(x);
		return x;
	};

	// --- Room: three large planes with the grid drawn in the shader -----------
	const EXTENT = 4000;
	const roomMaterial = track(toonMaterial({ color: palette.aqua, grid: 'world' }));
	for (const [o, u, v] of [
		[
			[0, 0, 0],
			[0, -EXTENT, 0],
			[EXTENT, 0, 0]
		], // floor
		[
			[0, 0, 0],
			[0, 0, EXTENT],
			[0, -EXTENT, 0]
		], // left wall (x = 0)
		[
			[0, 0, 0],
			[EXTENT, 0, 0],
			[0, 0, EXTENT]
		] // right wall (y = 0)
	] as [number, number, number][][]) {
		const plane = new THREE.Mesh(track(quadGeometry(o, u, v)), roomMaterial);
		plane.receiveShadow = true;
		scene.add(plane);
	}

	// --- Cubes -----------------------------------------------------------------
	// Every cube face draws its own outline, so every cube edge has a line.
	const cubeMaterial = track(toonMaterial({ grid: 'face' }));
	// Floor stacks do not go into the shadow map; their shadows are computed
	// exactly from the height grid in the shader (gridShadow in materials.ts).
	const field = new CubeField(cubeMaterial, 16000);
	field.mesh.receiveShadow = true;
	// Cubes on the walls are kept in their own pool and cast no shadows at all:
	// with the sun this low, tall wall stacks would otherwise put the whole
	// stage and the lettering in shade.
	const wallField = new CubeField(cubeMaterial, 12000);
	wallField.mesh.receiveShadow = true;
	scene.add(field.mesh, wallField.mesh);

	// --- Loose solids scattered over the grid ------------------------------------
	const lines = track(lineMaterial());
	const hull = track(hullMaterial(0.1));
	const logoHull = track(hullMaterial(0.02));
	const propMaterial = track(toonMaterial());
	const propPool = (geometry: THREE.BufferGeometry) => {
		const pool = new CubeField(propMaterial, 200, geometry);
		pool.mesh.castShadow = true;
		pool.mesh.receiveShadow = true;
		// The outline is a second instanced mesh that shares the pool's
		// transforms, so it grows and shrinks with it.
		const outline = new THREE.InstancedMesh(track(hullGeometry(geometry)), hull, 200);
		outline.instanceMatrix = pool.mesh.instanceMatrix;
		outline.frustumCulled = false;
		scene.add(pool.mesh, outline);
		return { pool, outline };
	};
	// Both fit inside one cell at their largest size, so they never cut into
	// the cubes around them.
	const props = {
		cone: propPool(new THREE.ConeGeometry(2.4, 8, 32).rotateX(Math.PI / 2).translate(0, 0, 4)),
		sphere: propPool(new THREE.SphereGeometry(2.6, 32, 20).translate(0, 0, 2.6))
	};
	const propPools = Object.values(props).map((p) => p.pool);
	/** Every pool whose instances appear as the page scrolls. */
	const fields = [field, wallField, ...propPools];

	const taken = new Set<string>();
	const addCube = (i: number, j: number, k: number, color = cubeColor(i, j, k), pool = field) => {
		const key = `${i},${j},${k}`;
		if (taken.has(key)) return true;
		taken.add(key);
		pool.add(CELL * (i + 0.5), -CELL * (j + 0.5), CELL * (k + 0.5), color);
		return true;
	};

	// The floor region is a band along the scroll direction: a = position
	// across the screen, b = distance towards the camera.
	const ACROSS = 126;
	const TOWARDS = 700;
	const N = Math.ceil((ACROSS + TOWARDS) / CELL / Math.SQRT2) + 2;
	const stack = new Uint8Array(N * N);
	/** Cells whose height is fixed by something standing on them (0 = not fixed, else height + 1). */
	const fixed = new Uint8Array(N * N);
	const fix = (i0: number, i1: number, j0: number, j1: number, h: number) => {
		for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) fixed[j * N + i] = h + 1;
	};
	const mid = (cell: number) => CELL * (cell + 0.5);

	// --- Factory installations ------------------------------------------------------
	// Each stands on cells of a fixed height, so nothing cuts into the cubes.
	// The cells its shadow falls on (towards +y, so lower j) are fixed at the
	// same height, so the shadow lands whole on a flat top.
	const kit = track(toonMaterial({ vertexColors: true }));
	const pipeMaterial = track(toonMaterial({ text: 'pipe', color: palette.aqua }));
	const machines: {
		pieces?: THREE.BufferGeometry[];
		tubes?: THREE.BufferGeometry[];
		anchor: V3;
	}[] = [];
	const plateEdge = STAND_CENTER + 14;
	// Pipes lie just clear of the cubes they run over, as in the clock design.
	const PIPE_Z = CELL + 1;
	const PIPE_GAP = 1.9;

	// The stand itself, and pipes leaving it along raised causeways.
	fix(STAND.from, STAND.to - 1, STAND.from, STAND.to - 1, 1);
	const LANE = STAND.from + 2;
	fix(STAND.to, 20, LANE, LANE, 1);
	fix(21, 23, LANE - 4, LANE + 1, 1);
	machines.push({
		anchor: [mid(22), -mid(LANE), CELL],
		pieces: tank([mid(22), -mid(LANE), CELL], 7.5, 16),
		tubes: pipes(
			[
				[plateEdge - 1, -mid(LANE), PIPE_Z],
				[mid(22) - 6, -mid(LANE), PIPE_Z]
			],
			[0, PIPE_GAP, 0]
		)
	});
	fix(LANE, LANE, STAND.to, 18, 1);
	fix(LANE - 1, LANE + 1, 17, 21, 1);
	machines.push({
		anchor: [mid(LANE), -mid(20), CELL],
		pieces: hopper([mid(LANE), -mid(20), CELL]),
		tubes: [
			pipe([
				[mid(LANE), -plateEdge + 1, PIPE_Z],
				[mid(LANE), -mid(20) + 1, PIPE_Z]
			])
		]
	});

	// Three pipes along both walls, turning the corner together.
	machines.push({
		anchor: [GALLERY_OUT, -GALLERY_OUT, GALLERY_Z],
		tubes: pipes(
			[
				[GALLERY_OUT, -246, GALLERY_Z],
				[GALLERY_OUT, -GALLERY_OUT, GALLERY_Z],
				[246, -GALLERY_OUT, GALLERY_Z]
			],
			[0, 0, GALLERY_STEP]
		)
	});

	// The cube stacks the clock's pipes and shaft run into.
	for (const [i, j, h] of CLOCK_STACKS) fix(i, i, j, j, h);

	// Past the clock: a row of vats, two chimneys, a control panel and a tank.
	fix(28, 36, 30, 34, 2);
	machines.push({
		anchor: [mid(32), -mid(33), 2 * CELL],
		pieces: vats([mid(29), -mid(33), 2 * CELL], 4, 2 * CELL)
	});
	fix(43, 47, 30, 35, 3);
	machines.push({
		anchor: [mid(44), -mid(34), 3 * CELL],
		pieces: chimney([mid(44), -mid(34), 3 * CELL], 14)
	});
	machines.push({
		anchor: [mid(46), -mid(35), 3 * CELL],
		pieces: chimney([mid(46), -mid(35), 3 * CELL], 10)
	});
	fix(24, 27, 32, 36, 3);
	machines.push({
		anchor: [CELL * 26, -mid(36), 3 * CELL],
		pieces: panel([CELL * 26, -mid(36), 3 * CELL])
	});
	fix(20, 22, 31, 36, 1);
	fix(21, 21, 37, 44, 1);
	fix(21, 21, 45, 45, 3);
	machines.push({
		anchor: [mid(21), -mid(35), CELL],
		pieces: tank([mid(21), -mid(35), CELL], 7.5, 13, palette.pink),
		tubes: pipes(
			[
				[mid(21), -mid(35) - 6, PIPE_Z],
				[mid(21), -CELL * 45 - 3, PIPE_Z]
			],
			[PIPE_GAP, 0, 0]
		)
	});

	// --- Stacks on the floor ---------------------------------------------------------
	/** Props by floor cell, so the menu can take away the ones it builds over. */
	const propAt = new Map<number, [CubeField, number]>();
	for (let i = 0; i < N; i++) {
		for (let j = 0; j < N; j++) {
			const x = mid(i);
			const y = -mid(j);
			if (Math.abs(x + y) * Math.SQRT1_2 > ACROSS || (x - y) * Math.SQRT1_2 > TOWARDS) continue;
			const cell = j * N + i;
			const h = fixed[cell] ? fixed[cell] - 1 : floorHeight(i, j);
			stack[cell] = h;
			const onStand = i >= STAND.from && i < STAND.to && j >= STAND.from && j < STAND.to;
			for (let k = 0; k < h; k++) addCube(i, j, k, onStand ? palette.pink : undefined);
		}
	}
	// Now and then, stand a cone or a sphere on top of a stack. None near the
	// walls, the lettering or the stand, and only where it shows cleanly: no
	// taller stack right in front of it, and a flat top at the same height
	// behind it (towards +y) for its shadow to fall on.
	const stackAt = (i: number, j: number) =>
		i >= 0 && j >= 0 && i < N && j < N ? stack[j * N + i] : 0;
	for (let i = 0; i < N; i++) {
		for (let j = 0; j < N; j++) {
			const x = mid(i);
			const y = -mid(j);
			if (Math.abs(x + y) * Math.SQRT1_2 > ACROSS || (x - y) * Math.SQRT1_2 > TOWARDS) continue;
			const cell = j * N + i;
			const h = stack[cell];
			if (fixed[cell] || floorReserved(i, j) || Math.min(i, j) < 6 || Math.max(i, j) < 14) continue;
			if (hash(i, j, 31) > 0.05) continue;
			if (stackAt(i, j - 1) !== h || stackAt(i, j - 2) > h || fixed[(j - 1) * N + i]) continue;
			let covered = false;
			for (let d = 1; d <= 4 && !covered; d++) {
				covered =
					stackAt(i + d, j + d) > h + d - 1 ||
					stackAt(i + d, j + d - 1) > h + d - 1 ||
					stackAt(i + d - 1, j + d) > h + d - 1;
			}
			if (covered) continue;
			const kind = hash(i, j, 32) < 0.5 ? props.cone : props.sphere;
			const color = hash(i, j, 33) < 0.55 ? palette.pink : palette.aqua;
			const n = kind.pool.add(x, y, CELL * h, color, 0.8 + hash(i, j, 34) * 0.3);
			if (n >= 0) propAt.set(cell, [kind.pool, n]);
		}
	}
	for (const { pool, outline } of Object.values(props)) outline.count = pool.mesh.count;

	const heightTexture = track(new THREE.DataTexture(stack, N, N, THREE.RedFormat));
	heightTexture.needsUpdate = true;
	heights.value = heightTexture;
	heightsSize.value = N;

	// Cubes sticking out of the two walls.
	// Each row of a wall cell stops short of hiding the lettering.
	for (let a = 0; a < 44; a++) {
		for (let k = 0; k < 34; k++) {
			for (let n = 0, p = wallDepth(a, k, false); n < p; n++) {
				if (hidesLettering(n, a, k)) break;
				addCube(n, a, k, undefined, wallField);
			}
			for (let n = 0, p = wallDepth(a, k, true); n < p; n++) {
				if (hidesLettering(a, n, k)) break;
				addCube(a, n, k, undefined, wallField);
			}
		}
	}

	// --- Single solids -----------------------------------------------------------
	const addSolid = (
		geometry: THREE.BufferGeometry,
		material: THREE.Material,
		parent: THREE.Object3D,
		opts: { edges?: number; hull?: THREE.Material; receive?: boolean; cast?: boolean } = {}
	) => {
		const mesh = new THREE.Mesh(track(geometry), material);
		mesh.castShadow = opts.cast ?? true;
		mesh.receiveShadow = opts.receive ?? true;
		parent.add(mesh);
		if (opts.edges) {
			mesh.add(new THREE.LineSegments(track(new THREE.EdgesGeometry(geometry, opts.edges)), lines));
		}
		if (opts.hull) mesh.add(new THREE.Mesh(track(hullGeometry(geometry)), opts.hull));
		return mesh;
	};

	const pinkSolid = track(toonMaterial({ color: palette.pink }));
	const aquaSolid = track(toonMaterial({ color: palette.aqua }));

	// Installations grow in when they scroll into view, like the cubes. Pipes
	// are smooth, so they get an outline but no edge lines, and they cast no
	// shadows: at their size those would only be stray slivers.
	const installed = machines.flatMap(({ pieces, tubes, anchor }) => {
		const meshes: THREE.Mesh[] = [];
		if (pieces) meshes.push(addSolid(assemble(pieces), kit, scene, { edges: 30, hull }));
		if (tubes) meshes.push(addSolid(assemble(tubes), pipeMaterial, scene, { hull, cast: false }));
		return meshes.map((mesh) => ({
			mesh,
			anchor: new THREE.Vector3(...anchor),
			start: -1,
			done: false
		}));
	});
	for (const m of installed) m.mesh.scale.setScalar(0);

	// The mantle on top of the stand: a square plate, then two stepped drums.
	const disc = (radius: number, height: number) =>
		new THREE.CylinderGeometry(radius, radius, height, 64).rotateX(Math.PI / 2);
	const tiers: [THREE.BufferGeometry, THREE.Material, number][] = [
		[new THREE.BoxGeometry(28, 28, 3), aquaSolid, CELL + 1.5],
		[disc(13.2, 2.5), pinkSolid, CELL + 4.25],
		[disc(12.2, 1.5), aquaSolid, CELL + 6.25]
	];
	for (const [geometry, material, z] of tiers) {
		addSolid(geometry, material, scene, { edges: 40, hull }).position.set(
			STAND_CENTER,
			-STAND_CENTER,
			z
		);
	}

	// The halo: an open tube rising from the mantle, fading out towards the top.
	const halo = new THREE.Mesh(
		track(
			new THREE.CylinderGeometry(HALO_RADIUS, HALO_RADIUS, HALO_HEIGHT, 64, 1, true).rotateX(
				Math.PI / 2
			)
		),
		track(haloMaterial(HALO_HEIGHT))
	);
	halo.position.set(STAND_CENTER, -STAND_CENTER, MANTLE_TOP + HALO_HEIGHT / 2);
	halo.renderOrder = 2;
	scene.add(halo);

	// --- Lettering -------------------------------------------------------------
	const textOuter = track(toonMaterial({ text: 'outer', textUnit: TEXT_ZOOM }));
	const textFront = track(toonMaterial({ text: 'front', textUnit: TEXT_ZOOM }));
	const addText = (
		text: string,
		font: 'heavy' | 'regular',
		sx: number,
		sy: number,
		depth: number,
		origin: [number, number, number],
		along: [number, number, number],
		facing: [number, number, number],
		opts: { cast?: boolean; plate?: (typeof PLATE)[keyof typeof PLATE] } = {}
	) => {
		const place = (mesh: THREE.Mesh, dx = 0, dy = 0, dz = 0) => {
			mesh.matrixAutoUpdate = false;
			mesh.matrix
				.makeBasis(
					new THREE.Vector3(...along),
					new THREE.Vector3(0, 0, 1),
					new THREE.Vector3(...facing)
				)
				.setPosition(
					origin[0] + along[0] * dx + facing[0] * dz,
					origin[1] + along[1] * dx + facing[1] * dz,
					origin[2] + dy
				);
		};
		const solid = { edges: 30, hull, cast: opts.cast ?? true };
		place(addSolid(textGeometry(text, font, sx, sy, depth), textOuter, scene, solid));
		if (opts.plate) {
			// The plate only needs to reach a little way into the body.
			const p = opts.plate;
			const geometry = textGeometry(text, font, sx, sy * p.height, p.out * TEXT_ZOOM + 1);
			place(
				addSolid(geometry, textFront, scene, solid),
				p.along * TEXT_ZOOM,
				p.up * TEXT_ZOOM,
				p.out * TEXT_ZOOM
			);
		}
	};
	addText(
		'TESSE',
		'heavy',
		TEXT_SCALE_X,
		TEXT_SCALE_Y,
		TEXT_DEPTH,
		[CORNER, -CORNER - TESSE_START, 0],
		[0, 1, 0],
		[1, 0, 0],
		{ plate: PLATE.TESSE }
	);
	addText(
		'LLATE',
		'heavy',
		TEXT_SCALE_X,
		TEXT_SCALE_Y,
		TEXT_DEPTH,
		[CORNER - LLATE_START, -CORNER, 0],
		[1, 0, 0],
		[0, -1, 0],
		{ plate: PLATE.LLATE }
	);
	// The 2027 is a body only, as in the file. It casts no shadow: it lies flat
	// against the wall cubes behind it.
	addText(
		'2027',
		'regular',
		YEAR_SIZE,
		YEAR_SIZE,
		YEAR_DEPTH,
		[YEAR_RIGHT - YEAR_WIDTH, -CELL - YEAR_DEPTH, TEXT_TOP],
		[1, 0, 0],
		[0, -1, 0],
		{ cast: false }
	);

	// --- Logo ------------------------------------------------------------------
	const logo = new THREE.Group();
	logo.position.set(STAND_CENTER, -STAND_CENTER, LOGO_HOVER);
	logo.scale.setScalar(LOGO_SCALE);
	scene.add(logo);
	addSolid(logoGeometry(), track(toonMaterial({ vertexColors: true, softShade: true })), logo, {
		edges: 20,
		hull: logoHull,
		receive: false
	});

	// --- Countdown clock -----------------------------------------------------------
	const clockwork = createClockwork(
		{
			pink: pinkSolid,
			aqua: aquaSolid,
			textOuter,
			textFront,
			pipes: pipeMaterial,
			lines,
			hull,
			track
		},
		{
			origin: [CLOCK.x, CLOCK.y],
			target: options.countdownTo,
			reducedMotion: options.reducedMotion
		}
	);
	scene.add(clockwork.group);

	// --- Camera, scroll and pointer ---------------------------------------------
	let viewWidth = VIEW_WIDTH;
	let viewHeight = MIN_VIEW_HEIGHT;
	let unitsPerPixel = 1;
	const center = new THREE.Vector3();
	const pointer = { x: 0, y: 0, active: false };
	const tmp = new THREE.Vector3();

	const resize = () => {
		const w = window.innerWidth;
		const h = window.innerHeight;
		const aspect = w / h;
		// Fit the lettering to the width, unless the window is so wide that it
		// would no longer fit the height.
		viewHeight = Math.max(VIEW_WIDTH / aspect, MIN_VIEW_HEIGHT);
		viewWidth = viewHeight * aspect;
		unitsPerPixel = viewWidth / w;
		zoom.value = unitsPerPixel / renderer.getPixelRatio();
		camera.left = -viewWidth / 2;
		camera.right = viewWidth / 2;
		camera.top = viewHeight / 2;
		camera.bottom = -viewHeight / 2;
		camera.updateProjectionMatrix();
		renderer.setSize(w, h, false);

		const reach = Math.max(viewWidth, viewHeight) * 0.75 + 40;
		const sc = light.shadow.camera;
		sc.left = sc.bottom = -reach;
		sc.right = sc.top = reach;
		sc.near = 1;
		sc.far = 1200;
		sc.updateProjectionMatrix();

		// Keep outlines about one pixel wide whatever the zoom.
		hull.uniforms.uWidth.value = unitsPerPixel * 0.8;
		logoHull.uniforms.uWidth.value = (unitsPerPixel * 0.8) / LOGO_SCALE;
	};

	const placeCamera = () => {
		// The scene scrolls with the page: one page pixel is one scene pixel.
		const scrolled = window.scrollY * unitsPerPixel;
		center.copy(CENTER).addScaledVector(up, -scrolled);
		camera.position.copy(center).addScaledVector(view, -600);
		camera.lookAt(center);
		// Move the shadow frustum in coarse steps so shadow edges do not crawl.
		const step = Math.round(scrolled / 24) * 24;
		light.target.position.copy(CENTER).addScaledVector(up, -step);
		light.position.copy(light.target.position).addScaledVector(sun.value, -500);
		light.target.updateMatrixWorld();
	};

	/** Where a world point lands on screen, in CSS pixels. */
	const toScreen = (x: number, y: number, z: number) => {
		tmp.set(x, y, z).sub(center);
		return {
			x: window.innerWidth / 2 + tmp.dot(right) / unitsPerPixel,
			y: window.innerHeight / 2 - tmp.dot(up) / unitsPerPixel
		};
	};

	// Cubes appear once they are inside the viewport, so the grid builds
	// itself as the page scrolls down.
	const pending = fields.map((f) => new Set(f.cubes.keys()));
	const reveal = (now: number, first: boolean) => {
		const bottom = -viewHeight / 2 + (first ? -CELL : CELL * 0.6);
		fields.forEach((pool, n) => {
			for (const i of pending[n]) {
				const c = pool.cubes[i];
				const sy = tmp.set(c.x, c.y, c.z).sub(center).dot(up);
				if (sy < bottom) continue;
				pending[n].delete(i);
				if (options.reducedMotion) {
					pool.animate(i, 1, now, 0);
				} else {
					// On load the cubes spread out from the room corner; afterwards
					// they pop in with a small random stagger.
					const delay = first
						? 0.15 + Math.hypot(c.x, c.y, c.z) * 0.007
						: hash(c.x, c.y + c.z, 4) * 0.22;
					pool.animate(i, 1, now + delay, 0.55);
				}
			}
		});
		for (const m of installed) {
			if (m.start >= 0 || tmp.copy(m.anchor).sub(center).dot(up) < bottom) continue;
			m.start = options.reducedMotion ? now - 1 : now + (first ? 0.9 : 0.25);
		}
	};
	const growMachines = (now: number) => {
		for (const m of installed) {
			if (m.done || m.start < 0) continue;
			const t = clamp01((now - m.start) / 0.6);
			const s = t <= 0 ? 0 : easeOutBack(t);
			// Scale about the anchor, where the installation meets the cubes.
			m.mesh.scale.setScalar(s);
			m.mesh.position.copy(m.anchor).multiplyScalar(1 - s);
			m.done = t >= 1;
		}
	};

	// --- Menu block ----------------------------------------------------------------
	// Pulling the menu lever turns the grid inside out: the room, seen from
	// inside, becomes a tall block seen from outside. It is built out of the
	// grid that is already there. Every stack of cubes on screen grows upwards,
	// in a wave that starts at the lever, and as the stacks nearest the camera
	// reach full height they close into the block's two side faces and its top.
	// Nothing is taken away, and the block is on the same lattice as the room.
	const menuMaterial = track(toonMaterial({ grid: 'face', shadowless: true }));
	const menuPool = new CubeField(menuMaterial, 24000);
	scene.add(menuPool.mesh);
	const band = menuMaterial.uniforms.uBand.value as THREE.Vector2;
	let menuUp = false;
	let menuSettled: (() => void) | undefined;
	let shrunk: [CubeField, number][] = [];
	let hidden: THREE.Object3D[] = [];
	let destroyed = false;

	const settle = () =>
		new Promise<void>((resolve) => {
			menuSettled?.();
			menuSettled = resolve;
		});
	const heightAt = (i: number, j: number) =>
		i >= 0 && j >= 0 && i < N && j < N ? stack[j * N + i] : 0;

	const driver: MenuDriver = {
		open(origin) {
			const w = window.innerWidth;
			const h = window.innerHeight;
			const now = performance.now() / 1000;
			const quick = options.reducedMotion;
			// Each menu row is two cubes tall.
			const rowHeight = (2 * CELL * Z_ON_SCREEN) / unitsPerPixel;
			const wantX = Math.max(w * 0.34, 300);
			const wantY = Math.max(24, (h - options.menuRows * rowHeight) * 0.4);

			// The block's near top corner: the lattice point at height MENU_TOP
			// closest to where the corner should appear on screen.
			tmp
				.copy(center)
				.addScaledVector(right, (wantX - w / 2) * unitsPerPixel)
				.addScaledVector(up, -(wantY - h / 2) * unitsPerPixel);
			tmp.addScaledVector(view, (MENU_TOP - tmp.z) / view.z);
			const ci = Math.round(tmp.x / CELL);
			const cj = Math.round(-tmp.y / CELL);
			const vx = ci * CELL;
			const vy = -cj * CELL;
			const corner = toScreen(vx, vy, MENU_TOP);

			menuPool.clear();
			band.set(1, 0);
			const reach = Math.hypot(w, h);
			const used = new Set<number>();
			/** Add the cube in cell (i, j, k) if it is on screen and not there yet. */
			const put = (i: number, j: number, k: number, color: string, delay: number) => {
				const key = ((i + 512) * 2048 + (j + 512)) * 64 + k;
				if (used.has(key)) return false;
				const x = mid(i);
				const y = -mid(j);
				const z = mid(k);
				const p = toScreen(x, y, z);
				if (p.x < -80 || p.x > w + 80 || p.y < -80 || p.y > h + 80) return false;
				const n = menuPool.add(x, y, z, color);
				if (n < 0) return false;
				used.add(key);
				menuPool.animate(n, 1, now + (quick ? 0 : delay), quick ? 0 : 0.4);
				return true;
			};
			const wave = (x: number, y: number, z: number) => {
				const p = toScreen(x, y, z);
				return Math.hypot(p.x - origin.x, p.y - origin.y) / reach;
			};

			// The block's shell. Its side faces are the stacks along the two
			// edges of the block grown to full height; cubes go in bottom first.
			const column = (i: number, j: number) => {
				const start = 0.3 + wave(mid(i), -mid(j), MENU_TOP) * 0.6;
				let placed = 0;
				for (let k = heightAt(i, j); k < MENU_CUBES; k++) {
					if (put(i, j, k, palette.aqua, start + placed * 0.012)) placed++;
				}
			};
			for (let c = 0; c < 70; c++) {
				column(ci - 1, cj - 1 - c);
				if (c > 0) column(ci - 1 - c, cj - 1);
			}
			// Top face.
			for (let a = 1; a < 26; a++) {
				for (let b = 1; b < 26; b++) {
					const i = ci - 1 - a;
					const j = cj - 1 - b;
					put(i, j, MENU_CUBES - 1, palette.aqua, 0.5 + wave(mid(i), -mid(j), MENU_TOP) * 0.6);
				}
			}

			// Every stack on screen grows towards the block's height. Cells that
			// hold something other than cubes are left alone; the shell covers them.
			shrunk = [];
			for (let j = 6; j < Math.min(cj, N); j++) {
				for (let i = 6; i < Math.min(ci, N); i++) {
					const cell = j * N + i;
					if (fixed[cell] || floorReserved(i, j)) continue;
					const x = mid(i);
					const y = -mid(j);
					const base = stack[cell];
					const foot = toScreen(x, y, CELL * base);
					if (foot.x < -40 || foot.x > w + 40 || foot.y < -40 || foot.y > h + 40) continue;
					const start = (Math.hypot(foot.x - origin.x, foot.y - origin.y) / reach) * 0.55;
					for (let k = base; k < MENU_CUBES; k++) {
						if (toScreen(x, y, mid(k)).y < -80) break;
						put(i, j, k, cubeColor(i, j, k), start + (k - base) * 0.022);
					}
					const prop = propAt.get(cell);
					if (prop && prop[0].cubes[prop[1]].to === 1) {
						shrunk.push(prop);
						prop[0].animate(prop[1], 0, now + (quick ? 0 : start), quick ? 0 : 0.2);
					}
				}
			}

			// Anything that stands partly in front of the block's faces would
			// show through them, so it is put away while the menu is up.
			hidden = [];
			const behind = (x: number, y: number, margin: number) => x < vx - margin && y > vy + margin;
			if (!behind(CLOCK.x + CLOCK_LAYOUT.length / 2, CLOCK.y, 80)) hidden.push(clockwork.group);
			for (const m of installed) if (!behind(m.anchor.x, m.anchor.y, 40)) hidden.push(m.mesh);
			for (const object of hidden) object.visible = false;
			menuUp = true;

			const placement: MenuPlacement = {
				cornerX: corner.x,
				cornerY: corner.y,
				rowHeight,
				cube: CELL / unitsPerPixel
			};
			return settle().then(() => placement);
		},

		close(origin) {
			if (!menuUp || destroyed) return Promise.resolve();
			const now = performance.now() / 1000;
			const quick = options.reducedMotion;
			const reach = Math.hypot(window.innerWidth, window.innerHeight);
			band.set(1, 0);
			// Everything sinks back from the top, retreating towards the lever.
			menuPool.cubes.forEach((c, i) => {
				const p = toScreen(c.x, c.y, c.z);
				const wave = (1 - Math.hypot(p.x - origin.x, p.y - origin.y) / reach) * 0.6;
				const delay = wave + ((MENU_TOP - c.z) / CELL) * 0.012;
				menuPool.animate(i, 0, now + (quick ? 0 : delay), quick ? 0 : 0.3);
			});
			for (const [pool, i] of shrunk) pool.animate(i, 1, now + (quick ? 0 : 0.8), quick ? 0 : 0.45);
			shrunk = [];
			return settle().then(() => {
				menuPool.clear();
				for (const object of hidden) object.visible = true;
				hidden = [];
				menuUp = false;
			});
		},

		setHover(row) {
			// Light up the two cubes' height of side face behind the hovered row.
			if (row < 0) band.set(1, 0);
			else band.set(MENU_TOP - 2 * CELL * (row + 1), MENU_TOP - 2 * CELL * row);
		}
	};
	stage.driver = driver;

	const onPointer = (e: PointerEvent) => {
		if (e.pointerType === 'touch') return;
		pointer.x = e.clientX;
		pointer.y = e.clientY;
		pointer.active = true;
	};
	const onLeave = () => (pointer.active = false);

	// The logo hovers over the centre of the stand and turns to face the
	// pointer. At rest it faces the camera.
	const REST_ANGLE = -Math.PI / 4;
	let angle = REST_ANGLE;

	const pointerAngle = () => {
		if (!pointer.active) return REST_ANGLE;
		const sx = (pointer.x - window.innerWidth / 2) * unitsPerPixel;
		const sy = -(pointer.y - window.innerHeight / 2) * unitsPerPixel;
		// Where the pointer ray meets the horizontal plane the logo floats on.
		tmp.copy(center).addScaledVector(right, sx).addScaledVector(up, sy);
		tmp.addScaledVector(view, (LOGO_HOVER - tmp.z) / view.z);
		const dx = tmp.x - logo.position.x;
		const dy = tmp.y - logo.position.y;
		return Math.hypot(dx, dy) < 2 ? angle : Math.atan2(dy, dx);
	};

	let frame = 0;
	let last = performance.now() / 1000;
	let first = true;

	const tick = () => {
		frame = requestAnimationFrame(tick);
		if (document.hidden) return;
		const now = performance.now() / 1000;
		const dt = Math.min(now - last, 0.05);
		last = now;

		placeCamera();
		// While the menu block is up the page cannot scroll.
		if (!menuUp) reveal(now, first);
		first = false;
		growMachines(now);
		let moving = false;
		for (const pool of fields) moving = pool.update(now) || moving;
		moving = menuPool.update(now) || moving;
		if (menuSettled && !moving) {
			menuSettled();
			menuSettled = undefined;
		}

		// Turn the short way round, easing in.
		const want = pointerAngle();
		angle += Math.atan2(Math.sin(want - angle), Math.cos(want - angle)) * (1 - Math.exp(-dt * 5));
		logo.rotation.z = angle;
		if (!options.reducedMotion) {
			clock.value = now;
			logo.position.z = LOGO_HOVER + Math.sin(now * 1.3) * 0.7;
		}
		clockwork.update();

		renderer.render(scene, camera);
	};

	resize();
	window.addEventListener('resize', resize);
	window.addEventListener('pointermove', onPointer, { passive: true });
	document.documentElement.addEventListener('pointerleave', onLeave);
	tick();

	return {
		destroy() {
			cancelAnimationFrame(frame);
			destroyed = true;
			if (stage.driver === driver) stage.driver = undefined;
			menuSettled?.();
			window.removeEventListener('resize', resize);
			window.removeEventListener('pointermove', onPointer);
			document.documentElement.removeEventListener('pointerleave', onLeave);
			for (const pool of [...fields, menuPool]) pool.dispose();
			for (const { outline } of Object.values(props)) outline.dispose();
			clockwork.dispose();
			for (const d of disposables) d.dispose();
			renderer.dispose();
		}
	};
}
