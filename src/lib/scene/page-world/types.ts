// The page world's public types: what a page passes in (PageWorldOptions)
// and what it gets back (PageWorldHandle).

export type V3 = [number, number, number];

/** A rectangle on the page, in page pixels at scroll 0. */
export type Box = { x0: number; y0: number; x1: number; y1: number };

/** A rectangle of floor cells, inclusive: [i0, i1, j0, j1]. */
export type CellRect = [number, number, number, number];

/**
 * A merch tee: its print (an image), the shirt's colour, and where the print
 * sits on the torso (u0, u1 across it, -1 to 1; v0, v1 up from the hem).
 */
export type Tee = { print: string; colour: string; box: [number, number, number, number] };

export type StationKind =
	| 'strands'
	| 'bigfour'
	| 'whatson'
	| 'campus'
	| 'stems'
	| 'gears'
	// About's team and the Gallery's streams.
	| 'team'
	| 'stream'
	// The Events page, one for each category (tools/models/build.py).
	| 'contests'
	| 'gaming'
	| 'sports'
	| 'stage';

/** Phones' home page: the name in two rows, the stand and clock moved under it. */
export type Portrait = {
	/** How far in front of TESSE (against the wall) LLATE stands, in scene units. */
	rows: number;
	/** How far the stand, its machines and the clock move, in cells along i and j. */
	di: number;
	dj: number;
	/** How much further along j the clock goes. */
	cj?: number;
};

export type PageWorldOptions = {
	title: string;
	/** Stood against the left wall, ending at the corner, as TESSE does. */
	number?: string;
	/**
	 * The home page: everything the hero has around its lettering, too. The
	 * logo on its stand (turning to face the pointer), the machines piped to
	 * the stand, and the 2027.
	 */
	hero?: boolean;
	/** Scene units across the view (the hero uses 140). */
	viewWidth?: number;
	/**
	 * Pixels per scene unit the world never draws below: a window too narrow to
	 * show `viewWidth` at this scale shows less of the world instead, so a half
	 * screen sees a cut of the drawing at near full size rather than the whole
	 * drawing shrunk (four times the cubes, each inked at full weight). 0 or
	 * unset: always `viewWidth` across (phones, which choose their own view).
	 */
	minPxPerUnit?: number;
	/**
	 * The board of the page's opening line, in page pixels: a narrow window
	 * keeps the page's name on the wall clear above it (see fitOpening).
	 */
	openingLine?: () => Box | null;
	// --- Phones (world/phone.ts passes these under 600 px wide) ---
	/** Move the camera's rest point across and up the screen, in scene units. */
	shift?: [number, number];
	/** How much of the floor's terrain stands (1, the default, is all of it). */
	density?: number;
	/** Cap on the pixel ratio (2 otherwise). */
	pixelRatio?: number;
	/** Shadow map size (4096 otherwise). */
	shadowMap?: number;
	/** While nothing has been touched for a second, draw every other frame. */
	lazy?: boolean;
	/** How much exhibits and 3D headings grow on narrow screens (1.6 each otherwise). */
	grow?: { stations: number; headings: number };
	/** Fit the menu tower between the trigger and the right edge, rows 44 px or taller. */
	menuFit?: boolean;
	/**
	 * The menu's tower stands half a screen down, right of the trigger, as on
	 * the home page's two-row (portrait) layout, instead of in the bunker: so
	 * every page's menu matches the home page's at the widths where it stands
	 * its name in two rows.
	 */
	menuMidScreen?: boolean;
	/**
	 * Home page on a tall screen: TESSE against the right wall (where LLATE
	 * stands on wide screens) and LLATE on the floor `rows` units in front of
	 * it, so the name reads as two lines; the 2027 over TESSE's start. The
	 * stand, its machines and the clock move together by (di, dj) cells to
	 * stand under them, the clock a further cj cells along the floor.
	 */
	portrait?: Portrait;
	/** Exhibits by kind, or a tee on its rack. */
	stations: (StationKind | { tee: Tee })[];
	/**
	 * The menu (the trigger's): where the trigger's drive gear is on screen,
	 * and the page names. Its tower then has a fixed home on the page.
	 */
	menu?: {
		origin(): { x: number; y: number };
		labels: string[];
		/** A word some of the names turn over to, by their place in `labels`. */
		callouts?: (string | undefined)[];
		/** The name tiles' colours (see NAME_TONES in menu/constants.ts). */
		nameTone?: string;
		/**
		 * Where its home is: 'showcase' (a bunker where the home page's logo
		 * stands, at the same spot on any page; phones go half a screen down),
		 * 'end' (a bay below the footer), or so many screen heights down.
		 */
		at?: number | 'end' | 'showcase';
	};
	reducedMotion: boolean;
	/** For the countdown: when the fest opens (ms since 1970). */
	countdownTo?: number;
	/** Words to set in 3D standing on the floor, one per [data-head]. */
	headings?: string[];
};

/** Where things stand on the page, measured from its markup (see world/setup.ts). */
export type Layout = {
	/**
	 * Where each station stands, in page pixels at scroll 0. `above`: how far
	 * down the page its base may reach (its front corner), when its section's
	 * 3D heading stands under it (one column): the station moves up the
	 * screen to keep its base off the heading. `w`: the spot's width; an
	 * exhibit much wider than it is set smaller (stations.ts).
	 */
	spots: { x: number; y: number; above?: number; w?: number }[];
	/** Where each 3D heading's first letter stands. */
	headings?: { x: number; y: number }[];
	/** Blocks of text the floor's stacks keep out of. */
	keep?: Box[];
	/**
	 * Where each block of the page's text is (page pixels at scroll 0). It is
	 * printed on a board standing in the world, like an exhibit's label: the
	 * board's face turned to the viewer, so it lies just behind the text.
	 */
	boards?: Box[];
};

export type PageWorldHandle = {
	/**
	 * Where each station (and heading) stands, and the boxes the text takes,
	 * in page pixels at scroll 0. Cubes keep out of the boxes. Called again on
	 * every layout pass.
	 */
	place(layout: () => Layout): void;
	/** Size on screen of heading n, in pixels: run (to the right) and drop plus cap height. */
	headingSize(n: number): { w: number; h: number; cap: number };
	/**
	 * Shrink heading n, if need be, so its run on screen is no more than
	 * `room` pixels (from where it starts to the edge of the screen). Call
	 * before headingSize; without it a heading keeps its full size.
	 */
	fitHeading(n: number, room: number): void;
	/** Home: where the clock and the day blocks are drawn, in page pixels at scroll 0. */
	anchors(): { clock: Box; blocks: Box } | null;
	/**
	 * Home: the top and the foot of the registrations ribbon between page
	 * pixels x0 and x1, in page pixels at scroll 0.
	 */
	ribbon(x0: number, x1: number): { top: number; foot: number } | null;
	/** Where the page's name on the walls is drawn, in page pixels at scroll 0. */
	nameBox(): Box;
	/** The menu tower, raised out of the floor by the trigger. */
	menu: GridMenu;
	destroy(): void;
};

/** One page name on the standing tower, on screen, for the link laid over it. */
export type MenuLabel = Box & {
	/** The name plate's outline on screen (four corners). */
	quad: [number, number][];
};

export type GridMenu = {
	/** Carry the page to the menu's place. Resolves most of the way there, as the page slows. */
	approach(quick?: boolean): Promise<void>;
	/** Raise the tower (carrying the page there first if need be). Resolves once it stands. */
	open(quick?: boolean): Promise<{ labels: MenuLabel[] }>;
	/** Lower the tower back into the floor. The page stays where it is. */
	close(quick?: boolean): Promise<void>;
	/** Light up a page's name, or pass -1 for none. */
	setHover(row: number): void;
	/** How far the drive has turned from rest, in teeth, for the trigger's gears. */
	teeth(): number;
	/** Whether the page is being carried to the menu (the trigger's crank winds while it is). */
	travelling(): boolean;
	/** Which page you are on (its name stands a little out). */
	setCurrent(i: number): void;
};
