// A whole page as one piece of the home scene's world, the way the key art
// works: the room's corner at the top with the page's name in the title
// lettering, and below it the stepped floor of cubes running on down the
// page. The canvas sits behind the whole page and its camera moves with the
// scroll, one page pixel to one scene pixel, so nothing is pinned and nothing
// is boxed in. Cubes grow in as they come into view. Each section of the page
// has its exhibit standing on the floor beside its text, and the text itself
// stands on boards in the world.
//
// This file builds the parts in order, lays them out round the page's
// markup, and draws the frames. The parts:
//   room.ts           the floor, the walls, the lettering on them, the pipes
//   terrain.ts        the stacks of cubes on the floor and the walls
//   home-stand.ts     the home page's logo on its stand, and the 2027
//   home-clock.ts     the home page's countdown clock and day blocks
//   stations.ts       each section's exhibit
//   registration-ribbon.ts   the home page's ribbon under the clock
//   headings.ts       section headings in 3D
//   boards.ts         the boards the text stands on
//   logo-motion.ts    the logo (and the sun) turning to face the pointer
//   menu/             the menu tower the trigger raises
//   camera.ts, view.ts   the camera, and the sums between world and page

import * as THREE from 'three';
import { stillness } from '../stillness.ts';
import { trueLimits } from '../true-limits.ts';
import { worldView } from '../frame.ts';
import { CELL, LIGHT_DIR, SIN_E, palette } from '../iso.ts';
import { clock, easeFamilies, inkScale, inkScaleFor, sun, zoom } from '../materials.ts';
import { createBoards } from './boards.ts';
import { createCamera, fitOpening } from './camera.ts';
import { HERO_WIDTH, MIN_VIEW_HEIGHT, SUN_REST } from './constants.ts';
import { createHeadings } from './headings.ts';
import { createHomeClock } from './home-clock.ts';
import { createHomeStand } from './home-stand.ts';
import { createKit } from './kit.ts';
import { createLogoMotion, setSun } from './logo-motion.ts';
import { createMenu } from './menu/menu.ts';
import { createRegistrationRibbon } from './registration-ribbon.ts';
import { createRoom } from './room.ts';
import { createStations } from './stations.ts';
import { GROW_SHOWS, createTerrain } from './terrain.ts';
import type { Box, Layout, PageWorldHandle, PageWorldOptions } from './types.ts';
import { View } from './view.ts';

export type * from './types.ts';

export function createPageWorld(
	canvas: HTMLCanvasElement,
	options: PageWorldOptions
): PageWorldHandle {
	const fullWidth = options.viewWidth ?? HERO_WIDTH;

	// --- The renderer and the scene ---
	// (The drawing buffer is kept between frames, so a frame can draw only the
	// part of the picture that changed: see stillness.ts.)
	trueLimits(canvas);
	// Read again on every resize and whenever the screen's resolution changes
	// (browser zoom, the window moved to another screen, a desktop scale
	// applied after load): kept from when the world was built, the canvas was
	// drawn at the old ratio and stretched, and the whole scene went blurred.
	const pixelRatio = () => Math.min(window.devicePixelRatio || 1, options.pixelRatio ?? 2);
	const renderer = new THREE.WebGLRenderer({
		canvas,
		// At 2.5 device pixels to the CSS pixel and up (phones), the jagged
		// edges antialiasing smooths are too small to see, and it costs memory
		// and drawing time on every pixel. (Decided once, when the canvas is made.)
		antialias: pixelRatio() < 2.5,
		preserveDrawingBuffer: true
	});
	renderer.setPixelRatio(pixelRatio());
	renderer.shadowMap.enabled = true;
	renderer.shadowMap.type = THREE.PCFShadowMap;
	const scene = new THREE.Scene();
	scene.background = new THREE.Color(palette.aqua);
	const world = new THREE.Group();
	scene.add(world);

	const view = new View(options);
	const kit = createKit(world);
	const camera = createCamera(view, kit, options.shadowMap ?? 4096);
	scene.add(camera.light, camera.light.target);
	// Draws only the part of each frame that changed, if any (see
	// stillness.ts). A moving thing up to 80 units out of view (the tallest
	// stand well under that) can still throw its shadow into it, as far down
	// as a cube below the floor.
	const still = stillness(renderer, scene, camera.camera, { shadowReach: 80, floor: -CELL });
	canvas.addEventListener('webglcontextrestored', still.invalidate);

	/** The next frame asked for (0: none), and when the page was last scrolled or touched. */
	let frame = 0;
	let lastTouch = 0;
	/**
	 * On a touch screen, how fast the page is scrolling down (CSS px a second,
	 * rising at once and settling over about a quarter second), its velocity
	 * either way (smoothed over a tenth of a second), and the scroll it was
	 * last drawn at.
	 */
	const touchScroll = matchMedia('(pointer: coarse)').matches;
	let scrollSpeed = 0;
	let scrollVelocity = 0;
	let lastScroll = NaN;

	// --- The world's parts (their order is the order they are added in) ---
	const started = performance.now();
	const now = () => (performance.now() - started) / 1000;
	/** The page's blocks of text, from the latest layout. */
	const text = { keep: [] as Box[] };
	const room = createRoom(kit, world, options);
	const terrain = createTerrain(kit, world, options, view, room, text);
	const stand = createHomeStand(kit, world, options, terrain, room);
	const stations = createStations(kit, world, options, view, terrain, wake);
	const homeClock = createHomeClock(kit, options, stand, wake);
	const ribbon = options.hero ? createRegistrationRibbon(kit, world, options, view, terrain) : null;
	const headings = createHeadings(kit, world, options, view, terrain);
	const boards = createBoards(kit, world, view, terrain);
	kit.track(boards);
	const menu = createMenu({
		kit,
		world,
		options,
		view,
		camera,
		terrain,
		room,
		stand,
		boards,
		text,
		now,
		wake
	});
	const logoMotion = options.hero
		? createLogoMotion(canvas, view, camera, stand, options.reducedMotion)
		: null;

	// Every page rests in the home page's light, so they are shaded alike (the
	// inner pages had kept the key art's sun, 9.8 degrees off the left wall,
	// whose wall shade flooded them coral); only the home page's turns.
	setSun(SUN_REST);
	easeFamilies(Infinity);

	// --- Layout ---
	let getLayout: (() => Layout) | null = null;
	/** The page's height when the world was last laid out round it. */
	let laidOutHeight = 0;
	/** Lay the world out round the page: where everything stands, then the terrain round it. */
	const layoutWorld = () => {
		terrain.rules.reset();
		// First, as the page's note is placed clear of it.
		ribbon?.route();
		const layout = getLayout?.() ?? { spots: [] };
		text.keep = layout.keep ?? [];
		boards.build(layout.boards ?? []);
		stations.place(layout.spots);
		headings.place(layout.headings ?? []);
		menu.place();
		terrain.buildWalls();
		// Enough rows of floor to reach past the foot of the page.
		const pageRows =
			Math.ceil(
				((document.documentElement.scrollHeight + view.height) * view.unitsPerPixel) /
					SIN_E /
					CELL /
					Math.SQRT2
			) + 12;
		terrain.buildFloor(pageRows);
		ribbon?.build();
		menu.build();
		laidOutHeight = document.documentElement.scrollHeight;
	};
	const layoutWorldConstantHeight = () => {
		const layout = getLayout?.() ?? { spots: [] };
		text.keep = layout.keep ?? [];
		boards.build(layout.boards ?? []);
		stations.place(layout.spots);
		headings.place(layout.headings ?? []);
		menu.place();
		menu.build();
	};

	/** Fit everything to the canvas's size. */
	let next = false;
	const resize = () => {
		const oldWidth = view.width;
		const oldHeight = view.height;
		({ width: view.width, height: view.height, over: view.over } = worldView(canvas));
		const aspect = view.width / view.height;
		// The opening's lettering: what a narrow window slides to keep in view.
		const lettering = options.hero
			? [...room.wallWords, ...room.wordYear.values(), ...stand.showcase]
			: room.wallWords;
		const across = fitOpening(
			view,
			fullWidth,
			options.minPxPerUnit ?? 0,
			lettering,
			options.hero ? null : options.openingLine?.()
		);
		view.viewHeight = Math.max(across / aspect, MIN_VIEW_HEIGHT);
		view.unitsPerPixel = (view.viewHeight * aspect) / view.width;
		renderer.setPixelRatio(pixelRatio());
		renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
		camera.resize();

		// A width change (or the first real size: before it the canvas measures
		// 1 px) rebuilds everything, terrain included, and so does the resize
		// after it (`next`). A change of height alone (a phone's address bar
		// showing or hiding as the page scrolls) only moves the boards, exhibits,
		// headings and menu: rebuilding thousands of cubes on each of those was
		// too slow on phones. Both rules came in with commit 08b040a to fix
		// visual bugs on resize; test resizes on a phone and a desktop before
		// changing them.
		if (oldWidth !== view.width || oldWidth === 1 || oldHeight === 1 || next) {
			layoutWorld();
			next = !next;
		} else {
			layoutWorldConstantHeight();
			next = false;
		}
		wake();
	};

	// --- Drawing ---
	let last = performance.now();
	/** The scroll the canvas was last drawn for, and stands at. */
	let drawnAt = NaN;
	const draw = (stamp?: number) => {
		frame = 0;
		if (document.hidden) return;
		// The frame's own time, which steps evenly from frame to frame, rather
		// than the moment this code happens to run.
		const time = stamp ?? performance.now();
		const dt = Math.max(0, Math.min(0.05, (time - last) / 1000));
		last = time;
		const t = (time - started) / 1000;
		clock.value = time / 1000;

		// (Should a change of resolution arrive with no event: see onResolution.)
		if (renderer.getPixelRatio() !== pixelRatio()) renderer.setPixelRatio(pixelRatio());
		// From the page's own scale, not the menu's approach, so the strokes keep
		// their width while the view closes in.
		inkScale.value = inkScaleFor(
			renderer.getPixelRatio() / view.unitsPerPixel,
			renderer.getPixelRatio()
		);
		// The outlines are tuned at 0.8 CSS px, on a screen of 1 device pixel
		// to the CSS pixel. On a phone (the ink thinning with the world, or a
		// screen of 3 device pixels to the CSS pixel drawing the world at about
		// that screen's scale) they follow the ink instead, 0.8 device px times
		// inkScale, so they take the same share of a cube as on the 1920 px
		// screen. Left in CSS px there they came out two to three times heavier.
		const ratio = renderer.getPixelRatio();
		camera.setOutline(inkScale.value < 1 || ratio > 2 ? inkScale.value / ratio : 1);

		// The page's trip to the menu scrolls it; the camera follows the scroll.
		const tripping = menu.travel(t);
		const scroll = window.scrollY;
		const step = Number.isNaN(lastScroll) || dt === 0 ? 0 : (scroll - lastScroll) / dt;
		lastScroll = scroll;
		if (touchScroll) {
			scrollSpeed = Math.max(Math.max(0, step), scrollSpeed * Math.exp(-dt / 0.25));
			scrollVelocity += (step - scrollVelocity) * (1 - Math.exp(-dt / 0.1));
			// An iPhone can scroll the page for ten frames before the next drawing
			// moves the canvas down after it, so in a flick the canvas's foot came
			// up the screen with plain background below it, up to 90 px (iPhone
			// recordings, 2026-12-05). Scrolling, the canvas leans its spare reach
			// the way the page goes, up to twice as far ahead; at a few px a frame,
			// as a sudden move could itself be shown out of step with its drawing.
			const want = view.over * Math.max(-1, Math.min(1, scrollVelocity / 500));
			const most = 360 * dt;
			view.lean = Math.round(view.lean + Math.max(-most, Math.min(most, want - view.lean)));
			camera.setLean(view.lean);
		}
		camera.place(scroll);
		// The canvas scrolls with the page, so between drawings it moves with the
		// text instead of standing still behind it (a fixed canvas lagged a frame
		// or two behind the browser's own scrolling, and the text slid off its
		// boards). Each drawing puts it back where this camera sees it.
		const at = scroll + view.lean;
		if (at !== drawnAt) {
			drawnAt = at;
			canvas.style.transform = `translate3d(0, ${at}px, 0)`;
		}
		zoom.value = camera.unitsPerDrawnPixel() / renderer.getPixelRatio();

		// A flick on a phone carries the floor up the screen faster than its
		// cubes can grow in: they grew in a band of holes a third of the screen tall
		// (iPhone recording, 2026-12-05). The quicker the scroll, the further
		// below the screen they start, so no more than the foot of the screen
		// (an eighth of it) shows them growing, as a slow scroll or a desktop does.
		const ahead =
			Math.min(view.height, Math.max(0, scrollSpeed * GROW_SHOWS - view.height / 8)) *
			view.unitsPerPixel;
		if (!menu.isUp()) terrain.reveal(t, camera.center, ahead);
		// (Still settling the canvas's lean after a scroll.)
		let moving = terrain.update(t) || view.lean !== 0;
		ribbon?.update(t);
		moving = menu.update(t, tripping) || moving;
		logoMotion?.update(dt, t, menu.holdsLogo());
		easeFamilies(dt);
		homeClock?.clockwork.update();
		stations.update(t, camera.center);
		// Last, so it wins over anything else that moved a prop this frame.
		menu.sink();
		still.draw();

		if (moving) frame = requestAnimationFrame(draw);
		else if (!options.reducedMotion) {
			// Phones on the light tier: a second after the last scroll or touch,
			// every other display frame (the exhibits and the clock still move).
			if (options.lazy && performance.now() - lastTouch > 1000)
				frame = requestAnimationFrame(() => (frame = requestAnimationFrame(draw)));
			else frame = requestAnimationFrame(draw);
		}
	};
	/** Draw again soon (something changed). */
	function wake() {
		lastTouch = performance.now();
		if (!frame) frame = requestAnimationFrame(draw);
	}

	// --- Events ---
	const onScroll = () => wake();
	const onPointer = (e: PointerEvent) => {
		logoMotion?.movePointer(e.clientX, e.clientY);
		menu.pointerMoved();
		wake();
	};
	const onLeave = () => logoMotion?.leave();
	addEventListener('scroll', onScroll, { passive: true });
	addEventListener('pointermove', onPointer, { passive: true });
	document.documentElement.addEventListener('pointerleave', onLeave);
	const sizeObserver = new ResizeObserver(resize);
	sizeObserver.observe(canvas);
	resize();
	// The page can grow after the world is laid out, with no resize: the
	// gallery's Instagram reels load late and add over a thousand pixels. The
	// text below them then sat off its boards, and past the old foot of the
	// page there was no floor, only white. So when the page's height changes,
	// lay the world out again.
	const onPageHeight = () => {
		if (!getLayout) return;
		if (document.documentElement.scrollHeight === laidOutHeight) return;
		layoutWorld();
		wake();
	};
	const pageObserver = new ResizeObserver(onPageHeight);
	pageObserver.observe(document.body);
	// A new resolution with no change of size (another screen) resizes no
	// element, so it is watched for itself.
	let resolution: MediaQueryList | null = null;
	const onResolution = () => {
		resolution?.removeEventListener('change', onResolution);
		resolution = matchMedia(`(resolution: ${window.devicePixelRatio || 1}dppx)`);
		resolution.addEventListener('change', onResolution);
		if (renderer.getPixelRatio() !== pixelRatio()) {
			renderer.setPixelRatio(pixelRatio());
			wake();
		}
	};
	onResolution();

	return {
		menu: menu.api,
		place(get) {
			getLayout = get;
			layoutWorld();
			wake();
		},
		anchors() {
			if (!homeClock) return null;
			// Measured where they stand at rest, not sunk for the menu tower.
			const anchors = menu.atRest(() => {
				stand.group.updateWorldMatrix(true, true);
				const clockBox = new THREE.Box3().setFromObject(homeClock.area);
				const blocksBox = new THREE.Box3().setFromObject(homeClock.blocks);
				return { clock: view.pageBox(clockBox), blocks: view.pageBox(blocksBox) };
			});
			stand.group.updateWorldMatrix(true, true);
			return anchors;
		},
		ribbon: (x0, x1) => ribbon?.extent(x0, x1) ?? null,
		nameBox() {
			// Measured where it stands at rest, not sunk for the menu tower.
			return menu.atRest(() => {
				const box = new THREE.Box3();
				const boxes = room.wallWords.map((word) => view.pageBox(box.setFromObject(word)));
				return {
					x0: Math.min(...boxes.map((b) => b.x0)),
					y0: Math.min(...boxes.map((b) => b.y0)),
					x1: Math.max(...boxes.map((b) => b.x1)),
					y1: Math.max(...boxes.map((b) => b.y1))
				};
			});
		},
		headingSize: headings.size,
		fitHeading: headings.fitTo,
		destroy() {
			cancelAnimationFrame(frame);
			removeEventListener('scroll', onScroll);
			removeEventListener('pointermove', onPointer);
			document.documentElement.removeEventListener('pointerleave', onLeave);
			sizeObserver.disconnect();
			pageObserver.disconnect();
			resolution?.removeEventListener('change', onResolution);
			homeClock?.clockwork.dispose();
			sun.value.set(...LIGHT_DIR).normalize();
			easeFamilies(Infinity);
			for (const d of kit.disposables) d.dispose();
			renderer.dispose();
			// Pages change without a reload: give the context back at once, as
			// browsers allow only a few at a time.
			renderer.forceContextLoss();
		}
	};
}
