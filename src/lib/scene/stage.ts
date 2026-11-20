// Lets the navigation menu (IsoMenu.svelte) use whatever 3D scene is on the
// page. On the home page the hero registers itself here, and the menu block is
// then built out of the hero's own grid; on other pages nothing is registered
// and the menu falls back to its own overlay canvas (menu.ts).

export type MenuPlacement = {
	/** Screen position of the block's near top corner, in CSS pixels. */
	cornerX: number;
	cornerY: number;
	/** Height of one menu row on screen, in CSS pixels. */
	rowHeight: number;
	/** Edge of one cube along a face, before the face transform, in CSS pixels. */
	cube: number;
};

export type MenuDriver = {
	/** Build the block, spreading from the given point (CSS pixels). Resolves when it is complete. */
	open(origin: { x: number; y: number }): Promise<MenuPlacement>;
	/** Take the block away again. */
	close(origin: { x: number; y: number }): Promise<void>;
	/** Highlight a menu row, or pass -1 to clear. */
	setHover(row: number): void;
};

export const stage: { driver?: MenuDriver } = {};
