<script lang="ts">
	import type { Attachment } from 'svelte/attachments';
	import { prefersReducedMotion } from 'svelte/motion';
	import { navLinks, site } from '#lib/content/site.ts';
	import type { HeroHandle } from '#lib/scene/hero.ts';

	// The hero is a WebGL scene (scene/hero.ts) on a fixed canvas behind the
	// page. three.js is loaded on demand so it stays out of the main bundle; the
	// aqua background shows until the first frame is ready.

	let handle = $state<HeroHandle>();

	const scene: Attachment<HTMLCanvasElement> = (canvas) => {
		let created: HeroHandle | undefined;
		let cancelled = false;
		const reducedMotion = prefersReducedMotion.current;
		import('#lib/scene/hero.ts')
			.then(({ createHero }) => {
				if (cancelled) return;
				created = createHero(canvas, {
					reducedMotion,
					menuRows: navLinks.length,
					countdownTo: Date.parse(site.countdownTo)
				});
				handle = created;
			})
			.catch(() => {
				// No WebGL: the plain background stays.
			});

		return () => {
			cancelled = true;
			created?.destroy();
			handle = undefined;
		};
	};
</script>

<div class="backdrop fixed inset-0 -z-10" aria-hidden="true">
	<canvas class="h-full w-full" class:ready={handle} {@attach scene}></canvas>
</div>

<section class="relative h-svh">
	<h1 class="sr-only">{site.name}</h1>
</section>

<style>
	.backdrop {
		background: #bfefec;
	}

	canvas {
		opacity: 0;
		transition: opacity 0.4s;
	}

	canvas.ready {
		opacity: 1;
	}
</style>
