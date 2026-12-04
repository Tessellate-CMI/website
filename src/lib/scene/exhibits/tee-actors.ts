// The merch page's tees, each on a garment rack.

import * as THREE from 'three';
import type { ActorMaker } from './actor.ts';
import { sizeOf } from './model-parts.ts';
import { clamp, smooth, span } from './timing.ts';

/** The tee model's torso half-width and shoulder height, in its own units. */
const TORSO = { half: 3.8, shoulder: 10.6 };
const textures = new THREE.TextureLoader();

/**
 * The tee rides in along the rack's rail when it comes into view, swings as
 * it stops, and then hangs, stirring a little. (This is its entrance: it does
 * not rise out of its base.)
 */
export const teeOnRail: ActorMaker = ({ scene, byName }, { options, since, ownEntrance }) => {
	const carrier = scene.getObjectByName('carrier');
	const rail = byName('rack');
	if (!carrier || !rail) return null;
	ownEntrance();
	const half = sizeOf(rail).x / 2;
	const x0 = carrier.position.x;
	const RUN = 1.9;
	return () => {
		const u = since();
		// It starts with its hook at one end of the rail (the left, unless
		// options.entry says otherwise).
		const side = Math.sign(options.entry?.() ?? -1) || -1;
		const from = side * (half - 1);
		if (u < 0) {
			carrier.position.x = x0 + from;
			carrier.rotation.set(0, 0, 0);
			return;
		}
		const k = span(u, 0, RUN);
		// Pulled along: speeds up, then brakes to a stop.
		carrier.position.x = x0 + from * (1 - smooth(k));
		// It trails while pulled and swings on when stopped, about the hook,
		// along the rail, dying away (the other way round when it comes in
		// from the right).
		const after = Math.max(0, u - RUN);
		const swing =
			-side *
			(u < RUN
				? -0.12 * Math.sin(Math.PI * k)
				: 0.2 * Math.exp(-after * 1.6) * Math.sin(after * 4.2));
		carrier.rotation.y = swing;
		// Then a slow stir, front to back.
		carrier.rotation.x = 0.035 * Math.sin(u * 1.3) * clamp(after);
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
		plane.visible = true;
		options.onChange?.();
	});
	return null;
};
