// The stations: each section of a page has its exhibit standing on the
// floor beside its text, on a base of white grid cubes. Most are models
// built in Blender (tools/models/build.py) whose moving parts exhibits.ts
// poses every frame; the merch page's are tees on garment racks.

import * as THREE from 'three';
import { edgesGeometry } from '../edges.ts';
import { loadExhibit, type Exhibit, type ExhibitKit } from '../exhibits.ts';
import { hullGeometry } from '../geometry.ts';
import { CELL } from '../iso.ts';
import { clothMaterial } from '../materials.ts';
import { SCREEN_UP_V, STATION_EDGE, STATION_FOOT } from './constants.ts';
import { buildFallbackExhibit, type Spinner } from './fallback-exhibits.ts';
import type { Kit } from './kit.ts';
import type { Terrain } from './terrain.ts';
import type { Layout, PageWorldOptions, StationKind, Tee } from './types.ts';
import type { View } from './view.ts';

export type Stations = ReturnType<typeof createStations>;

const modelUrl = (name: string) => new URL(`../../assets/models/${name}.glb`, import.meta.url).href;

/** The exhibits modelled in Blender, on a 40-unit footprint. */
const MODELS: Partial<Record<StationKind, string>> = {
	bigfour: modelUrl('bigfour'),
	whatson: modelUrl('whatson'),
	strands: modelUrl('strands'),
	stems: modelUrl('stems'),
	contests: modelUrl('contests'),
	gaming: modelUrl('gaming'),
	sports: modelUrl('sports'),
	stage: modelUrl('stage'),
	// CMI's three buildings, traced from the satellite view.
	campus: modelUrl('campus'),
	// About: the team finishing a tessellation. Gallery: the live streams.
	team: modelUrl('team'),
	stream: modelUrl('stream')
};
const MODEL_FOOT = 40;
const TEE_URL = modelUrl('tee');
const TEE_SCALE = 1.9;

/** How much wider than its spot an exhibit's footprint may be drawn, and the least it is shrunk to. */
const FIT_SPOT = 1.15;
const FIT_LEAST = 0.6;

/** How many cells out from its middle a station of footprint `foot` keeps clear. */
const reachOf = (foot: number) => Math.ceil((foot / 2 + CELL) / CELL);

type Station = {
	group: THREE.Group;
	/** Cells kept clear round its middle (before it grows on narrow screens). */
	reach: number;
	/** Its model, if it has one. */
	model?: Exhibit;
	/** A merch tee on its rack (kept wholly on screen on narrowed windows). */
	tee?: true;
	/** The floor cell it stands on, once placed. */
	cell?: [number, number];
};

export function createStations(
	kit: Kit,
	world: THREE.Group,
	options: PageWorldOptions,
	view: View,
	terrain: Terrain,
	wake: () => void
) {
	const { materials } = kit;
	const spinners: Spinner[] = [];

	/** A fallback exhibit (see fallback-exhibits.ts), scaled to the footprint on a base. */
	const fallback = (kind: StationKind) => {
		const g = new THREE.Group();
		const thing = new THREE.Group();
		buildFallbackExhibit(kit, kind, thing, spinners);
		const bounds = new THREE.Box3().setFromObject(thing);
		const size = Math.max(bounds.max.x - bounds.min.x, bounds.max.y - bounds.min.y);
		const k = STATION_FOOT / size;
		thing.scale.setScalar(k);
		thing.position.set(
			-((bounds.max.x + bounds.min.x) / 2) * k,
			-((bounds.max.y + bounds.min.y) / 2) * k,
			CELL - bounds.min.z * k
		);
		g.add(thing);
		return g;
	};

	// The models' materials, by the names given them in Blender.
	const byBlenderName: Record<string, THREE.Material> = {
		pink: materials.pink,
		aqua: materials.aqua,
		blush: materials.aqua,
		white: materials.white,
		ink: materials.ink,
		pipe: materials.pipe,
		shirt: materials.white,
		'text-front': materials.textFront,
		'text-outer': materials.textOuter
	};
	const exhibitKit: ExhibitKit = {
		track: kit.track,
		material: (name: string) => byBlenderName[name] ?? materials.white,
		decorate(mesh: THREE.Mesh) {
			kit.track(mesh.geometry);
			mesh.castShadow = true;
			mesh.receiveShadow = true;
			mesh.add(new THREE.LineSegments(kit.track(edgesGeometry(mesh.geometry, 30)), kit.lines));
			mesh.add(new THREE.Mesh(kit.track(hullGeometry(mesh.geometry)), kit.hull));
		}
	};

	/** A station showing a model, with the fallback standing in if it cannot load. */
	const modelStation = (kind: StationKind, url: string): Station => {
		const group = new THREE.Group();
		const model = loadExhibit(url, exhibitKit, {
			still: options.reducedMotion,
			dieLoop: kind === 'whatson'
		});
		model.root.scale.setScalar(STATION_FOOT / MODEL_FOOT);
		model.root.position.z = CELL;
		group.add(model.root);
		model.ready.then(wake, (err) => {
			console.warn(`Exhibit ${kind} could not be loaded:`, err);
			group.remove(model.root);
			group.add(...fallback(kind).children);
			wake();
		});
		return { group, reach: reachOf(STATION_FOOT), model };
	};

	/**
	 * A merch tee on its garment rack, in its own colour with its print on
	 * the front. The rack stands across its base's diagonal, so the tee faces
	 * the viewer square and its print is not sheared.
	 */
	const teeStation = (tee: Tee): Station => {
		const group = new THREE.Group();
		const model = loadExhibit(TEE_URL, exhibitKit, {
			still: options.reducedMotion,
			print: { url: tee.print, box: tee.box },
			materials: { shirt: kit.track(clothMaterial(tee.colour)) },
			onChange: wake
		});
		model.root.scale.setScalar(TEE_SCALE);
		model.root.rotation.z = Math.PI / 4;
		model.root.position.z = CELL;
		group.add(model.root);
		model.ready.then(wake, (err) => console.warn('Tee could not be loaded:', err));
		return { group, reach: reachOf(STATION_FOOT), model, tee: true };
	};

	const stations: Station[] = options.stations.map((kind) => {
		if (typeof kind === 'object') return teeStation(kind.tee);
		const url = MODELS[kind];
		if (url) return modelStation(kind, url);
		return { group: fallback(kind), reach: reachOf(STATION_FOOT) };
	});
	for (const s of stations) world.add(s.group);

	/** How many cells across a station's base is at scale f: odd, with a cell's margin. */
	const baseCells = (f: number) => {
		const n = Math.ceil((STATION_FOOT * f) / CELL) + 2;
		return n % 2 === 0 ? n + 1 : n;
	};

	/**
	 * How far (px) to move a tee spotted at x along the screen so all of its
	 * rack shows, STATION_EDGE px in from the sides, on a narrowed window:
	 * there a spot in the right-hand column would hang the tee off the screen.
	 * (Measured from the exhibit's footprint, as the model may still be
	 * loading; the rack spans less. Not from its base, which may run off the
	 * screen: measured from that, a tee was pushed into its own label in
	 * 960-1024 px windows. Other exhibits stay on their spots: moved, they
	 * slide behind their text. Wider windows are left as they were.)
	 */
	const keepOnScreen = (s: Station, x: number, f: number) => {
		if (!view.narrowed || !s.tee) return 0;
		// The footprint, a square corner on to the view: its half width across the screen.
		const half = (STATION_FOOT * f * Math.SQRT1_2) / view.unitsPerPixel;
		const { width } = view;
		if (2 * half > width - 2 * STATION_EDGE) return 0;
		if (x + half > width - STATION_EDGE) return width - STATION_EDGE - half - x;
		if (x - half < STATION_EDGE) return STATION_EDGE + half - x;
		return 0;
	};

	/** Stand station s on the floor at point p, on a base, keeping its surroundings clear. */
	const standAt = (s: Station, p: THREE.Vector3, f: number) => {
		// Centred on a cell, on an odd number of base cells wide enough for the
		// exhibit (which is scaled up on narrow screens) and a cell's margin.
		const i = Math.floor(p.x / CELL);
		const j = Math.floor(-p.y / CELL);
		const half = (baseCells(f) - 1) / 2;
		// The exhibit stands on the base's top, one cell up, whatever its scale.
		s.group.position.set((i + 0.5) * CELL, -(j + 0.5) * CELL, CELL * (1 - f));
		const { rules } = terrain;
		rules.bases.push([i - half, i + half, j - half, j + half]);
		rules.cores.push([i - half + 1, i + half - 1, j - half + 1, j + half - 1]);
		s.cell = [i, j];
		const reach = Math.max(Math.ceil(s.reach * f), half + 1);
		rules.clear.push([i - reach, i + reach, j - reach, j + reach]);
		rules.fronts.push({ i, j, r: reach });
	};

	/** How far down the page (pixels at scroll 0) the base of a station at floor point p reaches. */
	const baseFoot = (p: THREE.Vector3, f: number) => {
		const i = Math.floor(p.x / CELL);
		const j = Math.floor(-p.y / CELL);
		// Its front corner, on the floor: the cell nearest the viewer's far corner.
		const half = (baseCells(f) - 1) / 2;
		return view.pagePoint((i + half + 1) * CELL, -(j + half + 1) * CELL, 0).y;
	};

	/**
	 * The floor point station s stands on for its spot: moved up the screen,
	 * if need be, so its base stops short of `spot.above` (its section's 3D
	 * heading, under it on phones: the base is wider than the screen there,
	 * and its front corner had run over the heading and buried its letters).
	 */
	const pointFor = (s: Station, spot: Layout['spots'][number], f: number) => {
		const x = spot.x + keepOnScreen(s, spot.x, f);
		let p = view.floorPoint(x, spot.y);
		if (spot.above === undefined) return p;
		const over = baseFoot(p, f) - spot.above;
		if (over <= 0) return p;
		p = view.floorPoint(x, spot.y - over);
		// The base stands on whole cells: step on up a cell at a time (straight
		// up the screen) until it is clear.
		for (let n = 0; n < 4 && baseFoot(p, f) > spot.above; n++) {
			p.x -= CELL;
			p.y += CELL;
		}
		return p;
	};

	/**
	 * The scale of a station on a spot `w` pixels wide, growing at `f`: no
	 * more than its column holds. From 1380 px up an exhibit's footprint is
	 * at most about 1.15 times its column's width and reads well (FIT_SPOT
	 * is set so nothing there changes); in the two columns of a narrower
	 * window (801-1380 px) the world is drawn no smaller, the columns are,
	 * and an exhibit at 1.6 times its column ran under the text beside it or
	 * off the screen. Past FIT_SPOT times, it is set smaller.
	 */
	const fitScale = (f: number, w: number | undefined) => {
		if (!w) return f;
		const most = (FIT_SPOT * w * view.unitsPerPixel) / (STATION_FOOT * Math.SQRT2);
		return Math.min(f, Math.max(FIT_LEAST, most));
	};

	/** Stand each station at its spot (page pixels at scroll 0). Run at every layout pass. */
	const place = (spots: Layout['spots']) => {
		const grow = view.growth(options.grow?.stations ?? 1.6);
		stations.forEach((s, n) => {
			const spot = spots[n];
			const f = fitScale(grow, spot?.w);
			s.group.scale.setScalar(f);
			if (spot) standAt(s, pointFor(s, spot, f), f);
		});
	};

	const d = new THREE.Vector3();
	/** Pose the models and turn the spinners for time t. */
	const update = (t: number, cameraCenter: THREE.Vector3) => {
		for (const s of stations) {
			const model = s.model;
			if (!model) continue;
			// An exhibit makes its entrance as it comes into view from below:
			// once its base is a fifth of the way up the screen. (Only once it
			// has been placed: until then it stands at the world's origin.)
			if (!model.arrived && s.group.visible && s.cell) {
				const above = d.copy(s.group.position).sub(cameraCenter).dot(SCREEN_UP_V);
				// A moment later, so its base has grown in first.
				if (above > -view.viewHeight * 0.3 && above < view.viewHeight * 0.6) model.arrive(t + 0.45);
			}
			model.update(t);
		}
		for (const s of spinners) s.mesh.rotation.z = (s.phase ?? 0) + s.rate * Math.PI * 2 * t * 0.5;
	};

	return { groups: stations.map((s) => s.group), place, update };
}
