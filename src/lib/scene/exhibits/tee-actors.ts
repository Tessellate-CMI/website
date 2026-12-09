// The merch page's tees, each on a garment rack.

import * as THREE from 'three';
import type { ActorMaker } from './actor.ts';
import { clamp } from './timing.ts';

/** The tee model's torso half-width and shoulder height, in its own units. */
const TORSO = { half: 3.8, shoulder: 10.6 };
const textures = new THREE.TextureLoader();

/**
 * The tee hangs in the middle of the rack's rail from the start, stirring a
 * little, front to back and side to side. (This is its entrance: it does not rise out of its
 * base.)
 */
export const teeOnRail: ActorMaker = ({ scene }, { since, ownEntrance }) => {
	const carrier = scene.getObjectByName('carrier');
	if (!carrier) return null;
	ownEntrance();
	return () => {
		const u = Math.max(0, since());
		const fade = clamp(u / 2);
		// Front to back, and side to side at a slower rate so the two don't move in step.
		carrier.rotation.set(0.035 * Math.sin(u * 1.3) * fade, 0.025 * Math.sin(u * 0.9) * fade, 0);
	};
};

/**
 * Lay the print on the tee's front (options.print), keeping the image's own
 * proportions. Nothing moves, so it returns no actor.
 */
export const teePrint: ActorMaker = ({ scene }, { options, kit }) => {
	const mark = scene.getObjectByName('print');
	if (!mark || !options.print) return null;
	const [u0, u1, v0, v1] = options.print.box;
	const material = kit.track(new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false }));
	const geometry = kit.track(new THREE.PlaneGeometry(1, 1).rotateX(Math.PI / 2));
	const plane = new THREE.Mesh(geometry, material);
	const w = (u1 - u0) * TORSO.half;
	plane.position.set(((u0 + u1) / 2) * TORSO.half, 0, ((v0 + v1) / 2) * TORSO.shoulder);
	plane.scale.set(w, 1, w);
	plane.visible = false;
	mark.add(plane);
	textures.load(options.print.url, (texture) => {
		kit.track(texture);
		texture.colorSpace = THREE.SRGBColorSpace;
		texture.anisotropy = 4;
		material.map = texture;
		material.needsUpdate = true;
		// As wide as measured, as tall as that makes it.
		plane.scale.z = (w * texture.image.height) / texture.image.width;
		plane.scale.x = 1.4 * plane.scale.x;
		plane.scale.y = 1.4 * plane.scale.y;
		plane.scale.z = 1.4 * plane.scale.z;
		plane.visible = true;
		options.onChange?.();
	});
	return null;
};
