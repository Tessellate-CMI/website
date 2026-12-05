// What the loading screen (components/Loader.svelte) waits for: the fonts,
// three.js and the world built on them, and every model the world and the
// menu trigger fetch. Each is counted here as it starts and again as it
// settles, loaded or not. The worlds being built are also counted on their
// own: the screen comes back while a page's world is built again (a page
// changed, a phone turned). No three.js in here, so the loading screen can
// count before three.js has come.

/** `building`: how many pages' worlds are being built right now. */
type Watcher = (done: number, total: number, building: number) => void;

let done = 0;
let total = 0;
let building = 0;
const watchers = new Set<Watcher>();
const tell = () => watchers.forEach((w) => w(done, total, building));

/** Count `p` until it settles; `weight` is its share of the wait. Returns `p`. */
export function trackLoad<T>(p: Promise<T>, weight = 1): Promise<T> {
	total += weight;
	tell();
	const settle = () => {
		done += weight;
		tell();
	};
	p.then(settle, settle);
	return p;
}

/** Count a page's world being built, until it is (or cannot be). Returns `p`. */
export function trackWorld<T>(p: Promise<T>): Promise<T> {
	building++;
	trackLoad(p);
	const settle = () => {
		building--;
		tell();
	};
	p.then(settle, settle);
	return p;
}

/** Be told how far the loading has got, now and on every change. Returns the way to stop. */
export function watchLoading(w: Watcher) {
	watchers.add(w);
	w(done, total, building);
	return () => void watchers.delete(w);
}

/** After the next frame has been painted: so a screen just put up shows before a long job. */
export const afterPaint = () =>
	new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r())));
