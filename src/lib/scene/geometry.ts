import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import glyphData from './data/glyphs.json';
import logoData from './data/logo.json';
import { palette } from './iso.ts';

type Glyph = { adv: number; shapes: { o: number[]; h: number[][] }[] };
type GlyphSet = Record<string, Glyph>;
const fonts = glyphData as unknown as Record<'heavy' | 'regular', GlyphSet>;

/**
 * Extruded lettering built from outlines exported from the FUNGIS fonts
 * (see data/glyphs.json; only the glyphs used in the hero are included).
 * The result is in "text space": x runs along the text, y is up, the front
 * face sits at z = 0 and the body extends back to z = -depth.
 */
export function textGeometry(
	text: string,
	font: 'heavy' | 'regular',
	scaleX: number,
	scaleY: number,
	depth: number
): THREE.BufferGeometry {
	const shapes: THREE.Shape[] = [];
	let pen = 0;
	const points = (flat: number[]) => {
		const out: THREE.Vector2[] = [];
		for (let i = 0; i < flat.length; i += 2) {
			out.push(new THREE.Vector2((flat[i] + pen) * scaleX, flat[i + 1] * scaleY));
		}
		return out;
	};
	for (const ch of text) {
		const glyph = fonts[font][ch];
		if (!glyph) continue;
		for (const s of glyph.shapes) {
			const shape = new THREE.Shape(points(s.o));
			for (const h of s.h) shape.holes.push(new THREE.Path(points(h)));
			shapes.push(shape);
		}
		pen += glyph.adv;
	}
	const geometry = new THREE.ExtrudeGeometry(shapes, { depth, bevelEnabled: false });
	geometry.translate(0, 0, -depth);
	return geometry;
}

/** The three interlocking loops of the logo, from the mesh in the Blender file. */
export function logoGeometry(): THREE.BufferGeometry {
	const { positions, faces, materials } = logoData as {
		positions: number[];
		faces: number[][];
		materials: number[];
	};
	const colors = [palette.pink, palette.white, palette.aqua].map((c) => new THREE.Color(c));
	const pos: number[] = [];
	const col: number[] = [];
	faces.forEach((face, f) => {
		const c = colors[materials[f] % colors.length];
		for (const v of face) {
			pos.push(positions[v * 3], positions[v * 3 + 1], positions[v * 3 + 2]);
			col.push(c.r, c.g, c.b);
		}
	});
	const geometry = new THREE.BufferGeometry();
	geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
	geometry.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
	geometry.computeVertexNormals();
	return geometry;
}

/** Same shape with shared, smoothed normals, so an inverted hull has no gaps at corners. */
export function hullGeometry(source: THREE.BufferGeometry): THREE.BufferGeometry {
	const g = new THREE.BufferGeometry();
	g.setAttribute('position', source.getAttribute('position').clone());
	if (source.index) g.setIndex(source.index.clone());
	const merged = mergeVertices(g, 1e-3);
	merged.computeVertexNormals();
	return merged;
}

/** Axis-aligned rectangle given a corner and two edge vectors. */
export function quadGeometry(
	origin: [number, number, number],
	u: [number, number, number],
	v: [number, number, number]
): THREE.BufferGeometry {
	const o = new THREE.Vector3(...origin);
	const a = new THREE.Vector3(...u);
	const b = new THREE.Vector3(...v);
	const p = [o, o.clone().add(a), o.clone().add(a).add(b), o.clone().add(b)];
	const geometry = new THREE.BufferGeometry();
	geometry.setAttribute(
		'position',
		new THREE.Float32BufferAttribute(
			p.flatMap((q) => [q.x, q.y, q.z]),
			3
		)
	);
	geometry.setIndex([0, 1, 2, 0, 2, 3]);
	geometry.computeVertexNormals();
	return geometry;
}
