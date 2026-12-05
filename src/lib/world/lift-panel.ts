// The menu trigger on phones: the tower is a lift, so the trigger is its call
// panel, standing in the screen's bottom-right corner where a thumb rests.
// Built as the gear machine is (rig.ts): a wall of aqua grid cubes on a white
// base, with a white plate on the wall. On the plate, the lift's display
// shows the open page's number on the tower's aqua number tile, and under it
// the call button, round and pink. The base's front says MENU on split-flap
// tiles. Pressed, the button goes in and lights (white) for a moment, and
// springs back.

import * as THREE from 'three';
import { CELL, palette } from '#lib/scene/iso.ts';
import { TILES } from '#lib/scene/page-world/menu/constants.ts';
import { flapWord, numberTile } from './flap-tiles.ts';
import { at, createRig, type Actor, type Cube } from './rig.ts';

/** Two cubes along the wall: the wall two high, on a base one high; all one deep. */
const CUBES: Cube[] = [];
for (let u = 0; u < 2; u++) {
	CUBES.push({ u, n: 0, z: -1, color: palette.white });
	for (let z = 0; z < 2; z++) CUBES.push({ u, n: 0, z, color: palette.aqua });
}
const WIDE = 2 * CELL;
/** The plate on the wall: its margin from the wall's edges, and how thick it is. */
const PLATE = { margin: 0.8, th: 0.5 };
/** The display's tile [u, z] centre and size; the button's centre, radius, how far it stands out. */
const DISPLAY = { u: CELL, z: 8.4, w: 4.6, h: 3.2 };
const BUTTON = { u: CELL, z: 3.9, r: 2.6, out: 1.1, pressed: 0.7 };
/** MENU on the base's front, its tiles a little narrower than the tower's to fit. */
const SIGN = { h: TILES.row * CELL, gap: 0.4 };

export function createLiftPanel(canvas: HTMLCanvasElement): Actor {
	const rig = createRig(canvas, CUBES);
	const { scene, m, part, placeOnWall } = rig;

	// Everything is laid on the wall's front: x along it, y up, z out of it.
	const face = new THREE.Group();
	placeOnWall(face, [0, 0], CELL);
	scene.add(face);

	// --- The plate.
	part(
		new THREE.BoxGeometry(WIDE - 2 * PLATE.margin, WIDE - 2 * PLATE.margin, PLATE.th).translate(
			WIDE / 2,
			WIDE / 2,
			PLATE.th / 2
		),
		m.white,
		face
	);

	// --- The display: the open page's number, rebuilt when the page changes.
	const display = new THREE.Group();
	display.position.set(DISPLAY.u, DISPLAY.z, PLATE.th + TILES.out);
	face.add(display);
	let shown = '';
	const showPage = (i: number) => {
		const digits = i < 0 ? '' : String(i + 1).padStart(2, '0');
		if (digits === shown && display.children.length) return;
		shown = digits;
		for (const c of [...display.children]) display.remove(c);
		display.add(numberTile(rig, digits, DISPLAY.w, DISPLAY.h));
		rig.invalidate();
	};

	// --- The call button: a pink cylinder with an arrow pointing up on its face.
	const button = new THREE.Group();
	button.position.set(BUTTON.u, BUTTON.z, PLATE.th);
	face.add(button);
	const body = part(
		new THREE.CylinderGeometry(BUTTON.r, BUTTON.r, BUTTON.out, 40)
			.rotateX(Math.PI / 2)
			.translate(0, 0, BUTTON.out / 2),
		m.pink,
		button
	);
	{
		const s = BUTTON.r * 0.5;
		const arrow = new THREE.Shape([
			new THREE.Vector2(-s, -s * 0.55),
			new THREE.Vector2(s, -s * 0.55),
			new THREE.Vector2(0, s * 0.75)
		]);
		const g = new THREE.ExtrudeGeometry(arrow, { depth: TILES.depth, bevelEnabled: false });
		g.translate(0, 0, BUTTON.out + 0.02);
		part(g, m.ink, button, false, false);
	}

	// --- MENU along the base's front.
	{
		const w = (WIDE - 2 * PLATE.margin - 3 * SIGN.gap) / 4;
		const { holder, length } = flapWord(rig, 'MENU', SIGN.h, w, SIGN.gap);
		placeOnWall(holder, [(WIDE - length) / 2, -CELL / 2], CELL + TILES.out);
		scene.add(holder);
	}

	rig.frame([
		at(0, CELL + TILES.out + 0.2, -CELL),
		at(WIDE, CELL + PLATE.th + BUTTON.out + 0.4, WIDE)
	]);

	let pressed = false;
	return {
		resize: rig.resize,
		draw(pose) {
			if (pose.pressed !== pressed) {
				pressed = pose.pressed;
				button.position.z = PLATE.th - (pressed ? BUTTON.pressed : 0);
				body.material = pressed ? m.white : m.pink;
			}
			rig.render(pressed ? 'pressed' : 'up');
		},
		hub: () => rig.toCanvas(at(BUTTON.u, CELL + PLATE.th + BUTTON.out, BUTTON.z)),
		// It stands in the corner, never tucked (it steps aside from text: aside.ts).
		shownFrom: () => 0,
		setHere: showPage,
		dispose: rig.dispose
	};
}
