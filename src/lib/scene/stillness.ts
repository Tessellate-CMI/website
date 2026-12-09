import * as THREE from 'three';

// Most of the time most of a page's world stands still: the text is being
// read, and what moves (the logo bobbing over its stand, the halo's rings,
// the clock's gears, an exhibit at work) covers a small part of the screen,
// or none of it. Drawing the whole picture again sixty or more times a
// second kept the GPU busy for nothing (10 to 20 ms a frame on a laptop's own
// graphics). So before each drawing, everything that decides the picture is
// read into lists of numbers: once for the canvas, the camera and the light,
// once for each material (its uniforms, as its compiled shader reads them),
// and once for each thing drawn in or near the view (where it stands, its
// shape and the version of its data, its materials). Compared with the last
// drawing:
//   - nothing changed: nothing is drawn, the canvas shows this picture already;
//   - only some things changed: only the rectangle of the screen they covered
//     and now cover is drawn again (with the strip their shadows may fall on,
//     out to the floor), the rest of the canvas kept as it was;
//   - the canvas, the camera or the light changed, or things over most of
//     the screen did: the whole picture is drawn.
// Drawn in a rectangle, each pixel comes out exactly as in a whole drawing:
// the shadow map is drawn whole each time it is drawn, and every pixel's
// shading is its own. The shadow map itself is drawn again only when
// something that casts a shadow moved (the clock's gears and the halo cast
// none). Things out of view count only near enough to throw a shadow into it.

export type Stillness = {
	/** Draw the frame, or as much of it as changed since the last drawing. */
	draw(): void;
	/** Draw the next frame whole whatever the lists say (a restored context, say). */
	invalidate(): void;
};

export type StillnessOptions = {
	/**
	 * How far (scene units) outside the view a moving thing that casts a
	 * shadow can still throw one into it.
	 */
	shadowReach: number;
	/** The lowest surface a shadow can fall on (scene z). */
	floor: number;
	/** Above this share of the screen, the whole picture is drawn. */
	most?: number;
};

/** Growable list of numbers. */
class Numbers {
	a = new Float64Array(8192);
	n = 0;
	push(v: number) {
		if (this.n === this.a.length) {
			const grown = new Float64Array(this.a.length * 2);
			grown.set(this.a);
			this.a = grown;
		}
		this.a[this.n++] = v;
	}
	pushAll(v: ArrayLike<number>) {
		for (let i = 0; i < v.length; i++) this.push(v[i]);
	}
	/** Whether [s0, s0 + len) here holds what [s1, s1 + len) of `b` does (NaN equal to NaN). */
	same(s0: number, b: Numbers, s1: number, len: number) {
		for (let i = 0; i < len; i++) {
			const x = this.a[s0 + i];
			const y = b.a[s1 + i];
			if (x !== y && !(x !== x && y !== y)) return false;
		}
		return true;
	}
}

/** One thing drawn, as seen at a drawing. */
type Seen = {
	start: number;
	length: number;
	/** Where its matrix is in the list. */
	matrix: number;
	/** Where the versions of its shape's data are in the list, and how many. */
	data: number;
	dataLength: number;
	geometry: THREE.BufferGeometry | null;
	geometryId: number;
	materials: THREE.Material[];
	shadow: boolean;
	instanced: boolean;
};

export function stillness(
	renderer: THREE.WebGLRenderer,
	scene: THREE.Scene,
	camera: THREE.Camera,
	options: StillnessOptions
): Stillness {
	// Without a kept drawing buffer the canvas is cleared after it is shown,
	// and a rectangle cannot be drawn over the rest.
	const keeps = !!renderer.getContext().getContextAttributes()?.preserveDrawingBuffer;
	// The shadow map is drawn only when something casting a shadow moved.
	renderer.shadowMap.autoUpdate = false;
	const most = options.most ?? 0.6;

	let list = new Numbers();
	let lastList = new Numbers();
	let seen = new Map<THREE.Object3D, Seen>();
	let lastSeen = new Map<THREE.Object3D, Seen>();
	let globalLength = 0;
	let lastGlobalLength = -1;
	const materialLists = new Map<THREE.Material, Numbers>();
	const scratch = new Numbers();
	const changedMaterials = new Set<THREE.Material>();
	const checkedMaterials = new Set<THREE.Material>();

	const frustum = new THREE.Frustum();
	const viewProjection = new THREE.Matrix4();
	const sphere = new THREE.Sphere();
	const size = new THREE.Vector2();
	const buffer = new THREE.Vector2();
	const sunTravel = new THREE.Vector3();
	const box = new THREE.Box3();
	const corner = new THREE.Vector3();
	const matrix = new THREE.Matrix4();
	let hasSun = false;

	const value = (into: Numbers, v: unknown, depth = 0): void => {
		if (typeof v === 'number') into.push(v);
		else if (typeof v === 'boolean') into.push(v ? 1 : 0);
		else if (v == null) into.push(NaN);
		else if (depth > 4) return;
		else if (Array.isArray(v) || ArrayBuffer.isView(v)) {
			const a = v as ArrayLike<unknown>;
			into.push(a.length);
			for (let i = 0; i < a.length; i++) value(into, a[i], depth + 1);
		} else if (typeof v === 'object') {
			const o = v as Record<string, unknown>;
			if (o.isTexture) {
				into.push(o.id as number);
				into.push(o.version as number);
			} else if (o.isMatrix4 || o.isMatrix3) into.pushAll((o as unknown as THREE.Matrix4).elements);
			else if (o.isColor) {
				const c = o as unknown as THREE.Color;
				into.push(c.r);
				into.push(c.g);
				into.push(c.b);
			} else if (typeof o.x === 'number') {
				into.push(o.x);
				into.push((o.y as number) ?? 0);
				into.push((o.z as number) ?? 0);
				into.push((o.w as number) ?? 0);
			} else for (const k in o) value(into, o[k], depth + 1);
		}
	};

	/** Read a material's list, and note whether it changed since the last drawing. */
	const checkMaterial = (m: THREE.Material) => {
		if (checkedMaterials.has(m)) return;
		checkedMaterials.add(m);
		const s = scratch;
		s.n = 0;
		s.push(m.version);
		s.push(m.visible ? 1 : 0);
		s.push(m.opacity);
		const c = (m as THREE.MeshBasicMaterial).color;
		if (c?.isColor) value(s, c);
		const uniforms = (m as THREE.ShaderMaterial).uniforms;
		if (uniforms) {
			// Only the uniforms the compiled shader reads (a material may carry
			// others, such as a clock no part of its shader looks at). Before its
			// first drawing, all of them.
			const used = (renderer.properties.get(m) as { uniformsList?: { id: string }[] }).uniformsList;
			if (used) for (const u of used) value(s, uniforms[u.id]?.value);
			else for (const k in uniforms) value(s, uniforms[k].value);
		}
		const last = materialLists.get(m);
		if (last && last.n === s.n && last.same(0, s, 0, s.n)) return;
		changedMaterials.add(m);
		const kept = last ?? new Numbers();
		kept.n = 0;
		kept.pushAll(s.a.subarray(0, s.n));
		materialLists.set(m, kept);
	};

	/** Read a thing drawn, if it is in or near the view. */
	const thing = (o: THREE.Object3D) => {
		const r = o as THREE.Mesh & THREE.InstancedMesh;
		const g = r.geometry ?? null;
		if (o.frustumCulled && g) {
			// An instanced mesh (a floor strip) has its own sphere round all its
			// instances; anything else, its shape's.
			if (r.isInstancedMesh) {
				if (!r.boundingSphere) r.computeBoundingSphere();
				sphere.copy(r.boundingSphere!);
			} else {
				if (!g.boundingSphere) g.computeBoundingSphere();
				sphere.copy(g.boundingSphere!);
			}
			sphere.applyMatrix4(o.matrixWorld);
			sphere.radius += o.castShadow ? options.shadowReach : 1;
			if (!frustum.intersectsSphere(sphere)) return;
		}
		const start = list.n;
		list.push(o.id);
		const at = list.n;
		list.pushAll(o.matrixWorld.elements);
		list.push(o.renderOrder);
		list.push(o.layers.mask);
		list.push(o.castShadow ? 1 : 0);
		list.push(o.receiveShadow ? 1 : 0);
		list.push(g?.id ?? -1);
		const data = list.n;
		if (g) {
			list.push(g.drawRange.start);
			list.push(g.drawRange.count);
			if (g.index) list.push(g.index.version);
			for (const k in g.attributes)
				list.push((g.attributes[k] as THREE.BufferAttribute).version ?? 0);
		}
		const dataLength = list.n - data;
		if (r.isInstancedMesh) {
			list.push(r.count);
			list.push(r.instanceMatrix.version);
			if (r.instanceColor) list.push(r.instanceColor.version);
		}
		const materials = (
			Array.isArray(r.material) ? r.material : r.material ? [r.material] : []
		) as THREE.Material[];
		for (const m of materials) {
			list.push(m.id);
			checkMaterial(m);
		}
		seen.set(o, {
			start,
			length: list.n - start,
			matrix: at,
			data,
			dataLength,
			geometry: g,
			geometryId: g?.id ?? -1,
			materials,
			shadow: o.castShadow,
			instanced: !!r.isInstancedMesh
		});
	};
	/** Read a light (it counts as the canvas's: a change to it redraws everything). */
	const light = (l: THREE.DirectionalLight) => {
		list.push(l.id);
		list.pushAll(l.matrixWorld.elements);
		list.push(l.intensity);
		value(list, l.color);
		if (l.target) list.pushAll(l.target.matrixWorld.elements);
		if (l.castShadow && l.shadow) {
			value(list, l.shadow.mapSize);
			list.push(l.shadow.bias);
			list.push(l.shadow.normalBias);
			list.pushAll(l.shadow.camera.projectionMatrix.elements);
			if (l.target && !hasSun) {
				hasSun = true;
				sunTravel
					.setFromMatrixPosition(l.target.matrixWorld)
					.sub(corner.setFromMatrixPosition(l.matrixWorld))
					.normalize();
			}
		}
	};
	const lights: THREE.Light[] = [];
	const things: THREE.Object3D[] = [];
	const gather = (o: THREE.Object3D) => {
		if (!o.visible) return;
		if ((o as THREE.Light).isLight) lights.push(o as THREE.Light);
		else if ((o as THREE.Mesh).isMesh || (o as THREE.Line).isLine || (o as THREE.Points).isPoints)
			things.push(o);
		for (const c of o.children) gather(c);
	};

	// The rectangle to draw, in the canvas's CSS pixels from its lower left.
	let x0 = 0;
	let y0 = 0;
	let x1 = 0;
	let y1 = 0;
	const reach = (p: THREE.Vector3) => {
		p.applyMatrix4(viewProjection);
		const x = ((p.x + 1) / 2) * size.x;
		const y = ((p.y + 1) / 2) * size.y;
		if (x < x0) x0 = x;
		if (x > x1) x1 = x;
		if (y < y0) y0 = y;
		if (y > y1) y1 = y;
	};
	/** Add what a thing covers (and, casting a shadow, where the shadow can fall) at a drawing. */
	const cover = (s: Seen, from: Numbers) => {
		const g = s.geometry;
		if (!g) return false;
		if (!g.boundingBox) g.computeBoundingBox();
		box.copy(g.boundingBox!);
		if (box.isEmpty()) return true;
		matrix.fromArray(from.a, s.matrix);
		for (let k = 0; k < 8; k++) {
			corner
				.set(
					k & 1 ? box.max.x : box.min.x,
					k & 2 ? box.max.y : box.min.y,
					k & 4 ? box.max.z : box.min.z
				)
				.applyMatrix4(matrix);
			const z = corner.z;
			if (s.shadow && hasSun && sunTravel.z < -1e-6 && z > options.floor) {
				const t = (options.floor - z) / sunTravel.z;
				const fx = corner.x + sunTravel.x * t;
				const fy = corner.y + sunTravel.y * t;
				reach(corner);
				reach(corner.set(fx, fy, options.floor));
			} else reach(corner);
		}
		return true;
	};

	let force = true;
	/** Whether something that casts a shadow moved (else the shadow map is kept). */
	let castersMoved = true;

	// The camera's matrices at the last drawing, to tell when it has moved.
	const lastCamera = new Float64Array(32);
	const cameraMoved = () => {
		const world = camera.matrixWorld.elements;
		const projection = camera.projectionMatrix.elements;
		let moved = false;
		for (let i = 0; i < 16; i++) {
			if (lastCamera[i] !== world[i]) moved = true;
			if (lastCamera[16 + i] !== projection[i]) moved = true;
			lastCamera[i] = world[i];
			lastCamera[16 + i] = projection[i];
		}
		return moved;
	};

	/** Plan the drawing: null for none, true for all of it, or a rectangle. */
	const plan = (): null | true | [number, number, number, number] => {
		// As the renderer does before it draws.
		if (scene.matrixWorldAutoUpdate) scene.updateMatrixWorld();
		if (camera.parent === null && camera.matrixWorldAutoUpdate) camera.updateMatrixWorld();
		viewProjection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
		frustum.setFromProjectionMatrix(viewProjection);
		renderer.getSize(size);

		// While the camera moves (the page scrolling, the menu closing in), the
		// whole picture is drawn anyway, so don't read every thing and material.
		// The frame after the camera stops is drawn whole too, and reads them again.
		if (cameraMoved()) {
			force = true;
			castersMoved = true;
			return true;
		}

		// Swap in the empty lists for this drawing.
		[list, lastList] = [lastList, list];
		[seen, lastSeen] = [lastSeen, seen];
		list.n = 0;
		seen.clear();
		checkedMaterials.clear();
		changedMaterials.clear();
		hasSun = false;

		renderer.getDrawingBufferSize(buffer);
		list.push(buffer.x);
		list.push(buffer.y);
		list.pushAll(camera.matrixWorld.elements);
		list.pushAll(camera.projectionMatrix.elements);
		value(list, scene.background);
		list.push(scene.overrideMaterial?.id ?? -1);
		lights.length = 0;
		things.length = 0;
		gather(scene);
		for (const l of lights) light(l as THREE.DirectionalLight);
		globalLength = list.n;
		for (const o of things) thing(o);
		castersMoved = false;

		const wasForced = force;
		force = false;
		if (wasForced || !keeps || globalLength !== lastGlobalLength) {
			lastGlobalLength = globalLength;
			return true;
		}
		lastGlobalLength = globalLength;
		if (!list.same(0, lastList, 0, globalLength)) return true;

		x0 = y0 = Infinity;
		x1 = y1 = -Infinity;
		let any = false;
		for (const [o, s] of seen) {
			const was = lastSeen.get(o);
			let dirty =
				!was || was.length !== s.length || !list.same(s.start, lastList, was.start, s.length);
			if (!dirty) for (const m of s.materials) if (changedMaterials.has(m)) dirty = true;
			if (!dirty) continue;
			any = true;
			if (s.shadow || was?.shadow) castersMoved = true;
			// A pool of instances, or a shape whose data changed in place
			// (its bounds unknown), is drawn whole.
			if (s.instanced || (was && was.instanced)) return true;
			if (was && was.geometryId === s.geometryId && !sameData(s, was)) return true;
			if (!cover(s, list)) return true;
			if (was && !cover(was, lastList)) return true;
		}
		for (const [o, was] of lastSeen) {
			if (seen.has(o)) continue;
			any = true;
			if (was.shadow) castersMoved = true;
			if (was.instanced || !cover(was, lastList)) return true;
		}
		if (!any) return null;
		// A few pixels more all round, for the ink's soft edges, the outline
		// hulls and a shadow's blurred edge.
		const pad = 8;
		x0 = Math.max(0, Math.floor(x0 - pad));
		y0 = Math.max(0, Math.floor(y0 - pad));
		x1 = Math.min(size.x, Math.ceil(x1 + pad));
		y1 = Math.min(size.y, Math.ceil(y1 + pad));
		if (x1 <= x0 || y1 <= y0) return null;
		if ((x1 - x0) * (y1 - y0) > most * size.x * size.y) return true;
		return [x0, y0, x1 - x0, y1 - y0];
	};
	/** Whether a thing's shape data is the same version as at the last drawing. */
	const sameData = (s: Seen, was: Seen) =>
		s.dataLength === was.dataLength && list.same(s.data, lastList, was.data, s.dataLength);

	return {
		draw() {
			const p = plan();
			if (!p) return;
			// (Drawn whole, everything may have moved.)
			renderer.shadowMap.needsUpdate = p === true || castersMoved;
			if (p === true) {
				renderer.render(scene, camera);
				return;
			}
			renderer.setScissor(p[0], p[1], p[2], p[3]);
			renderer.setScissorTest(true);
			renderer.render(scene, camera);
			renderer.setScissorTest(false);
		},
		invalidate() {
			force = true;
		}
	};
}
