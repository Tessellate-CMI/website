// The fixed measures of the page world, all in scene units unless a comment
// says otherwise. Most come from the home page's key art (the Blender file);
// a cell is one grid cube, CELL (6) units across.

import * as THREE from 'three';
import { CELL, SCREEN_RIGHT, SCREEN_UP, VIEW_DIR } from '../iso.ts';

// --- Camera -----------------------------------------------------------------------

/** Where the camera looks with the page at the top, as in the key art. */
export const BASE_CENTER = new THREE.Vector3(32.2, -37.8, 8);
export const BASE_CENTER_PORTRAIT = new THREE.Vector3(32.2, -39.8, 24);
/** Scene units across a wide screen. */
export const HERO_WIDTH = 140;
/** The view is never shorter than this, in scene units. */
export const MIN_VIEW_HEIGHT = 78;
/**
 * How far back along the line of sight the camera stands. (It is
 * orthographic, so this changes nothing on screen: a board behind a long
 * column of text on a phone stands hundreds of units tall, and its top came
 * forward past a nearer camera and was cut off.)
 */
export const CAMERA_BACK = 4000;
/** How far the room's floor and walls reach. */
export const ROOM_EXTENT = 4000;

/** Unit vectors: the line of sight, and right and up on screen. */
export const VIEW = new THREE.Vector3(...VIEW_DIR);
export const SCREEN_UP_V = new THREE.Vector3(...SCREEN_UP);
export const SCREEN_RIGHT_V = new THREE.Vector3(...SCREEN_RIGHT);

// --- Lettering on the walls ---------------------------------------------------------

/** The title lettering's size against the key art's. */
export const TEXT_ZOOM = 1.25;
/** Where the walls meet the words: the title starts, and the number ends, this far from the corner. */
export const CORNER = 21;
export const TEXT_SCALE_X = 18.72 * TEXT_ZOOM;
export const TEXT_SCALE_Y = 24;
export const TEXT_DEPTH = 15;
/** How far a letter's front plate sits from its body: on the right wall, and on the left. */
export const PLATE = { along: -0.211, up: -0.154, out: 0.181 };
export const PLATE_LEFT = { along: 0.1, up: -0.11, out: 0.248 };
/** The longest a title may run along the right wall before it is set narrower. */
export const RIGHT_ROOM = 74;
/** 3D headings on the floor, against the wall lettering's size. */
export const HEADING_SCALE = 0.46;

// --- Wall cubes and the pipes along them ---------------------------------------------

/** The wall row the three pipes run along. */
export const GALLERY_ROW = 6.5;
/** Share of wall cells with a cube jutting out one cube, and two. */
export const JUT = 0.16;
export const JUT_FAR = 0.05;
export const GALLERY_Z = CELL * (GALLERY_ROW + 0.5);
/** How far out from the walls the pipes run, and how far apart they are. */
export const GALLERY_OUT = 14;
export const GALLERY_STEP = 4;
/** Wall cells, along each wall and up it. */
export const WALL_LENGTH = 60;
export const WALL_HEIGHT = 18;

// --- The home page's stand, logo, machines and 2027 ------------------------------------

/** The stand's cells, from..to along both i and j. */
export const STAND = { from: 8, to: 13 };
export const STAND_CENTER = (CELL * (STAND.from + STAND.to)) / 2;
export const MANTLE_TOP = CELL + 7;
export const LOGO_SCALE = 6;
export const LOGO_HOVER = MANTLE_TOP + 1.55 * LOGO_SCALE + 2;
export const HALO_RADIUS = 11.4;
export const HALO_HEIGHT = 30;
export const YEAR_SIZE = 12.5;
export const YEAR_DEPTH = 2.25;
export const YEAR_RIGHT = 96;
export const YEAR_WIDTH = 2.306 * YEAR_SIZE;
/** Height of the pipes feeding the stand, and the gap between them. */
export const PIPE_Z = CELL + 1;
export const PIPE_GAP = 2.4;

// --- The home page's clock ------------------------------------------------------------

/**
 * The countdown clock (Tessy.blend's, in clockwork.ts), about a screen below
 * the title: where it stands, and the cells kept bare round it.
 */
export const CLOCK = { x: 112, y: -133, i0: 14, i1: 35, j0: 18, j1: 30 };
export const CLOCK_PORTRAIT = { x: 127, y: -133, i0: 11, i1: 35, j0: 16, j1: 30 };
/** The white plinth it stands on. */
export const CLOCK_PLINTH = { i0: 14, i1: 32, j0: 18, j1: 28 };
/** How far in front of the clock's housing the day blocks begin. */
export const BLOCKS_BACK = 23;

// --- The logo turning to face the pointer ---------------------------------------------

/**
 * How it turns: the time it takes to settle (seconds, roughly: it comes to
 * rest about half a second after the pointer stops) and its fastest turn
 * (radians a second: only a flick right across the screen comes near it; any
 * faster and the sun it carries throws the shadows across the floor in
 * lurches).
 */
export const LOGO_EASE = 0.18;
export const LOGO_SPEED = 6;
/** Seconds over which the pointer's direction is smoothed before the logo turns to it. */
export const LOGO_AIM = 0.05;
/** Inside NEAR the logo eases back towards the camera; beyond FAR it faces the pointer. */
export const NEAR_LOGO = 6;
export const FAR_LOGO = 22;
/** The logo's turn at rest: facing the camera. */
export const LOGO_REST = -Math.PI / 4;
/**
 * Where the sun rests, about the vertical (35 degrees: the light of the key
 * art's latest render, found by rendering the Blender file's "Sun Linked" at
 * several turns of the logo and matching its colours; the faces looking along
 * +x are just in shade there).
 */
export const SUN_REST = (35 * Math.PI) / 180;

// --- Exhibits -------------------------------------------------------------------------

/** Every exhibit is scaled to this footprint and stands on a white base. */
export const STATION_FOOT = 7 * CELL;
/** How far in from the screen's sides a narrowed window keeps a tee's rack. */
export const STATION_EDGE = 12;
