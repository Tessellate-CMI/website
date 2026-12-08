// The screen the world is drawn for, and the sums between the world and the
// page: where a floor cell is drawn, which floor point lies under a pixel,
// where a box lands on the page.
//
// Page pixels are measured from the top of the page with it scrolled to the
// top; the camera then looks at `center`. Scrolling moves the camera up the
// screen one page pixel to one scene pixel, so nothing else changes.

import * as THREE from 'three';
import { CELL, COS_E, SIN_E } from '../iso.ts';
import { BASE_CENTER, BASE_CENTER_PORTRAIT, MIN_VIEW_HEIGHT, SCREEN_RIGHT_V, SCREEN_UP_V, VIEW } from './constants.ts';
import { corners, extentOf } from './screen-shapes.ts';
import type { Box, PageWorldOptions } from './types.ts';

export class View {
	/** The screen the world is laid out for, in CSS pixels. */
	width = 1;
	height = 1;
	/** How far the canvas reaches past the screen's top and bottom (see frame.ts). */
	over = 0;
	/** How far that reach is shifted down the page while a phone scrolls (camera's setLean). */
	lean = 0;
	/** Scene units per CSS pixel, at the page's own scale. */
	unitsPerPixel = 1;
	/** Scene units up the view. */
	viewHeight = MIN_VIEW_HEIGHT;
	/** Whether the window is too narrow to show the full view (see fitOpening in camera.ts). */
	narrowed = false;
	/**
	 * Where the camera rests with the whole view showing: the hero's, unless a
	 * phone moves it (options.shift). Narrow windows slide from it.
	 */
	readonly rest: THREE.Vector3;
	/** Where the camera looks with the page scrolled to the top. */
	readonly center: THREE.Vector3;

	constructor(options: PageWorldOptions) {
		this.rest = options.portrait ? BASE_CENTER_PORTRAIT.clone() : BASE_CENTER.clone();
		console.log("POrtrait: ", options.portrait);
		if (options.shift) {
			// Moved across and up the screen along the floor, so its height stays.
			const [r, u] = options.shift;
			this.rest.x += Math.SQRT1_2 * r - (Math.SQRT1_2 * u) / SIN_E;
			this.rest.y += Math.SQRT1_2 * r + (Math.SQRT1_2 * u) / SIN_E;
		}
		this.center = this.rest.clone();
	}

	/** Where the camera looks with the page scrolled by `scroll` pixels. */
	centerAt(scroll: number): THREE.Vector3 {
		return this.center.clone().addScaledVector(SCREEN_UP_V, -scroll * this.unitsPerPixel);
	}

	/** Where world point (x, y, z) is drawn on the page (pixels, at scroll 0, less `scroll`). */
	pagePoint(x: number, y: number, z: number, scroll = 0) {
		const v = new THREE.Vector3(x, y, z).sub(this.center);
		return {
			x: this.width / 2 + v.dot(SCREEN_RIGHT_V) / this.unitsPerPixel,
			y: this.height / 2 - v.dot(SCREEN_UP_V) / this.unitsPerPixel - scroll
		};
	}

	/** The rectangle a box covers on the page (pixels, at scroll 0, less `scroll`). */
	pageBox(b: THREE.Box3, scroll = 0): Box {
		return extentOf(corners(b).map((c) => this.pagePoint(c.x, c.y, c.z, scroll)));
	}

	/** Where cell (i, j)'s floor centre is drawn, in page pixels at scroll 0. */
	cellPixel(i: number, j: number) {
		const a = i * CELL + 3 - this.center.x;
		const b = -(j * CELL + 3) - this.center.y;
		const r = Math.SQRT1_2 * (a + b);
		const u = Math.SQRT1_2 * SIN_E * (b - a) - COS_E * this.center.z;
		return {
			px: this.width / 2 + r / this.unitsPerPixel,
			py: this.height / 2 - u / this.unitsPerPixel
		};
	}

	/** The floor point drawn at screen pixel (px, py) with the page scrolled by `scroll`. */
	groundUnder(px: number, py: number, scroll: number): THREE.Vector3 {
		const p = this.centerAt(scroll)
			.addScaledVector(SCREEN_RIGHT_V, (px - this.width / 2) * this.unitsPerPixel)
			.addScaledVector(SCREEN_UP_V, -(py - this.height / 2) * this.unitsPerPixel);
		return p.addScaledVector(VIEW, -p.z / VIEW.z);
	}

	/** The floor point drawn at page pixel (px, py) when scrolled to the top. */
	floorPoint(px: number, py: number): THREE.Vector3 {
		const r = (px - this.width / 2) * this.unitsPerPixel;
		const u = -(py - this.height / 2) * this.unitsPerPixel;
		// Solve (a + b) S = r and S sinE (b - a) - cosE Cz = u for a = x - Cx, b = y - Cy.
		const S = Math.SQRT1_2;
		const sum = r / S;
		const diff = (u + COS_E * this.center.z) / (S * SIN_E);
		const a = (sum - diff) / 2;
		const b = (sum + diff) / 2;
		return new THREE.Vector3(this.center.x + a, this.center.y + b, 0);
	}

	/**
	 * Things grow a little on narrow screens, where a scene unit is fewer
	 * pixels: by this much, up to `most`.
	 */
	growth(most: number): number {
		return Math.min(Math.max(this.unitsPerPixel / 0.12, 1), most);
	}
}
