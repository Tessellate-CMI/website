// Simple exhibits built from the key art's shapes, each something from the
// fest itself: the integral (Integration Bee), the cube (Cube Open), the rook
// (chess), dice (board games), a goal and ball (sport), speakers (DJ night),
// a lectern (talks) and a film reel (short films). Most stations show a model
// from Blender instead (stations.ts); these stand in when it cannot load, and
// make the stations that have no model.

import * as THREE from 'three';
import { CAMPUS, sectorPoints, type Rect, type Sector } from '../campus.ts';
import { gearGeometry, radiusOf } from '../clockwork.ts';
import { turnLogo, type Kit } from './kit.ts';
import type { StationKind } from './types.ts';

/** Something that turns all the time (the About page's gears). */
export type Spinner = { mesh: THREE.Object3D; rate: number; phase?: number };

/** Build `kind`'s exhibit into `g`, any size (the caller scales it to fit). */
export function buildFallbackExhibit(
	kit: Kit,
	kind: StationKind,
	g: THREE.Group,
	spinners: Spinner[]
) {
	const things = fallbackThings(kit);
	/** A group standing at (x, y) in `parent`, turned by `turn`. */
	const at = (parent: THREE.Group, x: number, y: number, turn = 0) => {
		const holder = new THREE.Group();
		holder.position.set(x, y, 0);
		holder.rotation.z = turn;
		parent.add(holder);
		return holder;
	};
	const { materials: m } = kit;
	switch (kind) {
		// About: one thing for each strand. Contest, play, compete, perform, think.
		case 'strands':
			things.integral(at(g, -12, 9));
			things.dice(at(g, 0, 9));
			things.goal(at(g, 12, 9));
			things.speaker(at(g, -6, -7));
			things.lectern(at(g, 8, -7));
			return;
		// Home: the four events Tessellate is known for.
		case 'bigfour':
			things.integral(at(g, -8, 8), 18);
			things.lectern(at(g, 8, 8));
			things.rubik(at(g, -8, -8));
			things.rook(at(g, 8, -8));
			return;
		// Home: a bit of everything else.
		case 'whatson':
			things.speaker(at(g, -8, 8));
			things.dice(at(g, 8, 8));
			things.goal(at(g, -8, -8));
			things.reel(at(g, 8, -8));
			return;
		case 'stems':
			things.lectern(at(g, -6, 0));
			things.integral(at(g, 7, 0), 15);
			return;
		// The Events page's categories.
		case 'contests':
			things.integral(at(g, -8, 8), 15);
			things.lectern(at(g, 8, -8));
			return;
		case 'gaming':
			things.dice(at(g, -8, 8));
			things.rubik(at(g, 8, -8));
			return;
		case 'sports':
			things.goal(at(g, 0, 0));
			return;
		case 'stage':
			things.speaker(at(g, -8, 8));
			things.reel(at(g, 8, -8));
			return;
		case 'campus':
			buildCampus(kit, g);
			return;
		// About: two gears in mesh, turning.
		case 'gears': {
			const a = 40;
			const b = 15;
			const big = kit.solid(gearGeometry(a, 1.6, 0.5), m.aqua, new THREE.Group(), { cast: false });
			const small = kit.solid(gearGeometry(b, 1.6, 0.5), m.white, new THREE.Group(), {
				cast: false
			});
			const holderA = new THREE.Group();
			const holderB = new THREE.Group();
			holderA.add(big);
			holderB.add(small);
			holderB.position.x = radiusOf(a) + radiusOf(b);
			g.add(holderA, holderB);
			spinners.push({ mesh: big, rate: 1 / a }, { mesh: small, rate: -1 / b, phase: Math.PI / b });
			return;
		}
		// About: the people behind the fest, under its logo.
		case 'team': {
			const holder = new THREE.Group();
			holder.add(kit.logoMesh());
			holder.scale.setScalar(5);
			turnLogo(holder, -Math.PI / 4);
			holder.position.z = 6;
			g.add(holder);
			kit.cylinder(9, 2, [0, 0, 0], m.aqua, g);
			return;
		}
		default: {
			// Every kind needs a case here: a new StationKind without one is a
			// type error on this line.
			const missing: never = kind;
			throw new Error(`No fallback exhibit for ${missing}`);
		}
	}
}

/** CMI's buildings, from campus.ts, as extruded blocks. */
function buildCampus(kit: Kit, g: THREE.Group) {
	const S = 0.24;
	const { materials: m } = kit;
	const sector = (s: Sector, material: THREE.Material) => {
		const shape = new THREE.Shape(sectorPoints(s).map(([x, y]) => new THREE.Vector2(x * S, y * S)));
		kit.solid(
			new THREE.ExtrudeGeometry(shape, { depth: s.h * S * 1.6, bevelEnabled: false }),
			material,
			g,
			{ edges: 25 }
		);
	};
	const rect = (r: Rect, material: THREE.Material) => {
		const h = r.h * S * 1.6;
		const geo = new THREE.BoxGeometry((r.x1 - r.x0) * S, (r.y1 - r.y0) * S, h);
		geo.translate(((r.x0 + r.x1) / 2) * S, ((r.y0 + r.y1) / 2) * S, h / 2);
		kit.solid(geo, material, g);
	};
	sector(CAMPUS.lawn, m.white);
	sector(CAMPUS.arc, m.pink);
	sector(CAMPUS.corridor, m.aqua);
	rect(CAMPUS.spine, m.aqua);
	rect(CAMPUS.annexe, m.pink);
	CAMPUS.wings.forEach((w) => sector(w, m.pink));
}

/** The things the exhibits are made of, each built into a group at its foot. */
function fallbackThings(kit: Kit) {
	const { materials: m, solid, box, cylinder } = kit;
	return {
		integral(g: THREE.Group, h = 16) {
			const pts = [
				[0.32, 0.93],
				[0.26, 1.0],
				[0.16, 0.99],
				[0.1, 0.9],
				[0.06, 0.6],
				[0.0, 0.3],
				[-0.05, 0.08],
				[-0.12, 0.0],
				[-0.22, 0.01],
				[-0.28, 0.08]
			].map(([x, z]) => new THREE.Vector3(x * h * 0.55, 0, z * h + h * 0.06));
			const holder = new THREE.Group();
			holder.rotation.z = Math.PI / 4; // face the viewer
			g.add(holder);
			solid(
				new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 100, h * 0.055, 16),
				m.textOuter,
				holder,
				{ edges: 0 }
			);
			for (const end of [pts[0], pts[pts.length - 1]]) {
				const ball = new THREE.SphereGeometry(h * 0.08, 20, 14);
				ball.translate(end.x, end.y, end.z);
				solid(ball, m.textFront, holder, { edges: 0 });
			}
		},
		rubik(g: THREE.Group) {
			const colours = [m.white, m.pink, m.aqua, m.blush];
			const s = 2.4;
			for (let x = 0; x < 3; x++)
				for (let y = 0; y < 3; y++)
					for (let z = 0; z < 3; z++)
						box(
							[s, s, s],
							[(x - 1) * (s + 0.12), (y - 1) * (s + 0.12), z * (s + 0.12)],
							colours[(x * 7 + y * 3 + z * 5) % 4],
							g
						);
		},
		rook(g: THREE.Group) {
			cylinder(3.6, 1.6, [0, 0, 0], m.white, g);
			cylinder(2.6, 7, [0, 0, 1.6], m.white, g, 2);
			cylinder(3, 1.4, [0, 0, 8.6], m.white, g);
			for (let k = 0; k < 4; k++) {
				const a = (k / 4) * Math.PI * 2;
				box([1.5, 1.5, 1.6], [Math.cos(a) * 2, Math.sin(a) * 2, 10], m.white, g);
			}
		},
		speaker(g: THREE.Group) {
			for (const [x, h] of [
				[-3.2, 11],
				[3.2, 8]
			]) {
				box([5.6, 5.2, h], [x, 0, 0], m.blush, g);
				const cone = new THREE.CylinderGeometry(1.9, 1.9, 0.6, 28);
				cone.translate(x, -2.9, h - 3.2);
				solid(cone, m.white, g, { edges: 40 });
			}
		},
		lectern(g: THREE.Group) {
			box([5, 4, 9], [0, 0, 0], m.blush, g);
			const top = new THREE.BoxGeometry(6.4, 5, 0.8);
			top.rotateX(-0.35);
			top.translate(0, -0.4, 9.6);
			solid(top, m.white, g);
			cylinder(0.3, 4.5, [1.8, 1, 9.6], m.white, g);
			const mic = new THREE.SphereGeometry(0.8, 16, 12);
			mic.translate(1.8, 1, 14.4);
			solid(mic, m.pink, g, { edges: 0 });
		},
		goal(g: THREE.Group) {
			const ball = new THREE.SphereGeometry(3.4, 32, 20);
			ball.translate(0, -2, 3.4);
			solid(ball, m.white, g, { edges: 0 });
			box([0.6, 0.6, 7], [-5, 3, 0], m.white, g);
			box([0.6, 0.6, 7], [5, 3, 0], m.white, g);
			box([10.6, 0.6, 0.6], [0, 3, 7], m.white, g);
		},
		reel(g: THREE.Group) {
			const disc = (y: number) => {
				const d = new THREE.CylinderGeometry(4.2, 4.2, 0.9, 40);
				d.translate(0, y, 4.6);
				solid(d, m.aqua, g, { edges: 40 });
			};
			disc(-1.2);
			disc(1.2);
			const hub = new THREE.CylinderGeometry(1.2, 1.2, 3.4, 20);
			hub.translate(0, 0, 4.6);
			solid(hub, m.white, g, { edges: 40 });
			box([1.2, 3, 0.6], [0, 0, 0], m.white, g);
		},
		dice(g: THREE.Group) {
			box([4.2, 4.2, 4.2], [-2.6, 0, 0], m.white, g);
			const tilted = box([4.2, 4.2, 4.2], [2.8, 0.8, 0], m.pink, g);
			tilted.rotation.z = 0.45;
		}
	};
}
