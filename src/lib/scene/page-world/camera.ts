// The camera and the sun's shadow camera. The camera follows the page's
// scroll one to one; the menu can close in on a point (its "approach"), which
// stays where it is on screen while everything round it grows.

import * as THREE from 'three';
import { SIN_E } from '../iso.ts';
import { sun } from '../materials.ts';
import {
	CAMERA_BACK,
	LOGO_SCALE,
	MIN_VIEW_HEIGHT,
	SCREEN_RIGHT_V,
	SCREEN_UP_V,
	VIEW
} from './constants.ts';
import type { Kit } from './kit.ts';
import { corners } from './screen-shapes.ts';
import type { Box } from './types.ts';
import type { View } from './view.ts';

export type CameraRig = ReturnType<typeof createCamera>;

export function createCamera(view: View, kit: Kit, shadowMapSize: number) {
	const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, CAMERA_BACK + 2500);
	camera.up.set(0, 0, 1);
	const light = new THREE.DirectionalLight(0xffffff, 1);
	light.castShadow = true;
	light.shadow.mapSize.set(shadowMapSize, shadowMapSize);
	light.shadow.bias = 0;
	light.shadow.normalBias = 0.06;

	/** Where the camera looks for the page's scroll. */
	const center = view.center.clone();
	/**
	 * The menu's approach: the view closes in on `pivot` by `zoom`. `eye` is
	 * where the camera actually looks, and `viewUpp` the scene units per
	 * pixel as drawn; with no approach they are `center` and unitsPerPixel.
	 */
	const approach = { zoom: 1, drawnAt: 0, pivot: new THREE.Vector3() };
	const eye = center.clone();
	let viewUpp = 1;
	/** The outlines' width against the 0.8 CSS px they were tuned at (see setOutline). */
	let outline = 1;
	/** CSS px the canvas's reach is shifted down the page by (see setLean). */
	let lean = 0;

	/** Size the camera's view for the approach's zoom (and the outlines with it). */
	const frame = () => {
		if (approach.drawnAt === approach.zoom) return;
		approach.drawnAt = approach.zoom;
		const viewWidth = view.viewHeight * (view.width / view.height);
		camera.left = -viewWidth / 2 / approach.zoom;
		camera.right = viewWidth / 2 / approach.zoom;
		viewUpp = view.unitsPerPixel / approach.zoom;
		// The canvas reaches `over` past the screen at the top and bottom, less
		// and more by `lean`.
		camera.top = (view.height / 2 + view.over - lean) * viewUpp;
		camera.bottom = -(view.height / 2 + view.over + lean) * viewUpp;
		camera.updateProjectionMatrix();
		kit.hull.uniforms.uWidth.value = viewUpp * 0.8 * outline;
		kit.logoHull.uniforms.uWidth.value = (viewUpp * 0.8 * outline) / LOGO_SCALE;
	};

	/** Point the camera (and the sun's shadow camera) at the page scrolled by `scroll`. */
	const place = (scroll = window.scrollY) => {
		center.copy(view.center).addScaledVector(SCREEN_UP_V, -scroll * view.unitsPerPixel);
		// Slide back along the line of sight to the hero's height, which draws
		// the same picture but keeps the floor inside the camera's range.
		center.addScaledVector(VIEW, (center.z - view.center.z) / SIN_E);
		// Closing in on the pivot: everything's offset from it, across the
		// screen, shrinks by the zoom, so the pivot stays put.
		eye.copy(center);
		if (approach.zoom !== 1) {
			const d = eye.sub(approach.pivot);
			const along = d.dot(VIEW);
			d.addScaledVector(VIEW, -along).multiplyScalar(1 / approach.zoom);
			eye.add(approach.pivot).addScaledVector(VIEW, along);
		}
		frame();
		camera.position.copy(eye).addScaledVector(VIEW, -CAMERA_BACK);
		camera.lookAt(eye);
		// The shadow camera moves in steps, so the shadows' pixels stay put as
		// the page scrolls.
		const step = eye.clone();
		step.x = Math.round(step.x / 24) * 24;
		step.y = Math.round(step.y / 24) * 24;
		light.target.position.copy(step);
		light.position.copy(step).addScaledVector(sun.value, -500);
		light.target.updateMatrixWorld();
	};

	/** Fit the camera and the shadow camera to the view's new size. */
	const resize = () => {
		const viewWidth = view.viewHeight * (view.width / view.height);
		const reach =
			Math.max(viewWidth, view.viewHeight + 2 * view.over * view.unitsPerPixel) * 0.75 + 40;
		const sc = light.shadow.camera;
		sc.left = sc.bottom = -reach;
		sc.right = sc.top = reach;
		sc.near = 1;
		sc.far = 1200;
		sc.updateProjectionMatrix();
		approach.drawnAt = 0;
		frame();
	};

	const v = new THREE.Vector3();
	/** Where world point (x, y, z) is on screen now, in CSS pixels. */
	const toScreen = (x: number, y: number, z: number) => {
		v.set(x, y, z).sub(eye);
		return {
			x: view.width / 2 + v.dot(SCREEN_RIGHT_V) / viewUpp,
			y: view.height / 2 - v.dot(SCREEN_UP_V) / viewUpp
		};
	};

	/** The world point under screen pixel (x, y), at height z. */
	const underPixel = (x: number, y: number, z: number) => {
		const p = eye
			.clone()
			.addScaledVector(SCREEN_RIGHT_V, (x - view.width / 2) * viewUpp)
			.addScaledVector(SCREEN_UP_V, -(y - view.height / 2) * viewUpp);
		return p.addScaledVector(VIEW, (z - p.z) / VIEW.z);
	};

	return {
		camera,
		light,
		approach,
		/** Where the camera looks for the page's scroll (no approach). */
		center,
		place,
		resize,
		toScreen,
		underPixel,
		/** Scene units per CSS pixel as drawn (the approach's zoom included). */
		unitsPerDrawnPixel: () => viewUpp,
		/**
		 * Outlines `scale` times their tuned 0.8 CSS px. Takes effect at the
		 * next place().
		 */
		setOutline(scale: number) {
			if (scale === outline) return;
			outline = scale;
			approach.drawnAt = 0;
		},
		/**
		 * Shift the canvas's reach `px` CSS px down the page (up, if negative),
		 * no more than `over`: the picture on the screen stays the same while
		 * the canvas, moved down by as much, reaches further below it. Takes
		 * effect at the next place().
		 */
		setLean(px: number) {
			if (px === lean) return;
			lean = px;
			approach.drawnAt = 0;
		}
	};
}

/**
 * Scene units across the view, sliding the view's center so the opening's
 * lettering shows. A window too narrow for `fullWidth` at `minPxPerUnit`
 * shows less of the world, and slides across and up the screen so the
 * opening's lettering (the page's name on the wall; on the home page TESSE,
 * LLATE, the 2027 and the logo in its halo) stays whole, EDGE px in from the
 * screen's edges, and clear above the board of the page's opening line
 * (`below`; it stood over the name's far end on half a laptop screen).
 * Where even that cannot fit it, the view widens just enough.
 */
export function fitOpening(
	view: View,
	fullWidth: number,
	minPxPerUnit: number,
	lettering: THREE.Object3D[],
	/** The opening line's board (page pixels), which the lettering keeps clear above. */
	below?: Box | null
): number {
	const EDGE = 24;
	const { width, height } = view;
	const aspect = width / height;
	view.center.copy(view.rest);
	view.narrowed = minPxPerUnit > 0 && width / minPxPerUnit < fullWidth;
	if (!view.narrowed) return fullWidth;
	const boxes = lettering.map((o) => new THREE.Box3().setFromObject(o));
	/** The lettering's extent along a screen axis, from the resting centre. */
	const extent = (axis: THREE.Vector3) => {
		let lo = Infinity;
		let hi = -Infinity;
		for (const b of boxes)
			for (const corner of corners(b)) {
				const r = corner.sub(view.rest).dot(axis);
				lo = Math.min(lo, r);
				hi = Math.max(hi, r);
			}
		return [lo, hi];
	};
	const [lx, hx] = extent(SCREEN_RIGHT_V);
	const [ly, hy] = extent(SCREEN_UP_V);
	if (!(hx > lx)) return width / minPxPerUnit;
	let across = Math.min(
		fullWidth,
		Math.max(
			width / minPxPerUnit,
			(hx - lx) / Math.max(0.5, 1 - (2 * EDGE) / width),
			((hy - ly) / Math.max(0.5, 1 - (2 * EDGE) / height)) * aspect
		)
	);
	/**
	 * How far to slide so [lo, hi] shows in a view `size` wide, `margin` in
	 * from its ends, sliding no further than `cap`; null if it cannot.
	 */
	const slide = (lo: number, hi: number, size: number, margin: number, cap = Infinity) => {
		const least = hi + margin - size / 2;
		const most = Math.min(lo - margin + size / 2, cap);
		return least > most ? null : Math.max(least, Math.min(0, most));
	};
	// Points round the lettering's outlines (the boxes' edges), for keeping
	// it clear of the opening line's board, which stays put on the screen.
	const outline: THREE.Vector3[] = [];
	if (below)
		for (const b of boxes) {
			const c = corners(b);
			for (let m = 0; m < 8; m++)
				for (let n = m + 1; n < 8; n++) {
					// Only the box's edges: corners one coordinate apart.
					const d = c[m].clone().sub(c[n]);
					if ([d.x, d.y, d.z].filter((e) => Math.abs(e) > 1e-6).length !== 1) continue;
					for (let s = 0; s <= 8; s++)
						outline.push(
							c[m]
								.clone()
								.lerp(c[n], s / 8)
								.sub(view.rest)
						);
				}
		}
	/** The view's slide across and up the screen, `size` units across; null if the lettering will not fit. */
	const fit = (size: number, board = below) => {
		const tall = Math.max(size / aspect, MIN_VIEW_HEIGHT);
		const perPx = size / width;
		const sx = slide(lx, hx, size, EDGE * perPx) ?? (lx + hx) / 2;
		// Clear above the opening line's board, where it lies under the lettering.
		let cap = Infinity;
		if (board) {
			const boardUp = (height / 2 - board.y0 + EDGE) * perPx;
			for (const p of outline) {
				const x = width / 2 + (p.dot(SCREEN_RIGHT_V) - sx) / perPx;
				if (x < board.x0 || x > board.x1) continue;
				cap = Math.min(cap, p.dot(SCREEN_UP_V) - boardUp);
			}
		}
		const sy = slide(ly, hy, tall, EDGE * perPx, cap);
		return sy === null ? null : { sx, sy };
	};
	// A board standing high in the window can leave too little room above it:
	// the view widens, a step at a time, until the lettering fits there.
	let found = fit(across);
	while (!found && across < fullWidth) {
		across = Math.min(fullWidth, across * 1.04);
		found = fit(across);
	}
	// (Even the whole view leaves no room: the lettering shows as before, the
	// board over it.)
	const { sx, sy } = found ?? fit(across, null) ?? { sx: (lx + hx) / 2, sy: (ly + hy) / 2 };
	// Up the screen along the floor, so the camera's height stays.
	view.center.addScaledVector(SCREEN_RIGHT_V, sx);
	view.center.x -= (Math.SQRT1_2 * sy) / SIN_E;
	view.center.y += (Math.SQRT1_2 * sy) / SIN_E;
	return across;
}
