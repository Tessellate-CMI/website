<script lang="ts">
	// The page's piece of the world: a WebGL scene (scene/page-world.ts) on a
	// fixed canvas behind the whole page, laid out round the page's text
	// (world/setup.ts). three.js loads on demand, so it stays out of the main
	// bundle. Without WebGL the page stays plain aqua and its headings show as
	// ordinary text.
	import { onMount } from 'svelte';
	import type { PageWorldHandle } from '#lib/scene/page-world.ts';
	import { PHONE_QUERY, TWO_ROW_QUERY } from '#lib/world/phone.ts';
	import { trackWorld } from '#lib/scene/loading.ts';
	import { attachWorld, detachWorld } from '#lib/world/session.ts';
	import { buildWorld, type WorldSpec } from '#lib/world/setup.ts';

	let spec: WorldSpec = $props();

	onMount(() => {
		const root = document.documentElement;
		let canvas: HTMLCanvasElement | null = null;
		let frame: HTMLDivElement | null = null;
		let world: PageWorldHandle | null = null;
		let live = true;

		function start() {
			// Outside the page's <main>, so the text can step back while the world
			// stays; in a frame the page's length, which scrolls with it.
			const mine = document.createElement('canvas');
			mine.id = 'world';
			frame = document.createElement('div');
			frame.id = 'world-frame';
			frame.setAttribute('aria-hidden', 'true');
			frame.append(mine);
			document.body.prepend(frame);
			canvas = mine;
			const current = () => live && canvas === mine;
			const built = buildWorld(mine, spec, current).then(
				(w) => {
					if (!current()) {
						w?.destroy();
						return null;
					}
					world = w;
					// For tests and the stylesheet: the world is up.
					if (w) root.dataset.world = 'ready';
					return w;
				},
				(err) => {
					if (current()) {
						console.warn('The 3D world could not be drawn:', err);
						root.classList.add('no-world');
					}
					return null;
				}
			);
			// The loading screen stands while it is built (and on the first page
			// opened, until the models it set loading have come too).
			attachWorld(trackWorld(built));
		}
		function stop() {
			delete root.dataset.world;
			detachWorld();
			world?.destroy();
			world = null;
			frame?.remove();
			frame = null;
			canvas = null;
		}

		start();
		// The phone layout is fixed when the world is built: crossing its width
		// (a phone turned, a window resized) builds it again. So do the
		// two-row widths (the home page's name, and every page's menu tower).
		const phone = matchMedia(PHONE_QUERY);
		const twoRow = matchMedia(TWO_ROW_QUERY);
		const rebuild = () => {
			stop();
			start();
		};
		phone.addEventListener('change', rebuild);
		twoRow.addEventListener('change', rebuild);
		return () => {
			live = false;
			phone.removeEventListener('change', rebuild);
			twoRow.removeEventListener('change', rebuild);
			stop();
		};
	});
</script>
