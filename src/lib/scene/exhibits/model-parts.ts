// Finding and preparing a model's parts. A model's moving parts are separate
// objects named for what they are (bar-3, wheel, cubie-0-2-1, rook, die,
// cone-1, reel, ball).

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export type ModelParts = {
	/** The model's whole scene. */
	scene: THREE.Object3D;
	/** The mesh with this name. */
	byName(name: string): THREE.Mesh | undefined;
	/** Every mesh whose name matches, with the match. */
	all(re: RegExp): [THREE.Mesh, RegExpMatchArray][];
};

export function modelParts(scene: THREE.Object3D): ModelParts {
	return {
		scene,
		byName: (name) => scene.getObjectByName(name) as THREE.Mesh | undefined,
		all(re) {
			const out: [THREE.Mesh, RegExpMatchArray][] = [];
			scene.traverse((n) => {
				const m = n.name.match(re);
				if (m && (n as THREE.Mesh).isMesh) out.push([n as THREE.Mesh, m]);
			});
			return out;
		}
	};
}

/** Parts numbered name-0, name-1..., in order. */
export const numbered = (parts: ModelParts, name: string) =>
	parts.all(new RegExp(`^${name}-(\\d+)$`)).sort((a, b) => +a[1][1] - +b[1][1]);

/**
 * One mesh per object: glTF splits a mesh with several materials into a group
 * of meshes, one per material, named after the mesh with _0, _1... on the end.
 */
export function mergeParts(root: THREE.Object3D) {
	const groups: THREE.Object3D[] = [];
	root.traverse((o) => {
		if (
			o !== root &&
			!(o as THREE.Mesh).isMesh &&
			o.children.length > 1 &&
			o.children.every(
				(c) => (c as THREE.Mesh).isMesh && !c.children.length && /_\d+$/.test(c.name)
			)
		)
			groups.push(o);
	});
	for (const g of groups) {
		const parts = g.children as THREE.Mesh[];
		const geometry = mergeGeometries(
			parts.map((p) => p.geometry),
			true
		);
		if (!geometry) continue;
		const mesh = new THREE.Mesh(
			geometry,
			parts.map((p) => p.material as THREE.Material)
		);
		mesh.name = g.name;
		mesh.position.copy(g.position);
		mesh.quaternion.copy(g.quaternion);
		mesh.scale.copy(g.scale);
		for (const p of parts) p.geometry.dispose();
		g.parent?.add(mesh);
		g.removeFromParent();
	}
}

/** Move a part's origin to the bottom of its geometry, so it grows up from there. */
export function pivotBottom(o: THREE.Mesh) {
	o.geometry.computeBoundingBox();
	const dz = o.geometry.boundingBox!.min.z;
	o.geometry.translate(0, 0, -dz);
	o.position.z += dz;
}

/** A part's own size (not its outline's), in its parent's units. */
export function sizeOf(o: THREE.Mesh) {
	o.geometry.computeBoundingBox();
	return o.geometry.boundingBox!.getSize(new THREE.Vector3()).multiply(o.scale);
}
