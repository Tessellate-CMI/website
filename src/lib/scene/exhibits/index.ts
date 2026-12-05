// The exhibits modelled in Blender (tools/models/build.py), and what each of
// their parts does. Loading a model swaps its materials for the scene's,
// inks it, and then asks each actor maker (below) whether the model has the
// parts it moves.

import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { trackLoad } from '../loading.ts';
import type { Actor, ActorMaker } from './actor.ts';
import * as events from './event-actors.ts';
import * as home from './home-actors.ts';
import * as pages from './page-actors.ts';
import { mergeParts, modelParts, numbered, pivotBottom } from './model-parts.ts';
import { teeOnRail, teePrint } from './tee-actors.ts';
import { home as settle, span } from './timing.ts';
import type { Exhibit, ExhibitKit, ExhibitOptions } from './types.ts';

export type { Exhibit, ExhibitKit, ExhibitOptions } from './types.ts';

/** Every kind of moving part there is, on any page. */
const ACTOR_MAKERS: ActorMaker[] = [
	home.integrationBars,
	home.stemsWheel,
	home.rubiksCube,
	home.chessRook,
	home.tumblingDie,
	home.speakerCones,
	home.filmReel,
	home.football,
	teeOnRail,
	teePrint,
	home.ideaBulb,
	events.fermithonBean,
	events.quizBuzzer,
	events.pieChart,
	events.paperCrane,
	events.hoppingMeeple,
	events.pokerChips,
	events.turningGlobe,
	events.globePin,
	events.gameController,
	events.tugOfWar,
	events.volleyball,
	events.shuttlecock,
	events.spinningRecord,
	pages.towerCrane,
	pages.camcorder,
	pages.videoProgress,
	pages.risingHearts
];

/** The pose a still exhibit keeps (reduced motion): everything doing its thing, mid-way. */
const STILL_AT = 4.2;
/** How far below its base a model waits before it rises into view. */
const RISE_FROM = 40;

const loader = new GLTFLoader();

export function loadExhibit(url: string, kit: ExhibitKit, o: ExhibitOptions): Exhibit {
	const root = new THREE.Group();
	const model = new THREE.Group();
	root.add(model);
	const actors: Actor[] = [];
	let loaded = false;
	let arrivedAt = o.still ? 0 : -1;
	/** Seconds since it arrived, or -1 before that. */
	let since = -1;
	/** Whether it rises out of its base (false: it makes its own entrance). */
	let rises = true;

	const ready = trackLoad(loader.loadAsync(url)).then((gltf) => {
		const scene = gltf.scene;
		mergeParts(scene);
		const parts = modelParts(scene);
		// The integral's bars grow from their feet. (Before inking: their ink
		// is made from their geometry.)
		for (const [bar] of numbered(parts, 'bar')) pivotBottom(bar);
		useSceneMaterials(scene, kit, o);
		model.add(scene);
		const context = {
			options: o,
			kit,
			since: () => since,
			ownEntrance: () => (rises = false)
		};
		for (const make of ACTOR_MAKERS) {
			const actor = make(parts, context);
			if (actor) actors.push(actor);
		}
		loaded = true;
	});

	return {
		root,
		ready,
		get arrived() {
			return arrivedAt >= 0;
		},
		arrive(t) {
			if (arrivedAt < 0) arrivedAt = t;
		},
		update(t) {
			if (!loaded) return;
			since = arrivedAt < 0 ? -1 : o.still ? 60 : t - arrivedAt;
			// Until it comes into view it waits inside its base; then it rises out.
			const rise = !rises || o.still ? 1 : since < 0 ? 0 : settle(span(since, 0, 0.9));
			model.position.z = -(1 - rise) * RISE_FROM;
			model.visible = rise > 0;
			for (const act of actors) act(o.still ? STILL_AT : t);
		}
	};
}

/** Swap the model's materials for the scene's, and give every mesh the scene's ink. */
function useSceneMaterials(scene: THREE.Object3D, kit: ExhibitKit, o: ExhibitOptions) {
	// (Collected first: inking adds outline meshes the walk would visit.)
	const meshes: THREE.Mesh[] = [];
	scene.traverse((n) => (n as THREE.Mesh).isMesh && meshes.push(n as THREE.Mesh));
	const replaced = new Set<THREE.Material>();
	const swap = (m: THREE.Material) => {
		replaced.add(m);
		return o.materials?.[m.name] ?? kit.material(m.name);
	};
	for (const mesh of meshes) {
		mesh.material = Array.isArray(mesh.material) ? mesh.material.map(swap) : swap(mesh.material);
		kit.decorate(mesh);
	}
	for (const m of replaced) m.dispose();
}
