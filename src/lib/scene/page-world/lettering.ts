// The title lettering, as the key art's TESSELLATE: each letter a deep body
// with a thin front plate standing just proud of it.

import * as THREE from 'three';
import { edgesGeometry } from '../edges.ts';
import { textGeometry } from '../geometry.ts';
import type { Kit } from './kit.ts';
import { PLATE, TEXT_DEPTH, TEXT_SCALE_X, TEXT_SCALE_Y, TEXT_ZOOM } from './constants.ts';

export type WordOptions = {
	/** Horizontal scale of the letters (TEXT_SCALE_X unless set). */
	scaleX?: number;
	/** The whole word's size against the walls' lettering (1 unless set). */
	k?: number;
	/** Where the front plate sits on the body (PLATE unless set). */
	plate?: { along: number; up: number; out: number };
};

/**
 * A word in the title lettering, in its own space: x along the word, y up,
 * z out of its face. Returns the holder and the body's length.
 */
export function buildWord(kit: Kit, text: string, o: WordOptions = {}) {
	const k = o.k ?? 1;
	const sx = (o.scaleX ?? TEXT_SCALE_X) * k;
	const sy = TEXT_SCALE_Y * k;
	const plateAt = o.plate ?? PLATE;
	const holder = new THREE.Group();
	const body = textGeometry(text, 'heavy', sx, sy, TEXT_DEPTH * k);
	body.computeBoundingBox();
	const plate = textGeometry(text, 'heavy', sx, sy, (plateAt.out * TEXT_ZOOM + 1) * k);
	plate.translate(
		plateAt.along * TEXT_ZOOM * k,
		plateAt.up * TEXT_ZOOM * k,
		plateAt.out * TEXT_ZOOM * k
	);
	const { materials } = kit;
	// The body's faces plain (only slivers of them show), its sides streaked.
	kit.solid(body, [materials.textOuterPlain, materials.textOuter], holder);
	addFrontPlate(kit, plate, holder);
	return { holder, length: body.boundingBox!.max.x };
}

/**
 * A letter's front plate: its face hatched ("Text Front"), its thin side
 * walls in the letter body's own material. Hatched too, the walls showed
 * along every top and left edge of the lettering as a strip of short dashes,
 * where the hatching's waves crossed them. (ExtrudeGeometry's groups: 0 the
 * faces, 1 the walls.)
 *
 * It runs a unit back into the letter's body (so no face of it lies flush
 * with the body's), but only its front stands out: its other edges and its
 * outline lie inside the body, just behind its top face, and flickered
 * through as a dashed line above the letter's top edge. So it is inked round
 * its front face only; the body's outline goes round the whole letter.
 */
function addFrontPlate(kit: Kit, plate: THREE.BufferGeometry, holder: THREE.Object3D) {
	const { materials } = kit;
	const mesh = kit.solid(plate, [materials.textFront, materials.textOuter], holder, {
		edges: 0,
		outline: false
	});
	plate.computeBoundingBox();
	const front = plate.boundingBox!.max.z - 0.01;
	const all = edgesGeometry(plate, 30);
	const at = all.getAttribute('position');
	const kept: number[] = [];
	for (let k = 0; k < at.count; k += 2)
		if (at.getZ(k) >= front && at.getZ(k + 1) >= front)
			for (const n of [k, k + 1]) kept.push(at.getX(n), at.getY(n), at.getZ(n));
	all.dispose();
	const edges = kit.track(new THREE.BufferGeometry());
	edges.setAttribute('position', new THREE.Float32BufferAttribute(kept, 3));
	mesh.add(new THREE.LineSegments(edges, kit.lines));
	return mesh;
}

/** Stand a word against the right wall, its foot's left end at (x, y). */
export function onRightWall(holder: THREE.Object3D, x: number, y: number) {
	holder.matrixAutoUpdate = false;
	holder.matrix.makeBasis(
		new THREE.Vector3(1, 0, 0),
		new THREE.Vector3(0, 0, 1),
		new THREE.Vector3(0, -1, 0)
	);
	holder.matrix.setPosition(x + 0.6, y - 0.2, 0.5);
}

/** Stand a word against the left wall, its foot's left end at (x, y). */
export function onLeftWall(holder: THREE.Object3D, x: number, y: number) {
	holder.matrixAutoUpdate = false;
	holder.matrix.makeBasis(
		new THREE.Vector3(0, 1, 0),
		new THREE.Vector3(0, 0, 1),
		new THREE.Vector3(1, 0, 0)
	);
	holder.matrix.setPosition(x + 0.2, y - 0.6, 0.5);
}
