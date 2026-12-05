// The home page's logo turns to face the pointer, and the sun turns with it.
//
// As in the Blender file, whose sun is driven by the logo (its turn plus an
// offset), the sun goes round one to one with the logo, so the shadows sweep
// right round as it follows the pointer: from the key art's light (SUN_REST)
// with the logo facing the camera, to light from behind the scene when the
// pointer is beyond the logo. In shade the aqua is the light pink of the key
// art (palette.shade), so even then the scene is not flooded deep pink. The
// sun is locked to the logo, as the driver is, so it moves exactly as
// smoothly and stops exactly when the logo does.
//
// Every flat face of a family (every wall face looking along +x, say) crosses
// a toon step at the same sun angle; the steps of those families are eased in
// time (easeFamilies in materials.ts, every frame), so however fast the logo
// turns, a whole wall fades over a fifth of a second rather than flipping in
// a frame, and a sun resting at a step's edge does not flicker.

import * as THREE from 'three';
import { sun } from '../materials.ts';
import type { CameraRig } from './camera.ts';
import {
	FAR_LOGO,
	LOGO_AIM,
	LOGO_EASE,
	LOGO_HOVER,
	LOGO_REST,
	LOGO_SPEED,
	NEAR_LOGO,
	SUN_REST
} from './constants.ts';
import type { HomeStand } from './home-stand.ts';
import { turnLogo } from './kit.ts';
import { follow, turnBy } from './motion.ts';
import type { View } from './view.ts';

/** Point the sun for the logo turned theta from facing the camera. */
export function setSun(theta: number) {
	sun.value.set(-Math.SQRT1_2 * Math.sin(theta), Math.SQRT1_2 * Math.cos(theta), -Math.SQRT1_2);
}

export function createLogoMotion(
	canvas: HTMLCanvasElement,
	view: View,
	camera: CameraRig,
	stand: HomeStand,
	reducedMotion: boolean
) {
	const { logo } = stand;
	const pointer = { x: 0, y: 0, active: false };
	/**
	 * Where the logo is aiming: the pointer's direction, smoothed over a few
	 * hundredths of a second first, so a dart of the pointer starts the logo
	 * turning gently rather than with a kick.
	 */
	const aim = { x: LOGO_REST };
	/** The logo's turn, eased like a weight on a damped spring (see follow). */
	const turn = { x: LOGO_REST, v: 0 };

	/** The way to the pointer from the logo's axis, blended towards the camera near it. */
	const pointerAngle = () => {
		if (!pointer.active) return LOGO_REST;
		const rect = canvas.getBoundingClientRect();
		const p = camera.underPixel(
			pointer.x - rect.left,
			pointer.y - rect.top - view.over + view.lean,
			LOGO_HOVER
		);
		const dx = p.x - logo.position.x - stand.group.position.x;
		const dy = p.y - logo.position.y - stand.group.position.y;
		// Near the logo the angle to the pointer swings fast, and flips right
		// round as the pointer passes over it; there the logo eases back towards
		// the camera instead. The two are blended as directions, not angles:
		// blending angles jumps by up to half a turn as the pointer crosses the
		// line straight behind the logo.
		const r = Math.hypot(dx, dy);
		let t = THREE.MathUtils.clamp((r - NEAR_LOGO) / (FAR_LOGO - NEAR_LOGO), 0, 1);
		t = t * t * (3 - 2 * t);
		const ax = (r > 1e-6 ? (dx / r) * t : 0) + Math.cos(LOGO_REST) * (1 - t);
		const ay = (r > 1e-6 ? (dy / r) * t : 0) + Math.sin(LOGO_REST) * (1 - t);
		return Math.hypot(ax, ay) < 1e-6 ? aim.x : Math.atan2(ay, ax);
	};

	/**
	 * Turn the logo (and the sun) for this frame. While `facingCamera` (the
	 * menu is in use), it turns back to face the camera and stays: pointing at
	 * the names must not swing the sun, and the shadows with it, round the room.
	 */
	const update = (dt: number, t: number, facingCamera: boolean) => {
		const want = facingCamera ? LOGO_REST : pointerAngle();
		aim.x += turnBy(want - aim.x) * (1 - Math.exp(-dt / LOGO_AIM));
		if (reducedMotion) turn.x = want;
		else follow(turn, turn.x + turnBy(aim.x - turn.x), LOGO_EASE, LOGO_SPEED, dt);
		turnLogo(logo, turn.x);
		if (reducedMotion) return;
		setSun(SUN_REST + turn.x - LOGO_REST);
		// A gentle bob over the stand.
		logo.position.z = LOGO_HOVER + Math.sin(t * 1.3) * 0.7;
	};

	return {
		pointer,
		update,
		/** The pointer moved (page pixels on screen). */
		movePointer(x: number, y: number) {
			pointer.x = x;
			pointer.y = y;
			pointer.active = true;
		},
		leave() {
			pointer.active = false;
		}
	};
}
