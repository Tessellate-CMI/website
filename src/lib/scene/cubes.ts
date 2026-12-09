import * as THREE from 'three';
import { CELL, clamp01, easeOutBack } from './iso.ts';

type Cube = {
	x: number;
	y: number;
	z: number;
	/** Full size of this instance relative to the pool's geometry. */
	size: number;
	scale: number;
	from: number;
	to: number;
	start: number;
	duration: number;
};

/** An edge mask that draws every edge of the three faces the camera sees. */
export const ALL_EDGES = 0xfff;

/**
 * A pool of instanced solids that can each grow in or shrink out. By default
 * the solid is one grid cube; pass another geometry for cones, spheres and so
 * on. All instances share one draw call, and only instances that are
 * mid-animation are touched each frame.
 */
export class CubeField {
	readonly mesh: THREE.InstancedMesh;
	readonly cubes: Cube[] = [];
	private active = new Set<number>();
	private color = new THREE.Color();

	/**
	 * Which edges of each instance's faces get a line, for materials made with
	 * `edgeMask` (see page-world/edge-masks.ts). Every edge until set.
	 */
	edges: THREE.InstancedBufferAttribute;

	constructor(material: THREE.Material, capacity: number, geometry?: THREE.BufferGeometry) {
		const g = geometry ?? new THREE.BoxGeometry(CELL, CELL, CELL);
		this.edges = new THREE.InstancedBufferAttribute(new Float32Array(capacity).fill(ALL_EDGES), 1);
		g.setAttribute('aEdges', this.edges);
		this.mesh = new THREE.InstancedMesh(g, material, capacity);
		this.mesh.count = 0;
		this.mesh.frustumCulled = false;
	}

	get capacity() {
		return this.mesh.instanceMatrix.count;
	}

	/** Add a hidden instance centred on (x, y, z). Returns its index, or -1 when full. */
	add(x: number, y: number, z: number, color: string, size = 1): number {
		const i = this.cubes.length;
		if (i >= this.capacity) return -1;
		this.cubes.push({ x, y, z, size, scale: 0, from: 0, to: 0, start: 0, duration: 0 });
		this.mesh.count = i + 1;
		this.edges.array[i] = ALL_EDGES;
		this.setColor(i, color);
		this.write(i, 0);
		return i;
	}

	/**
	 * Make room for at least `needed` instances, keeping the ones already in.
	 * The mesh stays the same object (other code holds on to it); only its
	 * buffers are replaced. Don't use it on a pool whose instanceMatrix is
	 * shared with another mesh (the props' outlines share theirs).
	 */
	ensureCapacity(needed: number) {
		if (needed <= this.capacity) return;
		const capacity = Math.ceil(needed * 1.25);
		// Free the old buffers on the GPU; the mesh uploads the new ones next frame.
		this.mesh.dispose();
		this.mesh.geometry.dispose();

		const matrices = new Float32Array(capacity * 16);
		matrices.set(this.mesh.instanceMatrix.array);
		this.mesh.instanceMatrix = new THREE.InstancedBufferAttribute(matrices, 16);

		if (this.mesh.instanceColor) {
			const colors = new Float32Array(capacity * 3);
			colors.set(this.mesh.instanceColor.array);
			this.mesh.instanceColor = new THREE.InstancedBufferAttribute(colors, 3);
		}

		const edges = new Float32Array(capacity).fill(ALL_EDGES);
		edges.set(this.edges.array);
		this.edges = new THREE.InstancedBufferAttribute(edges, 1);
		this.mesh.geometry.setAttribute('aEdges', this.edges);
	}

	setColor(i: number, color: string) {
		this.mesh.setColorAt(i, this.color.set(color));
		if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
	}

	/** Remove every instance, so the pool can be refilled. */
	clear() {
		this.cubes.length = 0;
		this.active.clear();
		this.mesh.count = 0;
	}

	/** Animate instance i to the given scale (1 = full size, 0 = gone). */
	animate(i: number, to: number, start: number, duration: number) {
		const c = this.cubes[i];
		c.from = c.scale;
		c.to = to;
		c.start = start;
		c.duration = duration;
		if (duration <= 0) {
			this.write(i, to);
			this.active.delete(i);
		} else {
			this.active.add(i);
		}
		this.mesh.instanceMatrix.needsUpdate = true;
	}

	/** Advance animations. Returns true while anything is still moving. */
	update(now: number): boolean {
		if (this.active.size === 0) return false;
		for (const i of this.active) {
			const c = this.cubes[i];
			const t = clamp01((now - c.start) / c.duration);
			if (t <= 0) continue;
			// Growing overshoots slightly; shrinking eases in.
			const e = c.to > c.from ? easeOutBack(t) : t * t * t;
			this.write(i, c.from + (c.to - c.from) * e);
			if (t >= 1) this.active.delete(i);
		}
		this.mesh.instanceMatrix.needsUpdate = true;
		return true;
	}

	private write(i: number, s: number) {
		const c = this.cubes[i];
		c.scale = s;
		const m = this.mesh.instanceMatrix.array;
		const o = i * 16;
		m.fill(0, o, o + 16);
		m[o] = m[o + 5] = m[o + 10] = s * c.size;
		m[o + 12] = c.x;
		m[o + 13] = c.y;
		m[o + 14] = c.z;
		m[o + 15] = 1;
	}

	dispose() {
		this.mesh.geometry.dispose();
		this.mesh.dispose();
	}
}
