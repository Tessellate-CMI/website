import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { palette } from './iso.ts';

// A small kit of factory parts in the scene's flat style: pipes, vats, a
// hopper, chimneys with puffs, tanks and a control panel. Each builder returns
// a list of coloured pieces; `assemble` merges a list into one geometry, so a
// whole installation costs a single draw call. Colours pick the shading: pink
// and aqua follow the Blender palette ramps, white stays unshaded. Pipes carry
// no colour: they are merged on their own and drawn with the pipe material.

export type V3 = [number, number, number];
type Axis = 'x' | 'y' | 'z';
type Piece = THREE.BufferGeometry;

const SEGMENTS = 28;
const { pink: PINK, aqua: AQUA, white: WHITE } = palette;

function paint(geometry: THREE.BufferGeometry, color: string, at: V3): Piece {
	const g = geometry.index ? geometry.toNonIndexed() : geometry;
	g.deleteAttribute('uv');
	g.translate(...at);
	const c = new THREE.Color(color);
	const colors = new Float32Array(g.getAttribute('position').count * 3);
	for (let i = 0; i < colors.length; i += 3) colors.set([c.r, c.g, c.b], i);
	g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
	return g;
}

/** Cylinder of radius r and length h along the given axis, centred on `at`. */
function cyl(r: number, h: number, at: V3, color: string, axis: Axis = 'z', rTop = r): Piece {
	const g = new THREE.CylinderGeometry(rTop, r, h, SEGMENTS);
	if (axis === 'z') g.rotateX(Math.PI / 2);
	else if (axis === 'x') g.rotateZ(Math.PI / 2);
	return paint(g, color, at);
}

function box(sx: number, sy: number, sz: number, at: V3, color: string): Piece {
	return paint(new THREE.BoxGeometry(sx, sy, sz), color, at);
}

function ball(r: number, at: V3, color: string, squash = 1): Piece {
	const g = new THREE.SphereGeometry(r, SEGMENTS, 18);
	g.scale(1, 1, squash);
	return paint(g, color, at);
}

/**
 * A smooth round pipe through the given points, as in the clock design: plain
 * tube, no flanges, and every corner rounded with a small bend (consecutive
 * points must differ along one axis only). The ends are open, so they should
 * finish inside whatever the pipe runs into. Drawn with the pipe material.
 */
export function pipe(points: V3[], radius = 0.8, bend = 1): Piece {
	// Sample the centre line: straight runs, with a quarter circle at each corner.
	const path: { p: THREE.Vector3; t: THREE.Vector3 }[] = [];
	const v = points.map((q) => new THREE.Vector3(...q));
	const dir = (n: number) => v[n + 1].clone().sub(v[n]).normalize();
	for (let n = 0; n < v.length; n++) {
		if (n === 0) path.push({ p: v[0].clone(), t: dir(0) });
		else if (n === v.length - 1) path.push({ p: v[n].clone(), t: dir(n - 1) });
		else {
			const a = dir(n - 1);
			const b = dir(n);
			const centre = v[n].clone().addScaledVector(a, -bend).addScaledVector(b, bend);
			const steps = 6;
			for (let s = 0; s <= steps; s++) {
				const angle = (s / steps) * (Math.PI / 2);
				path.push({
					p: centre
						.clone()
						.addScaledVector(a, Math.sin(angle) * bend)
						.addScaledVector(b, -Math.cos(angle) * bend),
					t: a.clone().multiplyScalar(Math.cos(angle)).addScaledVector(b, Math.sin(angle))
				});
			}
		}
	}
	// Sweep a ring along it, carrying the ring's orientation round each bend.
	const SIDES = 16;
	const normal = new THREE.Vector3(0, 0, 1);
	if (Math.abs(path[0].t.z) > 0.9) normal.set(1, 0, 0);
	const turn = new THREE.Quaternion();
	const binormal = new THREE.Vector3();
	const position: number[] = [];
	const normals: number[] = [];
	const index: number[] = [];
	path.forEach(({ p, t }, n) => {
		if (n > 0) normal.applyQuaternion(turn.setFromUnitVectors(path[n - 1].t, t));
		binormal.crossVectors(t, normal);
		for (let s = 0; s < SIDES; s++) {
			const angle = (s / SIDES) * Math.PI * 2;
			const x = Math.cos(angle);
			const y = Math.sin(angle);
			const nx = normal.x * x + binormal.x * y;
			const ny = normal.y * x + binormal.y * y;
			const nz = normal.z * x + binormal.z * y;
			position.push(p.x + nx * radius, p.y + ny * radius, p.z + nz * radius);
			normals.push(nx, ny, nz);
			if (n > 0) {
				const a = (n - 1) * SIDES + s;
				const b = (n - 1) * SIDES + ((s + 1) % SIDES);
				index.push(a, b, a + SIDES, b, b + SIDES, a + SIDES);
			}
		}
	});
	const geometry = new THREE.BufferGeometry();
	geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
	geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
	geometry.setIndex(index);
	return geometry;
}

/**
 * Pipes side by side, as they run in the clock design: `count` copies of the
 * path, each shifted by a multiple of `step`.
 */
export function pipes(points: V3[], step: V3, count = 3, radius = 0.8): Piece[] {
	const out: Piece[] = [];
	for (let n = 0; n < count; n++) {
		const k = n - (count - 1) / 2;
		out.push(
			pipe(
				points.map(([x, y, z]) => [x + step[0] * k, y + step[1] * k, z + step[2] * k]),
				radius
			)
		);
	}
	return out;
}

/** Open vats in a row, each topped with foam, like the vats in the reference drawing. */
export function vats(at: V3, count: number, spacing: number, along: 'x' | 'y' = 'x'): Piece[] {
	const out: Piece[] = [];
	for (let n = 0; n < count; n++) {
		const x = at[0] + (along === 'x' ? n * spacing : 0);
		const y = at[1] + (along === 'y' ? -n * spacing : 0);
		const z = at[2];
		const body = n % 2 ? AQUA : PINK;
		out.push(cyl(4.4, 7, [x, y, z + 3.5], body));
		out.push(cyl(4.8, 1, [x, y, z + 6.6], n % 2 ? PINK : AQUA));
		out.push(cyl(5.0, 1, [x, y, z + 0.6], n % 2 ? PINK : AQUA));
		// Foam: a few overlapping white blobs.
		const blobs: [number, number, number, number][] = [
			[0, 0, 8.4, 2.6],
			[2.1, 0.8, 7.6, 1.9],
			[-1.9, 1.2, 7.5, 1.7],
			[0.6, -2.1, 7.5, 1.8],
			[-1.2, -1.4, 9.6, 1.3]
		];
		for (const [dx, dy, dz, r] of blobs) out.push(ball(r, [x + dx, y + dy, z + dz], WHITE));
	}
	return out;
}

/** A funnel on four legs with an outlet at the bottom. */
export function hopper(at: V3): Piece[] {
	const [x, y, z] = at;
	const out: Piece[] = [
		cyl(1.5, 7, [x, y, z + 8.5], PINK, 'z', 6),
		cyl(6.3, 1, [x, y, z + 12.2], AQUA),
		cyl(1.5, 4.4, [x, y, z + 3.2], PINK)
	];
	for (const [dx, dy] of [
		[4.4, 4.4],
		[-4.4, 4.4],
		[4.4, -4.4],
		[-4.4, -4.4]
	]) {
		out.push(box(0.9, 0.9, 11.8, [x + dx, y + dy, z + 5.9], AQUA));
	}
	return out;
}

/** A banded chimney with three puffs of smoke above it. */
export function chimney(at: V3, height: number): Piece[] {
	const [x, y, z] = at;
	return [
		cyl(2.7, height, [x, y, z + height / 2], PINK),
		cyl(3.2, 1.2, [x, y, z + height * 0.35], AQUA),
		cyl(3.2, 1.2, [x, y, z + height * 0.7], AQUA),
		cyl(3.1, 1.2, [x, y, z + height - 0.6], AQUA),
		ball(3.1, [x, y, z + height + 4], WHITE),
		ball(2.5, [x + 1.2, y + 2.6, z + height + 8], WHITE),
		ball(1.9, [x - 0.6, y + 4.6, z + height + 11.4], WHITE)
	];
}

/** An upright tank with a domed top and a band. */
export function tank(at: V3, radius: number, height: number, color = AQUA): Piece[] {
	const [x, y, z] = at;
	const band = color === AQUA ? PINK : AQUA;
	return [
		cyl(radius, height, [x, y, z + height / 2], color),
		ball(radius, [x, y, z + height], color, 0.45),
		cyl(radius * 1.07, 1.2, [x, y, z + height * 0.55], band),
		cyl(radius * 1.07, 1.2, [x, y, z + 0.6], band),
		cyl(1.1, 3, [x, y, z + height + radius * 0.45 + 1], band)
	];
}

/**
 * A control panel: a framed screen between two strips of lights, on two
 * posts. It faces -y; pass `turn` (radians about the vertical) to face it
 * another way.
 */
export function panel(at: V3, turn = 0): Piece[] {
	const out: Piece[] = [
		cyl(0.9, 9, [-7, 0, 4.5], AQUA),
		cyl(0.9, 9, [7, 0, 4.5], AQUA),
		box(24, 2.2, 14, [0, 0, 16], PINK),
		box(15, 0.8, 10, [0, -1.3, 16], WHITE)
	];
	const lights = [PINK, WHITE, AQUA, WHITE, PINK];
	lights.forEach((color, n) => {
		for (const side of [-1, 1]) {
			// Lights on the pink frame alternate so each stands out against it.
			const c = color === PINK ? AQUA : color;
			out.push(
				ball(
					0.8,
					[side * 9.9, -1.2, 11.6 + n * 2.2],
					side < 0 ? c : lights[4 - n] === PINK ? AQUA : lights[4 - n]
				)
			);
		}
	});
	for (const g of out) {
		g.rotateZ(turn);
		g.translate(...at);
	}
	return out;
}

/** Merge pieces into one geometry. */
export function assemble(pieces: Piece[]): THREE.BufferGeometry {
	const merged = mergeGeometries(pieces);
	for (const p of pieces) p.dispose();
	return merged;
}
