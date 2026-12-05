<script lang="ts" module>
	/** The first page the visitor opens has the screen from the start (it is in the prerendered page). */
	let over = false;
</script>

<script lang="ts">
	// The loading screen: the room's aqua with the fest's logo tessellated
	// faintly over it (an endless wallpaper sliding slowly along its lattice,
	// drawn from the logo's mesh by tools/loader/pattern.mjs), and a hairline
	// in the middle filling as the loading gets on. Kept light on purpose: a
	// plate with the logo on it over the full-strength pattern was too heavy.
	//
	// It stands over the first page opened from before any script runs until
	// its world is up and every model it fetches has come; without scripts (no
	// world to wait for) it never shows. After that it comes back whenever a
	// page's world is built again: a page changed (through the tower or the
	// browser's back button), a phone turned. Then it goes as soon as the
	// world is drawn, so the tower can be seen sinking on the new page.
	import { onMount } from 'svelte';
	import { watchLoading } from '#lib/scene/loading.ts';
	import pattern from '#lib/assets/loader/pattern.svg?url';

	/** Waited for at most this long, whatever is still loading. */
	const LONGEST = 20_000;
	/** Up and gone again quicker than this: it just goes, without fading. */
	const BLINK = 200;

	let shown = $state(!over);
	let leaving = $state(false);
	/** Back over a page already open: it fades in. */
	let again = $state(false);
	/** How far the loading has got, 0 to 1; it never goes back. */
	let progress = $state(0);

	onMount(() => {
		let phase: 'first' | 'idle' | 'again' = over ? 'idle' : 'first';
		over = true;
		/** What had come when it came back: its bar counts from there, over what
		 *  was still on its way then and whatever starts after. */
		let from = 0;
		let since = 0;
		let going = false;
		let frame = 0;
		let timer = 0;
		let gone = 0;

		const leave = () => {
			if (going) return;
			going = true;
			clearTimeout(timer);
			// Let the world draw its first frames under the plate before it goes.
			frame = requestAnimationFrame(() => {
				frame = requestAnimationFrame(() => {
					progress = 1;
					const blink = phase === 'again' && performance.now() - since < BLINK;
					phase = 'idle';
					if (blink) shown = false;
					else {
						leaving = true;
						gone = window.setTimeout(() => (shown = false), 650);
					}
				});
			});
		};
		const comeBack = (done: number) => {
			phase = 'again';
			from = done;
			since = performance.now();
			going = false;
			progress = 0;
			leaving = false;
			again = true;
			shown = true;
			clearTimeout(gone);
			timer = window.setTimeout(leave, LONGEST);
		};

		if (phase === 'first') timer = window.setTimeout(leave, LONGEST);
		// (Called at once with how things stand, which may already be done.)
		const stop = watchLoading((done, total, building) => {
			if (phase === 'idle') {
				if (!building) return;
				comeBack(done);
			}
			if (going) return;
			if (total > from) progress = Math.max(progress, (done - from) / (total - from));
			// The first page waits for everything (its world, started before this
			// ran, with it); later ones only for the world.
			if (phase === 'first' ? total > 0 && done === total : building === 0) leave();
		});
		return () => {
			stop();
			clearTimeout(timer);
			clearTimeout(gone);
			cancelAnimationFrame(frame);
		};
	});
</script>

<svelte:head>
	<link rel="preload" href={pattern} as="image" type="image/svg+xml" />
</svelte:head>

{#if shown}
	<div class="loader" class:leaving class:again style:--pattern="url({pattern})">
		<div class="wallpaper" aria-hidden="true"></div>
		<div
			class="bar"
			role="progressbar"
			aria-label="Loading the page"
			aria-valuemin={0}
			aria-valuemax={100}
			aria-valuenow={Math.round(progress * 100)}
		>
			<span style:transform="scaleX({progress})"></span>
		</div>
	</div>
{/if}

<style>
	.loader {
		/* One voxel of the pictures, on the page. */
		--v: 8px;
		/* The wallpaper's tile and one step of its lattice (tools/loader/pattern.mjs:
		   22.52 × 39 voxels; one step along the logo's y axis is 1.5 tiles across
		   and half a tile up). */
		--tile-w: calc(var(--v) * 22.52);
		--tile-h: calc(var(--v) * 39);
		--step-x: calc(var(--v) * 33.78);
		--step-y: calc(var(--v) * 19.5);
		position: fixed;
		inset: 0;
		z-index: 200;
		display: none;
		place-items: center;
		overflow: hidden;
		background: var(--aqua);
		transition: opacity 0.6s var(--ease);
		/* Should the page's script never run, it does not stay up for ever. */
		animation: give-up 0s 30s forwards;
	}
	:global(.js:not(.no-world)) .loader {
		display: grid;
	}
	.loader.again {
		animation:
			give-up 0s 30s forwards,
			fade-in 0.2s backwards;
	}
	.loader.leaving {
		opacity: 0;
		pointer-events: none;
	}
	.wallpaper {
		position: absolute;
		top: 0;
		left: calc(var(--step-x) * -1);
		width: calc(100% + var(--step-x));
		height: calc(100% + var(--step-y));
		background: var(--pattern) 0 0 / var(--tile-w) var(--tile-h) repeat;
		/* A whisper of it: texture more than picture. */
		opacity: 0.13;
		animation: slide 26s linear infinite;
		will-change: transform;
	}
	/* A hairline: its track faint, what has come in ink. */
	.bar {
		position: relative;
		width: min(140px, 40vw);
		height: var(--line);
		background: rgb(26 26 26 / 0.18);
	}
	.bar span {
		display: block;
		height: 100%;
		background: var(--ink);
		transform-origin: left;
		transition: transform 0.5s var(--ease);
	}

	/* Up and to the right, along the logo's y axis: one lattice step a lap. */
	@keyframes slide {
		to {
			transform: translate(var(--step-x), calc(var(--step-y) * -1));
		}
	}
	@keyframes fade-in {
		from {
			opacity: 0;
		}
	}
	@keyframes give-up {
		to {
			visibility: hidden;
		}
	}

	@media (max-width: 640px) {
		.loader {
			--v: 6px;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.wallpaper {
			animation: none;
		}
	}
</style>
