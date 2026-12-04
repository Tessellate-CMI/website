// The room: its floor and two walls, the page's name and number lettered on
// the walls, and the three pipes running along both walls round the corner.
//
// Coordinates: the room's corner is the origin, the floor is z = 0 with
// x >= 0 and y <= 0. Cells are counted (i, j) = (x, -y) / CELL: i runs along
// the right wall (where the title stands), j along the left (the number's).

import * as THREE from 'three';
import { quadGeometry, textGeometry } from '../geometry.ts';
import { assemble, pipes } from '../factory.ts';
import { CELL } from '../iso.ts';
import {
	CORNER,
	GALLERY_OUT,
	GALLERY_STEP,
	GALLERY_Z,
	PLATE_LEFT,
	RIGHT_ROOM,
	ROOM_EXTENT,
	TEXT_DEPTH,
	TEXT_SCALE_X,
	TEXT_SCALE_Y,
	VIEW
} from './constants.ts';
import type { Kit } from './kit.ts';
import { buildWord, onLeftWall, onRightWall } from './lettering.ts';
import { portraitOf } from './portrait.ts';
import { boxHidesBox } from './screen-shapes.ts';
import type { PageWorldOptions, V3 } from './types.ts';

export type Room = ReturnType<typeof createRoom>;

export function createRoom(kit: Kit, world: THREE.Group, options: PageWorldOptions) {
	const portrait = portraitOf(options);

	// --- The floor and the two walls ---
	const planes: THREE.Object3D[] = [];
	const floorPlane: [V3, V3, V3] = [
		[0, 0, 0],
		[0, -ROOM_EXTENT, 0],
		[ROOM_EXTENT, 0, 0]
	];
	const leftWall: [V3, V3, V3] = [
		[0, 0, 0],
		[0, 0, 200],
		[0, -ROOM_EXTENT, 0]
	];
	const rightWall: [V3, V3, V3] = [
		[0, 0, 0],
		[ROOM_EXTENT, 0, 0],
		[0, 0, 200]
	];
	for (const [origin, u, v] of [floorPlane, leftWall, rightWall]) {
		const plane = new THREE.Mesh(kit.track(quadGeometry(origin, u, v)), kit.materials.room);
		plane.receiveShadow = true;
		world.add(plane);
		planes.push(plane);
	}

	/**
	 * Boxes round the lettering (title, number and the 2027) and the pipes,
	 * which no wall cube may hide or touch (see coversLettering).
	 */
	const letterBoxes: THREE.Box3[] = [];
	const guard = (o: THREE.Object3D) => {
		o.updateMatrixWorld(true);
		letterBoxes.push(new THREE.Box3().setFromObject(o));
	};

	// --- The title on the right wall, as LLATE stands ---
	/** A word along the right wall, its foot's left end at (x, y), set narrower if it is too long. */
	const rightWord = (text: string, x: number, y: number) => {
		const width = wordWidth(text, TEXT_SCALE_X);
		const scaleX = width > RIGHT_ROOM ? (TEXT_SCALE_X * RIGHT_ROOM) / width : TEXT_SCALE_X;
		const { holder } = buildWord(kit, text, { scaleX });
		onRightWall(holder, x, y);
		world.add(holder);
		guard(holder);
		return holder;
	};
	/** The page's name and number on the walls (the menu tower may stand in front of them). */
	const wallWords: THREE.Object3D[] = [];
	let titleWord: THREE.Object3D;
	if (portrait) {
		// Two rows: the number against the wall, the title in front.
		wallWords.push(rightWord(options.number ?? '', CORNER - 1, -CORNER));
		titleWord = rightWord(options.title, CORNER - 1 + portrait.rows, -CORNER - portrait.rows);
	} else titleWord = rightWord(options.title, CORNER - 1, -CORNER);
	wallWords.push(titleWord);

	// --- The number on the left wall, ending at the corner, as TESSE does ---
	/** How many cells along the left wall the number takes (0: none). */
	let leftCells = 0;
	if (options.number && !portrait) {
		const { holder, length } = buildWord(kit, options.number, { plate: PLATE_LEFT });
		onLeftWall(holder, CORNER, -CORNER - length);
		world.add(holder);
		guard(holder);
		wallWords.push(holder);
		leftCells = Math.ceil((CORNER + length) / CELL) + 1;
	}
	/** How many cells along the right wall the title may take. */
	const titleCells = Math.ceil((CORNER + RIGHT_ROOM) / CELL) + 1;
	/** What goes down with a word on the wall: the 2027, with the word it lies by. */
	const wordYear = new Map<THREE.Object3D, THREE.Object3D>();

	// --- The pipes along both walls, turning the corner together ---
	// No wall cube may hide them either.
	for (const [x0, x1, y0, y1] of [
		[GALLERY_OUT - 1, GALLERY_OUT + 1, -400, -GALLERY_OUT + 1],
		[GALLERY_OUT - 1, 400, -GALLERY_OUT - 1, -GALLERY_OUT + 1]
	])
		letterBoxes.push(
			new THREE.Box3(
				new THREE.Vector3(x0, y0, GALLERY_Z - GALLERY_STEP - 1),
				new THREE.Vector3(x1, y1, GALLERY_Z + GALLERY_STEP + 1)
			)
		);
	const run: V3[] = [
		[GALLERY_OUT, -400, GALLERY_Z],
		[GALLERY_OUT, -GALLERY_OUT, GALLERY_Z],
		[400, -GALLERY_OUT, GALLERY_Z]
	];
	kit.solid(assemble(pipes(run, [0, 0, GALLERY_STEP])), kit.materials.pipe, world, {
		edges: 0,
		cast: false
	});

	/** Whether a box would hide (or touch) any of the lettering or the pipes from the camera. */
	const coversLettering = (min: THREE.Vector3, max: THREE.Vector3) =>
		letterBoxes.some((b) => boxHidesBox(min, max, b, VIEW));

	return {
		/** The floor's plane first, then the walls'. */
		planes,
		wallWords,
		titleWord,
		wordYear,
		leftCells,
		titleCells,
		/** Keep `o` clear of wall cubes, as the lettering is. */
		guard,
		coversLettering
	};
}

/** How long a word in the title lettering runs, at horizontal scale sx. */
function wordWidth(text: string, sx: number) {
	const g = textGeometry(text, 'heavy', sx, TEXT_SCALE_Y, TEXT_DEPTH);
	g.computeBoundingBox();
	const width = g.boundingBox!.max.x - g.boundingBox!.min.x;
	g.dispose();
	return width;
}
