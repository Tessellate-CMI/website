// The terrain: stacks of grid cubes on the floor and along both walls, as in
// the key art, and now and then a cone or a sphere on top of a stack. Cubes
// grow in as they scroll into view.
//
// Floor cells are counted (i, j) = (x, -y) / CELL from the room's corner.
// The terrain keeps out of the way of everything else: the lettering, the
// exhibits and their bases, the page's text, the pipes, the menu's place.
// Those rules are gathered in `rules`, refilled on every layout pass.

import * as THREE from 'three';
import { CubeField, useCubeGrow } from '../cubes.ts';
import { hullGeometry } from '../geometry.ts';
import { hullMaterial } from '../materials.ts';
import { CELL, COS_E, LIGHT_DIR, hash, noise, palette } from '../iso.ts';
import {
	BASE_CENTER,
	CLOCK,
	GALLERY_ROW,
	HERO_WIDTH,
	JUT,
	JUT_FAR,
	SCREEN_UP_V,
	STAND,
	WALL_HEIGHT,
	WALL_LENGTH
} from './constants.ts';
import { createEdgeInker } from './edge-masks.ts';
import type { Kit } from './kit.ts';
import { heroShiftOf, portraitOf } from './portrait.ts';
import type { Room } from './room.ts';
import type { Box, CellRect, PageWorldOptions } from './types.ts';
import type { View } from './view.ts';

export type Terrain = ReturnType<typeof createTerrain>;

/** How the floor makes way for the home page's ribbon (registration-ribbon.ts). */
export type Ledge = {
	/** The cells right behind it (by cellIndex), and how tall their stacks stand. */
	backs: Map<number, number>;
	/** The tallest a stack on cell (i, j) may stand without being drawn over it. */
	cap(i: number, j: number): number;
};

/** Seconds a cube takes to grow in once it comes into view, after a wait of up to GROW_WAIT. */
export const GROW_TIME = 0.55;
export const GROW_WAIT = 0.22;
/** Seconds at most until a cube is nine tenths grown (easeOutBack passes 0.9 at 30%); after that it only settles. */
export const GROW_SHOWS = GROW_WAIT + 0.3 * GROW_TIME;

/** A cell's key in the maps below. */
export const cellIndex = (i: number, j: number) => i * 4096 + j;

/** The hero's two octaves of noise. */
function relief(a: number, b: number, seed: number): number {
	return noise(a * 0.1, b * 0.1, seed) * 0.8 + noise(a * 0.3, b * 0.3, seed + 1) * 0.2;
}

/** The hero's cube colour: aqua with pink in patches. */
function cubeColor(i: number, j: number, k: number): string {
	const patch = noise(i * 0.19 + k * 0.23, j * 0.19 - k * 0.17, 11);
	return patch > 0.68 ? palette.pink : palette.aqua;
}

const inside = (boxes: CellRect[], i: number, j: number) =>
	boxes.some(([i0, i1, j0, j1]) => i >= i0 && i <= i1 && j >= j0 && j <= j1);

export function createTerrain(
	kit: Kit,
	world: THREE.Group,
	options: PageWorldOptions,
	view: View,
	room: Room,
	/** The page's blocks of text (filled in at layout): no stack may reach into one. */
	text: { keep: Box[] }
) {
	const portrait = portraitOf(options);
	const shift = heroShiftOf(options);

	// --- The pools ---
	// Room for every wall cell at full depth (60 along x 18 up x 5 deep, both walls).
	const walls = new CubeField(kit.materials.cube, WALL_LENGTH * WALL_HEIGHT * 5 * 2);
	walls.mesh.castShadow = true;
	walls.mesh.receiveShadow = true;
	world.add(walls.mesh);
	kit.track(walls);

	// The floor's cubes, in strips across the screen (FLOOR_STRIP cells of i + j
	// each, going down the page), so the GPU only draws the strips in view and,
	// for the shadows, near it. A strip is made the first time a page needs it,
	// then kept and refilled (see buildFloor). They all sit in floorGroup.
	const FLOOR_STRIP = 16;
	const floorGroup = new THREE.Group();
	world.add(floorGroup);
	const floorStrips: CubeField[] = [];
	const floorStrip = (n: number) => {
		while (floorStrips.length <= n) {
			const strip = new CubeField(kit.materials.cube, 400);
			strip.mesh.castShadow = true;
			strip.mesh.receiveShadow = true;
			strip.mesh.frustumCulled = true;
			floorGroup.add(strip.mesh);
			kit.track(strip);
			floorStrips.push(strip);
		}
		return floorStrips[n];
	};
	// The props' outlines grow in with the props, so they get their own outline
	// material that grows (the same width as every other outline).
	const propHull = kit.track(hullMaterial(0.1));
	propHull.uniforms.uWidth = kit.hull.uniforms.uWidth;
	useCubeGrow(propHull);
	/** A pool of props (cones or spheres) standing on stacks, outlined as the cubes are. */
	const propPool = (geometry: THREE.BufferGeometry) => {
		const pool = new CubeField(kit.materials.prop, 50, geometry);
		pool.mesh.castShadow = true;
		pool.mesh.receiveShadow = true;
		const outline = new THREE.InstancedMesh(
			kit.track(hullGeometry(geometry)),
			propHull,
			pool.capacity
		);
		// Same places and the same growing as the props they outline.
		outline.instanceMatrix = pool.mesh.instanceMatrix;
		outline.geometry.setAttribute('aGrow', pool.grow);
		outline.frustumCulled = false;
		world.add(pool.mesh, outline);
		kit.track(pool);
		kit.track(outline);
		return { pool, outline };
	};
	const propPools = [
		propPool(new THREE.ConeGeometry(2.4, 8, 32).rotateX(Math.PI / 2).translate(0, 0, 4)),
		propPool(new THREE.SphereGeometry(2.6, 32, 20).translate(0, 0, 2.6))
	];
	/** Every pool, walls first: the order `pending` keeps. */
	const pools = () => [walls, ...floorStrips, ...propPools.map((p) => p.pool)];
	/** Whether `o` is one of the props' meshes (or their outlines). */
	const isProp = (o: THREE.Object3D) => propPools.some((p) => p.pool.mesh === o || p.outline === o);

	// --- The rules, set at each layout pass ---
	const rules = {
		/** Floor cells kept clear (moats round exhibits, the menu's place, the boards' posts). */
		clear: [] as CellRect[],
		/** Cells in front of a station keep low, so nothing hides it. */
		fronts: [] as { i: number; j: number; r: number }[],
		/**
		 * The bases exhibits stand on: one level of white grid cubes, edges on
		 * grid lines, like the rest of the floor (not a smooth slab laid over it).
		 */
		bases: [] as CellRect[],
		/** The part of each base the exhibit stands on (the rest is a cell's margin round it). */
		cores: [] as CellRect[],
		reset() {
			this.clear = [];
			this.fronts = [];
			this.bases = [];
			this.cores = [];
		}
	};
	/** Cells whose height (and colour) is set by what stands on them (the stand, causeways, plinths). */
	const fixedHeight = new Map<number, number>();
	const fixedColor = new Map<number, string>();
	const fix = (i0: number, i1: number, j0: number, j1: number, h: number, color?: string) => {
		for (let i = i0; i <= i1; i++)
			for (let j = j0; j <= j1; j++) {
				fixedHeight.set(cellIndex(i, j), h);
				if (color) fixedColor.set(cellIndex(i, j), color);
			}
	};
	/** How tall each floor stack stands, in cubes, as built. */
	const heightAt = new Map<number, number>();
	const stackAt = (i: number, j: number) => heightAt.get(cellIndex(i, j)) ?? 0;

	// --- Floor heights ---
	/**
	 * How tall a stack on cell (i, j) may stand without reaching into the
	 * page's text (Infinity: as tall as it likes): nothing on the cells under
	 * it, and below it only as tall as the gap lets it be.
	 */
	const roomUnderText = (i: number, j: number) => {
		let room = Infinity;
		if (!text.keep.length) return room;
		const { px, py } = view.cellPixel(i, j);
		const half = (CELL * Math.SQRT1_2) / view.unitsPerPixel + 6;
		const rise = (CELL * COS_E) / view.unitsPerPixel;
		for (const b of text.keep) {
			if (px + half < b.x0 || px - half > b.x1) continue;
			if (py + rise * 0.5 < b.y0) continue;
			if (py <= b.y1 + rise) return 0;
			room = Math.min(room, Math.floor((py - b.y1) / rise) - 1);
		}
		return Math.max(room, 0);
	};

	/** Whether cell (i, j) must stay bare floor whatever the relief says. */
	const keptBare = (i: number, j: number, along: number) => {
		if (options.hero) {
			// A one-cell moat around the stand, so it reads as a stage.
			const si = i - shift.i;
			const sj = j - shift.j;
			if (si >= STAND.from - 1 && si <= STAND.to && sj >= STAND.from - 1 && sj <= STAND.to)
				return true;
			// The clock stands on bare floor.
			const cj = sj - shift.clockJ;
			if (si >= CLOCK.i0 && si <= CLOCK.i1 && cj >= CLOCK.j0 && cj <= CLOCK.j1) return true;
			// Portrait: bare floor under the title's row and between it and the wall.
			if (portrait && i >= 2 && i <= 23 + Math.ceil(portrait.rows / CELL) && j <= 13) return true;
		}
		// Nothing under or just in front of a word on the walls.
		if (i <= 8 && j <= along) return true;
		if (j <= 8 && i <= room.titleCells) return true;
		return inside(rules.clear, i, j);
	};

	let ledge: Ledge | null = null;
	/** When each stack behind the ribbon stands at its full height (as `reveal`'s now). */
	const stands = new Map<number, number>();

	/** The floor's own relief at cell (i, j), before anything asks it to make way. */
	const reliefHeight = (i: number, j: number) => {
		// Terraces rather than confetti: a smooth relief, and the odd extra cube
		// only ever on top of a stack, never alone on bare floor.
		const r = noise(i * 0.085, j * 0.085, 3) * 0.85 + noise(i * 0.24, j * 0.24, 4) * 0.15;
		const bump = hash(i, j, 9);
		// (Phones on the light tier stand fewer stacks: `density` below 1.)
		let h = Math.floor(Math.max(0, r - 0.3 - (1 - (options.density ?? 1)) * 0.3) * 12);
		if (h > 0) {
			if (bump < 0.05) h += 1;
			else if (bump > 0.94) h -= 1;
		}
		return Math.min(Math.max(h, 0), 6);
	};

	/** How many cubes stand on floor cell (i, j). */
	const floorHeight = (i: number, j: number) => {
		const fixed = fixedHeight.get(cellIndex(i, j));
		if (fixed !== undefined) return fixed;
		if (!ledge) return freeHeight(i, j);
		return ledge.backs.get(cellIndex(i, j)) ?? Math.min(freeHeight(i, j), ledge.cap(i, j));
	};
	/** The same for a cell that nothing fixed and no ribbon stands on. */
	const freeHeight = (i: number, j: number) => {
		// A base's margin gives way where it would reach under a board of text
		// (it hid the board's posts and cut across its foot).
		if (inside(rules.bases, i, j))
			return inside(rules.cores, i, j) || roomUnderText(i, j) >= 1 ? 1 : 0;
		const along = Math.max(room.leftCells, 3);
		if (keptBare(i, j, along)) return 0;
		let h = reliefHeight(i, j);
		for (const f of rules.fronts) {
			// Towards the camera from a station is +i and +j.
			const di = i - f.i;
			const dj = j - f.j;
			if (di >= -f.r && dj >= -f.r && Math.abs(di - dj) < f.r + 6)
				h = Math.min(h, Math.max(0, Math.min(di, dj) - f.r));
		}
		// Keep out of the text.
		if (h > 0) h = Math.min(h, roomUnderText(i, j));
		// The title must stay visible: low stacks just in front of it.
		if ((i <= 6 && j <= along + 3) || (j <= 6 && i <= room.titleCells + 3)) h = Math.min(h, 1);
		// The sun shines along the left wall (towards smaller j), so a stack h
		// high shades h cells on: keep stacks by the number from reaching it.
		if (i <= 6 && room.leftCells) h = Math.min(h, Math.max(1, j - room.leftCells - 1));
		// In front of the stand, as in the hero.
		const si = i - shift.i;
		const sj = j - shift.j;
		if (options.hero && Math.abs(si - sj) < 8 && Math.max(si, sj) > STAND.to)
			h = Math.min(h, Math.max(si, sj) - STAND.to);
		// Portrait: low in front of the title's row, so nothing hides it.
		if (portrait && i <= 26 && j <= 19) h = Math.min(h, Math.max(0, j - 14));
		// Leave room for the pipes that run along the walls.
		if (i === 2 || j === 2) h = Math.min(h, GALLERY_ROW - 1);
		return h;
	};

	// --- Walls ---
	/**
	 * How many cubes deep wall cell (a, k) stands: a cell `a` along the wall,
	 * `k` up it. `word` is how many cells along the wall its lettering takes.
	 */
	const wallDepth = (a: number, k: number, seed: number, word: number) => {
		const r = relief(a, k, seed);
		const bump = hash(a, k, seed + 2);
		// Behind a word the wall is one cube deep, as in the hero.
		if (a <= word && k <= 6) return 1;
		// Elsewhere it is built as the key art's walls are: a face one cube deep,
		// with recesses where the relief dips, and single cubes jutting out of it
		// here and there (see juts). Standing alone, a jutting cube catches the
		// sun on its top and side; on a terrace the step above would shade them.
		// Cubes that would hide the lettering or the pipes are taken off
		// afterwards (coversLettering).
		let p = r < 0.28 ? 0 : 1;
		if (bump < JUT_FAR) p += 2;
		else if (bump < JUT) p += 1;
		p = Math.min(Math.max(p, 0), 5);
		// Clear of the pipes.
		if (Math.abs(k - GALLERY_ROW) <= 1) p = Math.min(p, 2);
		return p;
	};
	/** Whether wall cell (a, k) has a cube jutting out of the face (see wallDepth). */
	const juts = (a: number, k: number, seed: number) => hash(a, k, seed + 2) < JUT;
	/**
	 * How far out a shadow on the left wall's floor reaches per unit of
	 * height. (From the fixed sun, so the walls stand the same while the home
	 * page's sun swings round with the logo.)
	 */
	const lean = LIGHT_DIR[0] / -LIGHT_DIR[2];
	const cubeMin = new THREE.Vector3();
	const cubeMax = new THREE.Vector3();
	/** Cut a wall stack `depth` deep back to where it would first hide the lettering. */
	const trimForLettering = (depth: number, cube: (q: number) => void) => {
		for (let q = 1; q < depth; q++) {
			cube(q);
			if (room.coversLettering(cubeMin, cubeMax)) return q;
		}
		return depth;
	};

	const buildWalls = () => {
		walls.clear();
		const hero = options.hero;
		for (let a = 0; a < WALL_LENGTH; a++)
			for (let k = 0; k < WALL_HEIGHT; k++) {
				// The right wall (behind the title). The first layer is the wall
				// itself; stop short of any cube further out that would hide the
				// lettering.
				let right = wallDepth(a, k, 7, room.titleCells);
				// Keep the 2027 in view, as the hero does.
				if (hero && !portrait && a >= 10 && a <= 16 && (k === 3 || k === 4)) right = 1;
				if (hero && !portrait && a >= 17 && a <= 19 && k >= 3 && k <= 7) right = Math.min(right, 2);
				// Portrait: the 2027 is over TESSE's start instead.
				if (portrait && a >= 2 && a <= 9 && k >= 3 && k <= 5) right = 1;
				right = trimForLettering(right, (q) => {
					cubeMin.set(a * CELL, -(q + 1) * CELL, k * CELL);
					cubeMax.set((a + 1) * CELL, -q * CELL, (k + 1) * CELL);
				});
				// A jutting cube is pink, so the faces it turns to the sun are blush,
				// as the key art's are.
				const jutRight = right > 1 && juts(a, k, 7);
				for (let q = 0; q < right; q++)
					walls.add(
						a * CELL + 3,
						-(q * CELL + 3),
						k * CELL + 3,
						jutRight && q === right - 1 ? palette.pink : cubeColor(a, q, k)
					);

				// The left wall (behind the number). The sun runs almost along it, so
				// a cube there throws its shadow out across the floor by its depth
				// plus `lean` of its height. Keep that reach within 5.5 cells (the
				// old one-deep wall's was 4.5), so the floor round the stand stays in
				// the light as in the key art: the wall steps back as it rises,
				// which leaves its tops in the sun.
				let left = wallDepth(a, k, 5, room.leftCells);
				left = Math.min(left, Math.max(1, Math.floor(5.5 - lean * (k + 1))));
				left = trimForLettering(left, (q) => {
					cubeMin.set(q * CELL, -(a + 1) * CELL, k * CELL);
					cubeMax.set((q + 1) * CELL, -a * CELL, (k + 1) * CELL);
				});
				const jutLeft = left > 1 && juts(a, k, 5);
				for (let q = 0; q < left; q++)
					walls.add(
						q * CELL + 3,
						-(a * CELL + 3),
						k * CELL + 3,
						jutLeft && q === left - 1 ? palette.pink : cubeColor(q, a, k)
					);
			}
	};

	// --- Props ---
	/** Whether a prop on a stack h high at cell (i, j) would be drawn into the page's text. */
	const nearText = (i: number, j: number, h: number) => {
		if (!text.keep.length) return false;
		const { px, py } = view.cellPixel(i, j);
		const rise = (CELL * COS_E) / view.unitsPerPixel;
		const top = py - rise * (h + 2);
		return text.keep.some((b) => px > b.x0 - 20 && px < b.x1 + 20 && top < b.y1 + 10 && py > b.y0);
	};
	/**
	 * Now and then a cone or a sphere stands on top of a stack, as in the
	 * hero: only on the home page, round the stand, not near the walls or the
	 * text, and only where it shows cleanly.
	 */
	const scatterProps = (rows: number) => {
		for (const p of propPools) p.pool.clear();
		if (!options.hero) return;
		rows = Math.min(rows, 70);
		for (let i = 6; i < rows; i++)
			for (let j = 6; j < rows; j++) {
				const far = Math.max(i - shift.i, j - shift.j);
				if (far < 14 || far > 24 || hash(i, j, 31) > 0.05) continue;
				if (fixedHeight.has(cellIndex(i, j))) continue;
				const h = stackAt(i, j);
				if (!h || stackAt(i, j - 1) !== h || stackAt(i, j - 2) > h) continue;
				let covered = false;
				for (let d = 1; d <= 4 && !covered; d++)
					covered =
						stackAt(i + d, j + d) > h + d - 1 ||
						stackAt(i + d, j + d - 1) > h + d - 1 ||
						stackAt(i + d - 1, j + d) > h + d - 1;
				if (covered || nearText(i, j, h)) continue;
				// (A cone is up to two cubes tall on screen.)
				if (ledge && h + 2 > ledge.cap(i, j)) continue;
				const kind = propPools[hash(i, j, 32) < 0.5 ? 0 : 1];
				const color = hash(i, j, 33) < 0.55 ? palette.pink : palette.aqua;
				kind.pool.add(i * CELL + 3, -(j * CELL + 3), CELL * h, color, 0.8 + hash(i, j, 34) * 0.3);
			}
		for (const p of propPools) p.outline.count = p.pool.mesh.count;
	};

	// --- Building the floor ---
	const inkEdges = createEdgeInker();
	/** Cubes not yet grown in, by pool (see reveal), and whether the page has only just been built. */
	let pending: Set<number>[] = [];
	let firstReveal = true;

	/** Build the floor `rows` cells out from the corner along both walls. Run after buildWalls. */
	const buildFloor = (rows: number) => {
		for (const strip of floorStrips) strip.clear();
		heightAt.clear();
		// Only cells that can be on screen somewhere down the page. (Measured
		// from where a phone's shift puts the camera; 0 otherwise.)
		const across = Math.SQRT1_2 * (view.center.x + view.center.y - BASE_CENTER.x - BASE_CENTER.y);
		const reach = (options.viewWidth ?? HERO_WIDTH) * 0.9;
		// First list each strip's cubes, then make room for them all, then add them.
		const stripCubes: { x: number; y: number; z: number; color: string }[][] = [];
		for (let i = rows - 1; i >= 0; i--)
			for (let j = rows - 1; j >= 0; j--) {
				if (Math.abs((i - j) * CELL * Math.SQRT1_2 - across) > reach) continue;
				const h = floorHeight(i, j);
				if (h) heightAt.set(cellIndex(i, j), h);
				const si = i - shift.i;
				const sj = j - shift.j;
				const onStand =
					options.hero && si >= STAND.from && si < STAND.to && sj >= STAND.from && sj < STAND.to;
				const color =
					fixedColor.get(cellIndex(i, j)) ??
					(inside(rules.bases, i, j) ? palette.white : onStand ? palette.pink : undefined);
				for (let k = 0; k < h; k++) {
					// Skip a cube the camera can't see: taller stacks in front of it
					// on both sides, and another cube on top.
					const h1 = heightAt.get(cellIndex(i + 1, j));
					const h2 = heightAt.get(cellIndex(i, j + 1));
					if (!((h1 ? h1 : 0) > k && (h2 ? h2 : 0) > k && k < h - 1)) {
						const n = Math.floor((i + j) / FLOOR_STRIP);
						stripCubes[n] ??= [];
						stripCubes[n].push({
							x: i * CELL + 3,
							y: -(j * CELL + 3),
							z: k * CELL + 3,
							color: color ?? cubeColor(i, j, k)
						});
					}
				}
			}
		const box = new THREE.Box3();
		const point = new THREE.Vector3();
		stripCubes.forEach((cubes, n) => {
			const strip = floorStrip(n);
			strip.ensureCapacity(cubes.length);
			box.makeEmpty();
			for (const c of cubes) {
				strip.add(c.x, c.y, c.z, c.color);
				box.expandByPoint(point.set(c.x, c.y, c.z));
			}
			// What the GPU checks against the view: every cube at full size.
			box.expandByScalar(CELL);
			strip.mesh.boundingSphere = box.getBoundingSphere(new THREE.Sphere());
		});
		scatterProps(rows);
		inkEdges([walls, ...floorStrips]);
		stands.clear();
		pending = pools().map((pool) => new Set(pool.cubes.keys()));
		firstReveal = true;
	};

	const v = new THREE.Vector3();
	/**
	 * Grow in the cubes that have come into view (above `viewHeight` / 2 below
	 * the camera's centre): all of them in a wave from the corner the first
	 * time, after that each at its own moment. `ahead`: scene units below the
	 * screen's foot to start them from instead (a quick scroll on a phone).
	 */
	const reveal = (now: number, cameraCenter: THREE.Vector3, ahead = 0) => {
		const bottom = -view.viewHeight / 2 + (firstReveal ? -CELL : CELL * 0.6 - ahead);
		pools().forEach((pool, n) => {
			const set = pending[n];
			if (!set) return;
			for (const i of set) {
				const c = pool.cubes[i];
				if (v.set(c.x, c.y, c.z).sub(cameraCenter).dot(SCREEN_UP_V) < bottom) continue;
				set.delete(i);
				let wait = 0;
				if (options.reducedMotion) pool.animate(i, 1, now, 0);
				else {
					const delay = firstReveal
						? 0.1 + Math.hypot(c.x, c.y, c.z) * 0.004
						: hash(c.x, c.y + c.z, 4) * GROW_WAIT;
					pool.animate(i, 1, now + delay, GROW_TIME);
					wait = delay + GROW_TIME;
				}
				const cell = cellIndex(Math.floor(c.x / CELL), Math.floor(-c.y / CELL));
				if (ledge?.backs.has(cell) && pool !== walls)
					stands.set(cell, Math.max(stands.get(cell) ?? 0, now + wait));
			}
		});
		firstReveal = false;
	};

	/** Advance the cubes growing in. Returns true while any still is. */
	const update = (now: number) => {
		let moving = false;
		for (const pool of pools()) moving = pool.update(now) || moving;
		return moving;
	};

	return {
		floorStrips,
		floorGroup,
		walls,
		propPools,
		isProp,
		rules,
		fix,
		stackAt,
		/** The relief at cell (i, j) with the home page's bare places left bare. */
		reliefAt: (i: number, j: number) =>
			keptBare(i, j, Math.max(room.leftCells, 3)) ? 0 : reliefHeight(i, j),
		/** Call `f` with every cell whose height is fixed. */
		eachFixed(f: (i: number, j: number, h: number) => void) {
			for (const [key, h] of fixedHeight) f(Math.floor(key / 4096), key % 4096, h);
		},
		/** Make way for the ribbon (from the next buildFloor on). */
		setLedge(to: Ledge | null) {
			ledge = to;
		},
		/** When the stack on a cell behind the ribbon has grown in, once it has been revealed. */
		standsAt: (cell: number) => stands.get(cell),
		buildWalls,
		buildFloor,
		reveal,
		update
	};
}
