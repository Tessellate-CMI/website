// The Chennai Mathematical Institute campus seen from above, simplified from
// the map: a crescent of wings around a courtyard, opening east onto a straight
// spine, with a fan-shaped lawn and an outer arc of buildings to the north-east.
// The plan is drawn around one centre, which is what makes it read like half a
// gear. Units are map pixels; x runs east and y north; angles are in degrees,
// counter-clockwise from east.
//
// Used flat (SVG) for the page wheel and extruded (three.js) for the campus
// model, so both always match. Six wings: one per page.

export type Sector = { r0: number; r1: number; a0: number; a1: number; h: number };
export type Rect = { x0: number; x1: number; y0: number; y1: number; h: number };

const WING_FROM = 100;
const WING_TO = 260;
const GAP = 4;
const WINGS = 6;
const step = (WING_TO - WING_FROM) / WINGS;

export const CAMPUS = {
	/** The crescent's wings, from the northern tip round to the southern one. */
	wings: Array.from({ length: WINGS }, (_, i): Sector => ({
		r0: 54,
		r1: 96,
		a0: WING_FROM + i * step + GAP / 2,
		a1: WING_FROM + (i + 1) * step - GAP / 2,
		h: 12
	})),
	/** The corridor ring that joins the wings on the courtyard side. */
	corridor: { r0: 44, r1: 54, a0: WING_FROM - 4, a1: WING_TO + 4, h: 9 } as Sector,
	/** The straight block that closes the crescent on the east. */
	spine: { x0: 2, x1: 14, y0: -82, y1: 80, h: 15 } as Rect,
	/** The fan-shaped lawn to the north-east. */
	lawn: { r0: 60, r1: 150, a0: 22, a1: 86, h: 0.6 } as Sector,
	/** The arc of buildings around the lawn. */
	arc: { r0: 150, r1: 172, a0: 14, a1: 64, h: 8 } as Sector,
	/** A small square building south of the crescent. */
	annexe: { x0: -48, x1: -26, y0: -116, y1: -94, h: 8 } as Rect
};

/** Outline of an annular sector as a closed list of points. */
export function sectorPoints(s: Sector, perDegree = 0.5): [number, number][] {
	const n = Math.max(2, Math.ceil((s.a1 - s.a0) * perDegree));
	const pts: [number, number][] = [];
	const at = (r: number, a: number): [number, number] => [
		r * Math.cos((a * Math.PI) / 180),
		r * Math.sin((a * Math.PI) / 180)
	];
	for (let i = 0; i <= n; i++) pts.push(at(s.r1, s.a0 + ((s.a1 - s.a0) * i) / n));
	for (let i = n; i >= 0; i--) pts.push(at(s.r0, s.a0 + ((s.a1 - s.a0) * i) / n));
	return pts;
}

/** Middle of a sector's outer edge, where its label goes. */
export function sectorTip(s: Sector, out = 0): [number, number] {
	const a = (((s.a0 + s.a1) / 2) * Math.PI) / 180;
	return [(s.r1 + out) * Math.cos(a), (s.r1 + out) * Math.sin(a)];
}
