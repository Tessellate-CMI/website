import * as THREE from 'three';

// three.js's EdgesGeometry and mergeVertices, made quicker. Both find
// vertices that share a place by turning each one's rounded coordinates into
// a string; a page's world builds the ink lines and outline hulls of a few
// hundred solids this way, and that string building took about 270 ms of the
// world's build on every page. These number each distinct place once instead
// (a lookup by its rounded coordinates) and otherwise follow three.js step by
// step: the same rounding, the same order, the same arithmetic, so what they
// make is exactly what three.js makes (r187).

/** Numbers each distinct (x, y, z) of integers, in the order first seen. */
class Places {
	private map = new Map<number, Map<number, Map<number, number>>>();
	private count = 0;
	id(x: number, y: number, z: number): number {
		let a = this.map.get(x);
		if (!a) this.map.set(x, (a = new Map()));
		let b = a.get(y);
		if (!b) a.set(y, (b = new Map()));
		let n = b.get(z);
		if (n === undefined) b.set(z, (n = this.count++));
		return n;
	}
}

// (Vertex ids stay far below this, so a pair of them makes one exact number.)
const PAIR = 2 ** 26;
const triangle = new THREE.Triangle();
const normal = new THREE.Vector3();
const v0 = new THREE.Vector3();

/** The same as `new THREE.EdgesGeometry(geometry, thresholdAngle)`. */
export function edgesGeometry(geometry: THREE.BufferGeometry, thresholdAngle = 1) {
	const precision = Math.pow(10, 4);
	const thresholdDot = Math.cos(THREE.MathUtils.DEG2RAD * thresholdAngle);
	const indexAttr = geometry.getIndex();
	const positionAttr = geometry.getAttribute('position');
	const indexCount = indexAttr ? indexAttr.count : positionAttr.count;
	const places = new Places();
	const index = [0, 0, 0];
	const ids = [0, 0, 0];
	const corners = [triangle.a, triangle.b, triangle.c];
	// An edge seen once so far: its key (start, end) → its record, or -1 once
	// its other side has been seen. (A Map keeps the order edges came in.)
	const edges = new Map<number, number>();
	const from: number[] = [];
	const to: number[] = [];
	const normals: number[] = [];
	const vertices: number[] = [];
	for (let i = 0; i < indexCount; i += 3) {
		for (let j = 0; j < 3; j++) {
			index[j] = indexAttr ? indexAttr.getX(i + j) : i + j;
			const c = corners[j].fromBufferAttribute(positionAttr, index[j]);
			// (Map keys equate -0 and 0, as the strings "0" and "-0" of
			// Math.round's results do not differ either: "${-0}" is "0".)
			ids[j] = places.id(
				Math.round(c.x * precision),
				Math.round(c.y * precision),
				Math.round(c.z * precision)
			);
		}
		triangle.getNormal(normal);
		if (ids[0] === ids[1] || ids[1] === ids[2] || ids[2] === ids[0]) continue;
		for (let j = 0; j < 3; j++) {
			const k = (j + 1) % 3;
			const hash = ids[j] * PAIR + ids[k];
			const reverse = ids[k] * PAIR + ids[j];
			const sibling = edges.get(reverse);
			if (sibling !== undefined && sibling >= 0) {
				const s = sibling * 3;
				if (
					normal.x * normals[s] + normal.y * normals[s + 1] + normal.z * normals[s + 2] <=
					thresholdDot
				) {
					const a = corners[j];
					const b = corners[k];
					vertices.push(a.x, a.y, a.z, b.x, b.y, b.z);
				}
				edges.set(reverse, -1);
			} else if (!edges.has(hash)) {
				edges.set(hash, from.length);
				from.push(index[j]);
				to.push(index[k]);
				normals.push(normal.x, normal.y, normal.z);
			}
		}
	}
	for (const e of edges.values()) {
		if (e < 0) continue;
		v0.fromBufferAttribute(positionAttr, from[e]);
		vertices.push(v0.x, v0.y, v0.z);
		v0.fromBufferAttribute(positionAttr, to[e]);
		vertices.push(v0.x, v0.y, v0.z);
	}
	const edgesOut = new THREE.BufferGeometry();
	edgesOut.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
	return edgesOut;
}

/**
 * The same as BufferGeometryUtils.mergeVertices(geometry, tolerance) for a
 * geometry whose only attribute is its position (as an outline hull's is).
 */
export function mergePositions(geometry: THREE.BufferGeometry, tolerance = 1e-4) {
	const positions = geometry.getAttribute('position') as THREE.BufferAttribute;
	if (Object.keys(geometry.attributes).length !== 1 || !positions.isBufferAttribute)
		throw new Error('mergePositions: position only');
	tolerance = Math.max(tolerance, Number.EPSILON);
	const indices = geometry.getIndex();
	const vertexCount = indices ? indices.count : positions.count;
	const halfTolerance = tolerance * 0.5;
	const exponent = Math.log10(1 / tolerance);
	const hashMultiplier = Math.pow(10, exponent);
	const hashAdditive = halfTolerance * hashMultiplier;
	const places = new Places();
	const sourceIndices: number[] = [];
	const newIndices: number[] = [];
	for (let i = 0; i < vertexCount; i++) {
		const index = indices ? indices.getX(i) : i;
		const n = places.id(
			Math.trunc(positions.getX(index) * hashMultiplier + hashAdditive),
			Math.trunc(positions.getY(index) * hashMultiplier + hashAdditive),
			Math.trunc(positions.getZ(index) * hashMultiplier + hashAdditive)
		);
		if (n === sourceIndices.length) sourceIndices.push(index);
		newIndices.push(n);
	}
	const result = geometry.clone();
	const source = positions.array;
	const array = new (source.constructor as Float32ArrayConstructor)(sourceIndices.length * 3);
	for (let i = 0; i < sourceIndices.length; i++)
		for (let j = 0; j < 3; j++) array[i * 3 + j] = source[sourceIndices[i] * 3 + j];
	const attribute = new (positions.constructor as typeof THREE.BufferAttribute)(
		array,
		3,
		positions.normalized
	);
	attribute.setUsage(positions.usage);
	attribute.name = positions.name;
	attribute.gpuType = positions.gpuType;
	result.setAttribute('position', attribute);
	result.setIndex(newIndices);
	return result;
}
