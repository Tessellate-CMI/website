// The drawing kit every part of the page world builds with: its materials,
// and helpers that turn a geometry into a solid drawn in the key art's style
// (toon shaded, inked along its creases, outlined round its silhouette).
// Everything made through the kit is disposed of with the world.

import * as THREE from 'three';
import { edgesGeometry } from '../edges.ts';
import { hullGeometry, logoGeometry } from '../geometry.ts';
import { palette, pinkRamp, SCREEN_RIGHT, SIN_E } from '../iso.ts';
import { hullMaterial, lineMaterial, toonMaterial } from '../materials.ts';
import { TEXT_ZOOM } from './constants.ts';
import type { V3 } from './types.ts';

export type Disposable = { dispose(): void };

export type SolidOptions = {
	/** The crease angle (degrees) above which an edge is inked; 0 for no creases. */
	edges?: number;
	/** Whether it casts a shadow (true unless set). */
	cast?: boolean;
	/** Whether it is outlined round its silhouette (true unless set). */
	outline?: boolean;
};

export type Kit = ReturnType<typeof createKit>;

/**
 * The logo's three T's lock together only when it is seen along a cube's
 * diagonal, from the true isometric angle (35.26 degrees above); the camera
 * looks down at 41, the Blender file's angle. So the logo's spin axis leans
 * its top away from the camera by the difference, and the logo is seen from
 * the isometric angle however it turns.
 */
const LOGO_LEAN = new THREE.Quaternion().setFromAxisAngle(
	new THREE.Vector3(...SCREEN_RIGHT),
	Math.atan(Math.SQRT1_2) - Math.asin(SIN_E)
);
const UP = new THREE.Vector3(0, 0, 1);

/** Turn a holder of the logo `turn` about its leaning axis (-45 degrees faces the camera). */
export function turnLogo(holder: THREE.Object3D, turn: number) {
	holder.quaternion.setFromAxisAngle(UP, turn).premultiply(LOGO_LEAN);
}

export function createKit(world: THREE.Group) {
	const disposables: Disposable[] = [];
	/** Keep x to be disposed of with the world. */
	const track = <T extends Disposable>(x: T): T => {
		disposables.push(x);
		return x;
	};

	const lines = track(lineMaterial());
	const hull = track(hullMaterial(0.1));
	/** The logo is drawn at LOGO_SCALE, so its outline is set thinner (see camera.ts). */
	const logoHull = track(hullMaterial(0.02));
	const materials = {
		pink: track(toonMaterial({ color: palette.pink })),
		aqua: track(toonMaterial({ color: palette.aqua })),
		white: track(toonMaterial({ color: palette.white })),
		/** Coloured per vertex (the machines from factory.ts). */
		kit: track(toonMaterial({ vertexColors: true })),
		pipe: track(toonMaterial({ text: 'pipe', color: palette.aqua })),
		textOuter: track(toonMaterial({ text: 'outer', textUnit: TEXT_ZOOM })),
		textOuterPlain: track(toonMaterial({ text: 'outer-plain', textUnit: TEXT_ZOOM })),
		textFront: track(toonMaterial({ text: 'front', textUnit: TEXT_ZOOM })),
		/** The room's floor and walls, cut into blocks by the world grid. */
		room: track(toonMaterial({ color: palette.aqua, grid: 'world' })),
		/** The grid cubes, inked along the edges their masks pick (edge-masks.ts). */
		cube: track(toonMaterial({ grid: 'face', edgeMask: true })),
		prop: track(toonMaterial()),
		logo: track(toonMaterial({ vertexColors: true, softShade: true })),
		blush: track(toonMaterial({ color: pinkRamp[3] })),
		/** Flat ink, unshaded. */
		ink: track(new THREE.MeshBasicMaterial({ color: palette.ink }))
	};
	// The page world has no height map of the terrain: every toon material
	// reads an empty one.
	const noHeights = {
		value: track(new THREE.DataTexture(new Uint8Array(1), 1, 1, THREE.RedFormat))
	};
	/**
	 * How much of the cast shadows show, across the whole world (the menu
	 * fades them out: see menu.ts).
	 */
	const castShade = { value: 1 };
	for (const material of Object.values(materials))
		if (material instanceof THREE.ShaderMaterial) {
			material.uniforms.uHeights = noHeights;
			material.uniforms.uHeightsSize = { value: 1 };
			material.uniforms.uCastShade = castShade;
		}

	/** A mesh of `geometry`, inked and outlined, added to `parent`. */
	const solid = (
		geometry: THREE.BufferGeometry,
		material: THREE.Material | THREE.Material[],
		parent: THREE.Object3D = world,
		o: SolidOptions = {}
	) => {
		const mesh = new THREE.Mesh(track(geometry), material);
		mesh.castShadow = o.cast ?? true;
		mesh.receiveShadow = true;
		if (o.edges !== 0)
			mesh.add(new THREE.LineSegments(track(edgesGeometry(geometry, o.edges ?? 30)), lines));
		if (o.outline !== false) mesh.add(new THREE.Mesh(track(hullGeometry(geometry)), hull));
		parent.add(mesh);
		return mesh;
	};

	/** A box of `size`, its foot's middle at `at`. */
	const box = (size: V3, at: V3, material: THREE.Material, parent: THREE.Object3D) => {
		const g = new THREE.BoxGeometry(...size);
		g.translate(at[0], at[1], at[2] + size[2] / 2);
		return solid(g, material, parent);
	};

	/** An upright cylinder (a cone if rTop differs), its foot's middle at `at`. */
	const cylinder = (
		r: number,
		h: number,
		at: V3,
		material: THREE.Material,
		parent: THREE.Object3D,
		rTop = r
	) => {
		const g = new THREE.CylinderGeometry(rTop, r, h, 32);
		g.rotateX(Math.PI / 2);
		g.translate(at[0], at[1], at[2] + h / 2);
		return solid(g, material, parent, { edges: 40 });
	};

	/** The fest's logo, unit sized, inked and outlined. Turn its holder with turnLogo. */
	const logoMesh = () => {
		const geometry = track(logoGeometry());
		const mesh = new THREE.Mesh(geometry, materials.logo);
		mesh.castShadow = true;
		mesh.add(new THREE.LineSegments(track(edgesGeometry(geometry, 20)), lines));
		mesh.add(new THREE.Mesh(track(hullGeometry(geometry)), logoHull));
		mesh.rotateZ(Math.PI / 4);
		return mesh;
	};

	return {
		track,
		disposables,
		materials,
		castShade,
		lines,
		hull,
		logoHull,
		solid,
		box,
		cylinder,
		logoMesh
	};
}
