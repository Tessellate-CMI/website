import * as THREE from 'three';
import { CubeField } from './cubes.ts';
import { CELL, SCREEN_RIGHT, SCREEN_UP, VIEW_DIR, hash, palette, pinkRamp } from './iso.ts';
import { menuLayout } from './menu-layout.ts';

// The menu is the hero turned inside out. The hero looks into the corner of a
// room; here cubes pile up until they form a solid block, and we look at its
// outside corner instead: a top face and two side faces, with the menu written
// on the sides (see IsoMenu.svelte for the text).
//
// Only the visible shell of the block is built: one layer of cubes per face.

export type MenuHandle = {
	/** Fill the screen with cubes, spreading from the given point (CSS pixels). */
	open(origin: { x: number; y: number }): Promise<void>;
	/** Remove the cubes again, retreating towards the given point. */
	close(origin: { x: number; y: number }): Promise<void>;
	/** Highlight a menu row, or pass -1 to clear. */
	setHover(row: number): void;
	destroy(): void;
};

const vertexShader = /* glsl */ `
attribute float aRow;
varying vec3 vN;
varying vec2 vFaceUv;
varying float vRow;
void main() {
	vN = normal;
	vFaceUv = uv;
	vRow = aRow;
	gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4( position, 1.0 );
}
`;

const fragmentShader = /* glsl */ `
uniform vec3 uTop;
uniform vec3 uLeft;
uniform vec3 uRight;
uniform vec3 uLeftHot;
uniform vec3 uRightHot;
uniform vec3 uInk;
uniform float uHover;
varying vec3 vN;
varying vec2 vFaceUv;
varying float vRow;
void main() {
	float hot = 1.0 - step( 0.5, abs( vRow - uHover ) );
	vec3 col = vN.z > 0.5 ? uTop : ( vN.x > 0.5 ? mix( uRight, uRightHot, hot ) : mix( uLeft, uLeftHot, hot ) );
	vec2 e = min( vFaceUv, 1.0 - vFaceUv ) / max( fwidth( vFaceUv ), vec2( 1e-5 ) );
	float edge = 1.0 - smoothstep( 0.3, 1.5, min( e.x, e.y ) );
	gl_FragColor = vec4( mix( col, uInk, edge ), 1.0 );
	#include <colorspace_fragment>
}
`;

export function createMenu(
	canvas: HTMLCanvasElement,
	options: { rows: number; reducedMotion: boolean }
): MenuHandle {
	const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
	renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
	renderer.setClearColor(0x000000, 0);

	const scene = new THREE.Scene();
	const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 3000);
	camera.up.set(0, 0, 1);

	const hover = { value: -1 };
	const material = new THREE.ShaderMaterial({
		uniforms: {
			uTop: { value: new THREE.Color(pinkRamp[3]) },
			uLeft: { value: new THREE.Color(palette.pink) },
			uRight: { value: new THREE.Color(palette.aqua) },
			uLeftHot: { value: new THREE.Color(palette.white) },
			uRightHot: { value: new THREE.Color(palette.white) },
			uInk: { value: new THREE.Color(palette.ink) },
			uHover: hover
		},
		vertexShader,
		fragmentShader
	});

	const view = new THREE.Vector3(...VIEW_DIR);
	const right = new THREE.Vector3(...SCREEN_RIGHT);
	const up = new THREE.Vector3(...SCREEN_UP);

	let field: CubeField | undefined;
	/** Screen position of every cube, in CSS pixels, for the spreading wave. */
	let screen: { x: number; y: number }[] = [];
	let shown = false;

	// Build the shell of the block for the current viewport. The near top
	// corner of the block is the world origin; the block extends towards -x,
	// +y and -z from there.
	const build = () => {
		const w = window.innerWidth;
		const h = window.innerHeight;
		const { cornerX, cornerY, pixelsPerUnit } = menuLayout(w, h, options.rows);
		const viewW = w / pixelsPerUnit;
		const viewH = h / pixelsPerUnit;

		// Aim the camera so the block's corner lands on (cornerX, cornerY).
		const center = new THREE.Vector3()
			.addScaledVector(right, -(cornerX - w / 2) / pixelsPerUnit)
			.addScaledVector(up, (cornerY - h / 2) / pixelsPerUnit);
		camera.left = -viewW / 2;
		camera.right = viewW / 2;
		camera.top = viewH / 2;
		camera.bottom = -viewH / 2;
		camera.position.copy(center).addScaledVector(view, -1500);
		camera.lookAt(center);
		camera.updateProjectionMatrix();
		renderer.setSize(w, h, false);

		const cells: { x: number; y: number; z: number; row: number }[] = [];
		const p = new THREE.Vector3();
		const tryAdd = (x: number, y: number, z: number, row: number) => {
			p.set(x, y, z).sub(center);
			const sx = p.dot(right);
			const sy = p.dot(up);
			if (Math.abs(sx) > viewW / 2 + CELL || Math.abs(sy) > viewH / 2 + CELL) return;
			cells.push({ x, y, z, row });
			screen.push({ x: w / 2 + sx * pixelsPerUnit, y: h / 2 - sy * pixelsPerUnit });
		};
		screen = [];
		const half = CELL / 2;
		const SPAN = 80;
		for (let a = 0; a < SPAN; a++) {
			for (let b = 0; b < SPAN; b++) {
				// Top face.
				tryAdd(-half - CELL * a, half + CELL * b, -half, 0);
				if (b === 0) continue;
				// Each menu row is two cubes tall.
				const row = Math.floor(b / 2);
				// Right face (the +x side) and left face (the -y side).
				tryAdd(-half, half + CELL * a, -half - CELL * b, row);
				if (a > 0) tryAdd(-half - CELL * a, half, -half - CELL * b, row);
			}
		}

		if (field) {
			scene.remove(field.mesh);
			field.dispose();
		}
		field = new CubeField(material, cells.length);
		const rows = new Float32Array(cells.length);
		cells.forEach((c, i) => {
			field!.add(c.x, c.y, c.z, palette.white);
			rows[i] = c.row;
		});
		field.mesh.geometry.setAttribute('aRow', new THREE.InstancedBufferAttribute(rows, 1));
		scene.add(field.mesh);
		if (shown) for (let i = 0; i < cells.length; i++) field.animate(i, 1, 0, 0);
	};

	let frame = 0;
	let settle: (() => void) | undefined;
	const render = () => renderer.render(scene, camera);
	const loop = () => {
		const moving = field?.update(performance.now() / 1000) ?? false;
		render();
		if (moving) {
			frame = requestAnimationFrame(loop);
		} else {
			frame = 0;
			settle?.();
			settle = undefined;
		}
	};
	const run = () =>
		new Promise<void>((resolve) => {
			settle?.();
			settle = resolve;
			if (!frame) frame = requestAnimationFrame(loop);
		});

	// The cubes spread across the screen as a wave starting at `origin`.
	const sweep = (origin: { x: number; y: number }, to: 0 | 1) => {
		if (!field) return Promise.resolve();
		const now = performance.now() / 1000;
		const reach = Math.hypot(window.innerWidth, window.innerHeight);
		screen.forEach((s, i) => {
			if (options.reducedMotion) {
				field!.animate(i, to, now, 0);
				return;
			}
			const d = Math.hypot(s.x - origin.x, s.y - origin.y) / reach;
			const delay = (to ? d : 1 - d) * 0.8 + hash(i, 7, 3) * 0.14;
			field!.animate(i, to, now + delay, to ? 0.45 : 0.3);
		});
		return run();
	};

	const onResize = () => {
		build();
		render();
	};
	window.addEventListener('resize', onResize);
	build();

	return {
		open(origin) {
			shown = true;
			return sweep(origin, 1);
		},
		close(origin) {
			shown = false;
			return sweep(origin, 0);
		},
		setHover(row) {
			hover.value = row;
			if (!frame) render();
		},
		destroy() {
			cancelAnimationFrame(frame);
			settle?.();
			window.removeEventListener('resize', onResize);
			field?.dispose();
			material.dispose();
			renderer.dispose();
		}
	};
}
