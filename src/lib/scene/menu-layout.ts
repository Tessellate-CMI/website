import { CELL, Z_ON_SCREEN } from './iso.ts';

/**
 * Where the menu block sits on screen. Shared by the WebGL cubes (menu.ts) and
 * the HTML labels (IsoMenu.svelte) so the two line up. Kept free of three.js
 * so the component can use it without loading the 3D code.
 *
 * Each menu row is two cubes tall. The scale is chosen so all rows, plus a
 * margin above and below, fit the viewport height.
 */
export function menuLayout(width: number, height: number, rows: number) {
	const rowUnits = 2 * CELL * Z_ON_SCREEN;
	const pixelsPerUnit = height / (rowUnits * (rows + 2.4));
	const rowHeight = rowUnits * pixelsPerUnit;
	return {
		pixelsPerUnit,
		/** Height of one menu row on screen, in CSS pixels. */
		rowHeight,
		/** Width on screen of one cube along a side face, before the face transform. */
		cube: CELL * pixelsPerUnit,
		/** Screen position of the block's near top corner. */
		cornerX: Math.max(width * 0.34, 300),
		cornerY: rowHeight * 1.7
	};
}
