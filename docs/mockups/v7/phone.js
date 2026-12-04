/*
 * Phones: the v7 pages under 600 px wide (see docs/mobile-plan.md and the
 * board, since deleted). Wider screens are unchanged.
 *
 *   ?m=stack  (the default) The phone camera: 84 scene units across instead
 *             of 140, so a cube is 1.7 times the size. The home page stands
 *             its name up in two rows: TESSE against the right wall, LLATE on
 *             the floor in front of it, the 2027 over TESSE's start, and the
 *             logo's stand and the clock moved under them. Inner pages frame
 *             their name from the room's corner. The menu's tower covers the
 *             whole screen, its numbered names slanted across it as on wide
 *             screens, as large as the width allows; the trigger stays a
 *             sliver; from far away the page jumps near the tower and glides in.
 *   ?m=lite   `stack` on the light tier: fewer floor stacks, pixel ratio 1.5,
 *             a 2048 shadow map, and every other frame once nothing has been
 *             touched for a second.
 *   ?m=now    The desktop world squeezed onto the phone, for comparison.
 *
 * The choice is remembered while you click around. For experiments: ?vw=
 * sets the view width in scene units; ?shift=r,u moves the camera's rest
 * point (scene units across and up the screen); ?rows=, ?di=, ?dj=, ?cj=
 * tune the home page's portrait layout (see page-world's `portrait`).
 */
const query = new URLSearchParams(location.search);
const CONCEPTS = ['stack', 'lite', 'now'];

function session(key, value) {
	try {
		if (value === undefined) return sessionStorage.getItem(key);
		sessionStorage.setItem(key, value);
	} catch {
		// Storage blocked: the choice is only forgotten between pages.
	}
	return value;
}

export const CONCEPT = CONCEPTS.includes(query.get('m'))
	? session('tess7-m', query.get('m'))
	: CONCEPTS.includes(session('tess7-m'))
		? session('tess7-m')
		: 'stack';
export { CONCEPTS };

/** Whether the phone layout applies at this window width. */
export const narrow = () => innerWidth < 600;

// The home page's framing and portrait layout, and the inner pages' framing.
const HOME = { shift: [30, -37], portrait: { rows: 33, di: 13, dj: 6, cj: 3 } };
const BASE = {
	now: { viewWidth: 140, shift: [0, 0] },
	stack: { viewWidth: 84, shift: [22, -24], home: HOME },
	lite: {
		viewWidth: 84,
		shift: [22, -24],
		home: HOME,
		density: 0.45,
		pixelRatio: 1.5,
		shadowMap: 2048,
		lazy: true
	}
};

/** The phone settings in force, or null on wider screens. */
export function phone() {
	if (!narrow()) return null;
	const p = { concept: CONCEPT, ...BASE[CONCEPT] };
	if (document.body?.dataset.page === 'home' && p.home) Object.assign(p, p.home);
	else delete p.portrait;
	if (query.has('vw')) p.viewWidth = Number(query.get('vw'));
	if (query.has('shift')) p.shift = query.get('shift').split(',').map(Number);
	if (p.portrait)
		for (const k of ['rows', 'di', 'dj', 'cj'])
			if (query.has(k)) p.portrait = { ...p.portrait, [k]: Number(query.get(k)) };
	return p;
}

/** The page-world options a phone adds (none on wider screens or under `now`). */
export function worldOptions(hero) {
	const p = phone();
	if (!p || p.concept === 'now') return {};
	return {
		viewWidth: p.viewWidth,
		shift: p.shift,
		density: p.density,
		pixelRatio: p.pixelRatio,
		shadowMap: p.shadowMap,
		lazy: p.lazy,
		grow: { stations: 1.3, headings: 1 },
		menuFit: true,
		portrait: hero ? p.portrait : undefined
	};
}

if (narrow()) document.documentElement.dataset.m = CONCEPT;
// The phone settings are fixed when the page loads; crossing the phone width
// (a browser's device frame switched on or off) reloads the page.
matchMedia('(max-width: 599px)').addEventListener('change', () => location.reload());
