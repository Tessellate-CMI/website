<script lang="ts">
	import { afterNavigate } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { prefersReducedMotion } from 'svelte/motion';
	import logoMark from '#lib/assets/logo-mark.webp';
	import { navLinks, site } from '#lib/content/site.ts';
	import { Z_ON_SCREEN, faceMatrix } from '#lib/scene/iso.ts';
	import { menuLayout } from '#lib/scene/menu-layout.ts';
	import type { MenuHandle } from '#lib/scene/menu.ts';
	import { stage, type MenuDriver, type MenuPlacement } from '#lib/scene/stage.ts';

	// Desktop navigation: a rail on the left with a lever. Pulling the lever
	// builds an isometric block out of cubes, and the links below are laid onto
	// its faces with CSS transforms, so they stay real, focusable links.
	//
	// On the home page the block grows out of the hero's own grid (the hero
	// registers itself in scene/stage.ts). On other pages there is no grid, so
	// the cubes are drawn on this component's own overlay canvas (scene/menu.ts).
	//
	// PLACEHOLDER: the lever is a stand-in for the planned character animation
	// (something pulling a lever). To swap it in, replace the markup inside the
	// `.lever` button and keep `pull()` as the moment the cubes start.

	type State = 'closed' | 'pulling' | 'opening' | 'open' | 'closing';
	const PULL_MS = 340;

	let menuState = $state<State>('closed');
	let width = $state(0);
	let height = $state(0);
	let canvas = $state<HTMLCanvasElement>();
	let lever = $state<HTMLButtonElement>();
	let nav = $state<HTMLElement>();
	// Set when WebGL is unavailable; the menu then falls back to a flat panel.
	let flat = $state(false);

	let menu: MenuHandle | undefined;
	// Whichever scene is drawing the block right now.
	let active: MenuDriver | MenuHandle | undefined;
	// Where that scene put the block, when it decides (the hero does).
	let placed = $state<MenuPlacement>();
	let inScene = $state(false);
	let loading: Promise<void> | undefined;
	// Whether the lever is down, i.e. the menu should be open.
	let wanted = $state(false);
	let busy = false;

	const layout = $derived(placed ?? menuLayout(width || 1280, height || 800, navLinks.length));
	const isOpen = $derived(menuState === 'open');

	const isActive = (href: string) =>
		href === '/'
			? page.url.pathname === resolve('/')
			: page.url.pathname.startsWith(resolve(href as '/'));

	function load() {
		if (stage.driver) return Promise.resolve();
		loading ??= import('#lib/scene/menu.ts')
			.then(({ createMenu }) => {
				if (!canvas) return;
				menu = createMenu(canvas, {
					rows: navLinks.length,
					reducedMotion: prefersReducedMotion.current
				});
			})
			.catch(() => {
				flat = true;
			});
		return loading;
	}

	const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

	// The cube wave starts where the lever is.
	function origin() {
		const r = lever?.getBoundingClientRect();
		return r ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : { x: 0, y: height / 2 };
	}

	// The lever only records what is wanted; `sync` then opens or closes until
	// the menu matches, so a pull during an animation is queued, not lost.
	async function sync() {
		if (busy) return;
		busy = true;
		while ((menuState === 'open') !== wanted) {
			if (wanted) {
				menuState = 'pulling';
				inScene = !!stage.driver;
				await Promise.all([wait(prefersReducedMotion.current ? 0 : PULL_MS), load()]);
				menuState = 'opening';
				active = stage.driver ?? menu;
				placed = (await active?.open(origin())) ?? undefined;
				menuState = 'open';
				if (wanted) nav?.querySelector('a')?.focus({ preventScroll: true });
			} else {
				menuState = 'closing';
				await active?.close(origin());
				menuState = 'closed';
			}
		}
		busy = false;
	}

	function pull() {
		wanted = !wanted;
		sync();
	}

	function close() {
		if (!wanted) return;
		wanted = false;
		sync();
	}

	// Following a link closes the menu, which uncovers the new page.
	afterNavigate(() => {
		close();
	});

	// The page must not scroll under the block: on the home page the block is
	// part of the scene and would slide away.
	$effect(() => {
		document.documentElement.style.overflow = wanted ? 'hidden' : '';
		// Page content floats above the scene, so fade it out while the block
		// built from that scene is up (see layout.css).
		document.documentElement.classList.toggle('menu-in-scene', wanted && inScene);
	});

	$effect(() => () => menu?.destroy());
</script>

<svelte:window
	bind:innerWidth={width}
	bind:innerHeight={height}
	onkeydown={(e) => e.key === 'Escape' && close()}
/>

<aside class="rail fixed inset-y-0 left-0 z-50 hidden w-20 flex-col items-center lg:flex">
	<a href={resolve('/')} class="home" aria-label="{site.name} home">T</a>

	<button
		bind:this={lever}
		class="lever"
		class:pulled={wanted}
		aria-expanded={wanted}
		aria-controls="iso-menu"
		onclick={pull}
		onpointerenter={load}
		onfocus={load}
	>
		<span class="slot" aria-hidden="true">
			<img class="knob" src={logoMark} width="56" height="56" alt="" />
		</span>
		<span class="caption">{wanted ? 'Close' : 'Menu'}</span>
	</button>

	<span class="year" aria-hidden="true">2027</span>
</aside>

<div
	id="iso-menu"
	class="overlay fixed inset-0 z-40 hidden lg:block"
	class:open={isOpen}
	class:flat={flat && menuState !== 'closed'}
	inert={!isOpen}
>
	<canvas bind:this={canvas} class="absolute inset-0 h-full w-full" aria-hidden="true"></canvas>

	<nav bind:this={nav} aria-label="Menu">
		<ul>
			{#each navLinks as link, i (link.href)}
				<li
					class="row"
					style:left="{layout.cornerX}px"
					style:top="{layout.cornerY + i * layout.rowHeight}px"
					style:--i={i}
					style:--row="{layout.rowHeight / Z_ON_SCREEN}px"
					style:--cube="{layout.cube}px"
				>
					<span
						class="number raised"
						style:transform="{faceMatrix.left} translateX(-100%)"
						data-text={String(i + 1).padStart(2, '0')}
						aria-hidden="true"
					>
						<span class="face">{String(i + 1).padStart(2, '0')}</span>
					</span>
					<a
						href={resolve(link.href)}
						class="label raised"
						style:transform={faceMatrix.right}
						data-text={link.label}
						aria-current={isActive(link.href) ? 'page' : undefined}
						onmouseenter={() => active?.setHover(i)}
						onmouseleave={() => active?.setHover(-1)}
						onfocus={() => active?.setHover(i)}
						onblur={() => active?.setHover(-1)}
					>
						<span class="face">{link.label}</span>
					</a>
				</li>
			{/each}
		</ul>
	</nav>
</div>

<style>
	.rail {
		background: #fff;
		border-right: 2px solid #111;
		color: #111;
		justify-content: space-between;
		padding: 1rem 0;
	}

	.home {
		font-family: var(--font-display);
		font-weight: 900;
		font-size: 2.4rem;
		line-height: 1;
	}

	.year {
		font-family: var(--font-pixel);
		font-size: 0.9rem;
		letter-spacing: 0.2em;
		writing-mode: vertical-rl;
	}

	.lever {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.75rem;
		cursor: pointer;
	}

	.slot {
		position: relative;
		display: block;
		width: 14px;
		height: 150px;
		border: 2px solid #111;
		border-radius: 7px;
		background: #bfefec;
	}

	.knob {
		position: absolute;
		top: -8px;
		left: 50%;
		max-width: none;
		margin-left: -28px;
		border: 2px solid #111;
		border-radius: 50%;
		background: #fff;
		transition: transform 0.34s cubic-bezier(0.5, 0, 0.3, 1.4);
	}

	.lever:hover .knob {
		transform: translateY(10px);
	}

	.lever.pulled .knob {
		transform: translateY(106px) rotate(120deg);
	}

	.caption {
		font-size: 0.95rem;
		letter-spacing: 0.15em;
		text-transform: uppercase;
	}

	.overlay {
		pointer-events: none;
		color: #111;
	}

	.overlay.open {
		pointer-events: auto;
	}

	/* Without WebGL there are no cubes, so show a plain panel instead. */
	.overlay.flat {
		background: #bfefec;
	}

	.row {
		position: absolute;
		width: 0;
		height: 0;
	}

	.number,
	.label {
		position: absolute;
		top: 0;
		left: 0;
		height: var(--row);
		line-height: var(--row);
		transform-origin: 0 0;
		white-space: nowrap;
		opacity: 0;
		transition: opacity 0.2s;
	}

	.label {
		padding: 0 calc(var(--cube) * 0.5);
		font-family: var(--font-display);
		font-weight: 900;
		font-size: calc(var(--row) * 0.7);
		text-transform: uppercase;
	}

	.number {
		padding: 0 calc(var(--cube) * 0.5);
		font-family: var(--font-display);
		font-weight: 400;
		font-size: calc(var(--row) * 0.34);
	}

	.open .number,
	.open .label {
		opacity: 1;
		transition-duration: 0.35s;
		transition-delay: calc(var(--i) * 60ms);
	}

	/* The lettering stands out of the block's faces like the title in the hero:
	   a white, hatched front with an ink body behind it. The faces are drawn
	   with a shear (see faceMatrix), under which a step of (1, 1) here, or
	   (-1, 1) on the left face, is a step straight out of the wall on screen.
	   The body is the same text again, stacked along that step. */
	.raised {
		--out: 1;
		--depth: calc(var(--row) * 0.075);
		--step: calc(var(--depth) / 8);
		--stroke: max(1.5px, calc(var(--row) * 0.018));
	}

	.number.raised {
		--out: -1;
		--depth: calc(var(--row) * 0.035);
		--stroke: 1px;
	}

	.raised::before {
		content: attr(data-text);
		position: absolute;
		top: 0;
		left: 0;
		padding: inherit;
		color: #111;
		-webkit-text-stroke: var(--stroke) #111;
		text-shadow:
			calc(var(--step) * 1 * var(--out)) calc(var(--step) * 1) 0 #111,
			calc(var(--step) * 2 * var(--out)) calc(var(--step) * 2) 0 #111,
			calc(var(--step) * 3 * var(--out)) calc(var(--step) * 3) 0 #111,
			calc(var(--step) * 4 * var(--out)) calc(var(--step) * 4) 0 #111,
			calc(var(--step) * 5 * var(--out)) calc(var(--step) * 5) 0 #111,
			calc(var(--step) * 6 * var(--out)) calc(var(--step) * 6) 0 #111,
			calc(var(--step) * 7 * var(--out)) calc(var(--step) * 7) 0 #111,
			calc(var(--step) * 8 * var(--out)) calc(var(--step) * 8) 0 #111;
	}

	.face {
		position: relative;
		display: inline-block;
		transform: translate(calc(var(--depth) * var(--out)), var(--depth));
		color: transparent;
		/* The "Text Front" hatching: thin diagonal lines on white. */
		background:
			repeating-linear-gradient(
				45deg,
				transparent 0 calc(var(--row) * 0.05),
				#111 calc(var(--row) * 0.05) calc(var(--row) * 0.062)
			),
			#fff;
		-webkit-background-clip: text;
		background-clip: text;
		-webkit-text-stroke: var(--stroke) #111;
		paint-order: stroke fill;
	}

	.number .face {
		background: #fff;
		-webkit-background-clip: text;
		background-clip: text;
	}

	/* The current page stands further out, with a plain white front. */
	.label[aria-current='page'] {
		--depth: calc(var(--row) * 0.12);
	}

	.label[aria-current='page'] .face {
		background: #fff;
		-webkit-background-clip: text;
		background-clip: text;
	}

	.label:hover .face,
	.label:focus-visible .face {
		transform: translate(calc(var(--depth) * 1.5 * var(--out)), calc(var(--depth) * 1.5));
	}

	.face {
		transition: transform 0.15s;
	}

	.label:focus-visible {
		outline: 3px solid #111;
		outline-offset: -6px;
	}

	@media (prefers-reduced-motion: reduce) {
		.knob,
		.number,
		.label,
		.face {
			transition: none;
		}
	}
</style>
