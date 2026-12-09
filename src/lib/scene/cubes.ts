import * as THREE from 'three';
import { CELL } from './iso.ts';
import { cubeGrowGlsl } from './materials/glsl/cube-grow.ts';

type Cube = {
	x: number;
	y: number;
	z: number;
	/** Full size of this instance relative to the pool's geometry. */
	size: number;
	/** The scale it is at, or is growing to (1 = full size, 0 = gone). */
	scale: number;
};

/** An edge mask that draws every edge of the three faces the camera sees. */
export const ALL_EDGES = 0xfff;

/**
 * The time the cubes' growing is drawn at, in seconds (the same clock the
 * world passes to animate and update). Shared by every pool's material.
 */
export const growTime = { value: 0 };

/**
 * Let a material grow a pool's cubes on the GPU: its vertex shader must
 * include cubeGrowGlsl and scale by cubeGrow() under CUBE_GROW.
 */
export function useCubeGrow(material: THREE.ShaderMaterial) {
	material.defines = { ...material.defines, CUBE_GROW: '' };
	material.uniforms.uGrowTime = growTime;
	material.needsUpdate = true;
}

/** The shadow pass's material for growing cubes: three's own, plus the growing. */
let growingDepthMaterial: THREE.MeshDepthMaterial | null = null;
function depthMaterialForGrowing() {
	if (growingDepthMaterial) return growingDepthMaterial;
	growingDepthMaterial = new THREE.MeshDepthMaterial();
	growingDepthMaterial.onBeforeCompile = (shader) => {
		shader.uniforms.uGrowTime = growTime;
		shader.vertexShader =
			'#define CUBE_GROW\n' +
			cubeGrowGlsl +
			shader.vertexShader.replace(
				'#include <begin_vertex>',
				'#include <begin_vertex>\n\ttransformed *= cubeGrow();'
			);
	};
	return growingDepthMaterial;
}

/**
 * A pool of instanced solids that can each grow in or shrink out. By default
 * the solid is one grid cube; pass another geometry for cones, spheres and so
 * on. All instances share one draw call.
 *
 * Growing is done on the GPU: animate() writes the cube's start time,
 * duration and scales once, and the shader works out its size each frame
 * from growTime. Each instance's matrix holds where it stands and its full
 * size (other code moves cubes by writing the matrix's z directly).
 */
export class CubeField {
	readonly mesh: THREE.InstancedMesh;
	readonly cubes: Cube[] = [];
	private color = new THREE.Color();
	/** When the last cube still growing finishes (0: none growing). */
	private growsUntil = 0;

	/**
	 * Which edges of each instance's faces get a line, for materials made with
	 * `edgeMask` (see page-world/edge-masks.ts). Every edge until set.
	 */
	edges: THREE.InstancedBufferAttribute;
	/** Each instance's growing: start time, duration, start scale, end scale. */
	grow: THREE.InstancedBufferAttribute;

	constructor(material: THREE.ShaderMaterial, capacity: number, geometry?: THREE.BufferGeometry) {
		const g = geometry ?? new THREE.BoxGeometry(CELL, CELL, CELL);
		this.edges = new THREE.InstancedBufferAttribute(new Float32Array(capacity).fill(ALL_EDGES), 1);
		g.setAttribute('aEdges', this.edges);
		this.grow = new THREE.InstancedBufferAttribute(new Float32Array(capacity * 4), 4);
		g.setAttribute('aGrow', this.grow);
		useCubeGrow(material);
		this.mesh = new THREE.InstancedMesh(g, material, capacity);
		this.mesh.customDepthMaterial = depthMaterialForGrowing();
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
		this.cubes.push({ x, y, z, size, scale: 0 });
		this.mesh.count = i + 1;
		this.edges.array[i] = ALL_EDGES;
		this.setColor(i, color);
		this.writeMatrix(i, 0);
		this.writeGrow(i, 0, 0, 1, 1);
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

		const grow = new Float32Array(capacity * 4);
		grow.set(this.grow.array);
		this.grow = new THREE.InstancedBufferAttribute(grow, 4);
		this.mesh.geometry.setAttribute('aGrow', this.grow);
	}

	setColor(i: number, color: string) {
		this.mesh.setColorAt(i, this.color.set(color));
		if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
	}

	/** Remove every instance, so the pool can be refilled. */
	clear() {
		this.cubes.length = 0;
		this.growsUntil = 0;
		this.mesh.count = 0;
	}

	/**
	 * Animate instance i to the given scale (1 = full size, 0 = gone), from
	 * `start` for `duration` seconds. It grows from the scale its last
	 * animation ends at.
	 */
	animate(i: number, to: number, start: number, duration: number) {
		const c = this.cubes[i];
		const from = c.scale;
		c.scale = to;
		if (duration <= 0) {
			this.writeMatrix(i, to);
			this.writeGrow(i, 0, 0, 1, 1);
		} else {
			// Full size in the matrix; the shader scales it down while it grows.
			this.writeMatrix(i, 1);
			this.writeGrow(i, start, duration, from, to);
			this.growsUntil = Math.max(this.growsUntil, start + duration);
		}
		this.mesh.instanceMatrix.needsUpdate = true;
		this.grow.needsUpdate = true;
	}

	/**
	 * Call every frame with the time now. Moves growTime on while any cube is
	 * still growing. Returns true while one is.
	 */
	update(now: number): boolean {
		if (this.growsUntil === 0) return false;
		growTime.value = now;
		if (now < this.growsUntil) return true;
		// The last frame: drawn at the end of the growing.
		this.growsUntil = 0;
		return false;
	}

	private writeMatrix(i: number, s: number) {
		const c = this.cubes[i];
		const m = this.mesh.instanceMatrix.array;
		const o = i * 16;
		m.fill(0, o, o + 16);
		m[o] = m[o + 5] = m[o + 10] = s * c.size;
		m[o + 12] = c.x;
		m[o + 13] = c.y;
		m[o + 14] = c.z;
		m[o + 15] = 1;
	}

	private writeGrow(i: number, start: number, duration: number, from: number, to: number) {
		const a = this.grow.array;
		a[i * 4] = start;
		a[i * 4 + 1] = duration;
		a[i * 4 + 2] = from;
		a[i * 4 + 3] = to;
	}

	dispose() {
		this.mesh.geometry.dispose();
		this.mesh.dispose();
	}
}
