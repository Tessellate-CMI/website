import * as THREE from 'three';
import { mergePositions } from './edges.ts';
import glyphData from './data/glyphs.json';
import logoData from './data/logo.json';
import { palette } from './iso.ts';

type Glyph = { adv: number; shapes: { o: number[]; h: number[][] }[] };
type GlyphSet = Record<string, Glyph>;
/** Bold has only the digits (for the clock). */
export type Font = 'heavy' | 'regular' | 'bold';
const fonts = glyphData as unknown as Record<Font, GlyphSet>;

/**
 * Extruded lettering built from outlines exported from the FUNGIS fonts
 * (see data/glyphs.json: capitals A-Z, digits and the colon in Heavy and
 * Regular, and of FUNGIS Bold only the digits, which the clock uses). Any
 * other character is skipped (a space still takes room).
 * The result is in "text space": x runs along the text, y is up, the front
 * face sits at z = 0 and the body extends back to z = -depth.
 */
export function textGeometry(
	text: string,
	font: Font,
	scaleX: number,
	scaleY: number,
	depth: number,
	/** A chamfer round the front face's edges, in scene units (none by default). */
	bevel = 0,
	/** Extra space after each letter, in the font's units (a cap is 0.75). */
	tracking = 0
): THREE.BufferGeometry {
	const shapes = textShapes(text, font, scaleX, scaleY, tracking);
	const geometry = new THREE.ExtrudeGeometry(
		shapes,
		bevel > 0
			? {
					depth: depth - bevel,
					bevelEnabled: true,
					bevelThickness: bevel,
					bevelSize: bevel * 0.7,
					bevelOffset: -bevel * 0.7,
					bevelSegments: 1
				}
			: { depth, bevelEnabled: false }
	);
	// (With a bevel the solid runs from -bevel to depth; either way its front ends at 0.)
	geometry.translate(0, 0, -depth);
	return geometry;
}

/**
 * The outlines textGeometry extrudes, in text space (its baseline at y = 0),
 * moved by (x, y): for lettering cut into something rather than standing on it.
 */
export function textShapes(
	text: string,
	font: Font,
	scaleX: number,
	scaleY: number,
	/** Extra space after each letter, in the font's units (a cap is 0.75). */
	tracking = 0,
	x = 0,
	y = 0
): THREE.Shape[] {
	const shapes: THREE.Shape[] = [];
	let pen = 0;
	const points = (flat: number[]) => {
		const out: THREE.Vector2[] = [];
		for (let i = 0; i < flat.length; i += 2) {
			out.push(new THREE.Vector2((flat[i] + pen) * scaleX + x, flat[i + 1] * scaleY + y));
		}
		return out;
	};
	for (const ch of text) {
		const glyph = fonts[font][ch];
		if (!glyph) {
			// No outline for a space, but it still takes room.
			if (ch === ' ') pen += 0.28;
			continue;
		}
		for (const s of glyph.shapes) {
			const shape = new THREE.Shape(points(s.o));
			for (const h of s.h) shape.holes.push(new THREE.Path(points(h)));
			shapes.push(shape);
		}
		pen += glyph.adv + tracking;
	}
	return shapes;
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
	const merged = mergePositions(g, 1e-3);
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
