// What the menu tower's pieces are made with. The tower is rebuilt at every
// layout pass, so its pieces are kept apart from the world's and disposed of
// together each time.

import * as THREE from 'three';
import { edgesGeometry } from '../../edges.ts';
import { hullGeometry } from '../../geometry.ts';
import type { Disposable, Kit } from '../kit.ts';

export type Parts = ReturnType<typeof createParts>;

export function createParts(kit: Kit) {
	let made: Disposable[] = [];
	const keep = <T extends Disposable>(x: T): T => {
		made.push(x);
		return x;
	};

	/**
	 * A mesh of `geometry` in `parent`, inked along its creases (`edges`) and
	 * outlined round its silhouette (`outline`; off for small printed letters,
	 * whose counters it fills).
	 */
	const part = (
		geometry: THREE.BufferGeometry,
		material: THREE.Material | THREE.Material[],
		parent: THREE.Object3D,
		edges = true,
		outline = true
	) => {
		const mesh = new THREE.Mesh(keep(geometry), material);
		if (edges) mesh.add(new THREE.LineSegments(keep(edgesGeometry(geometry, 30)), kit.lines));
		if (outline) mesh.add(new THREE.Mesh(keep(hullGeometry(geometry)), kit.hull));
		parent.add(mesh);
		return mesh;
	};

	/** Flat colour that the light does not shade (so aqua stays aqua on the shaded face). */
	const flat = (color: string) => keep(new THREE.MeshBasicMaterial({ color }));

	/** Dispose of everything made so far. */
	const dispose = () => {
		for (const d of made) d.dispose();
		made = [];
	};

	return { keep, part, flat, dispose };
}
