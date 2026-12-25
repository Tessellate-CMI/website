<script lang="ts">
	// The menu trigger on the left edge (see world/trigger.ts). It stays in the
	// layout while pages change, and works the current page's world.
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import type { Path } from '$app/types';
	import { page } from '$app/state';
	import { navLinks } from '#lib/content/site.ts';
	import { connectTrigger } from '#lib/world/session.ts';
	import { createTrigger, type Trigger } from '#lib/world/trigger.ts';

	let actor: HTMLCanvasElement;
	let button: HTMLButtonElement;
	let trigger: Trigger | undefined;

	const pages = navLinks.map((l) => ({
		href: resolve(l.href.slice(1) as Path),
		// What a screen reader says: the callout too, where there is one.
		label: 'callout' in l ? `${l.label}: ${l.callout}` : l.label
	}));
	// Pages outside the world (STEMS) are loaded afresh: a page change would
	// carry the world's stylesheet into them.
	const outside = new Set<string>(
		navLinks.filter((l) => 'outside' in l).map((l) => resolve(l.href.slice(1) as Path))
	);
	const bare = (path: string) => path.replace(/\/+$/, '') || '/';
	const hereOf = (path: string) => pages.findIndex((p) => bare(p.href) === bare(path));

	$effect(() => {
		const here = hereOf(page.url.pathname);
		trigger?.setHere(here);
	});
	// Phones: the back gesture took the open menu's history entry off.
	$effect(() => {
		if (!page.state.menu) trigger?.back();
	});

	onMount(() => {
		const t = createTrigger({
			actor,
			button,
			pages,
			here: hereOf(page.url.pathname),
			// The pages' addresses are resolved above, base path and all.
			navigate: (href, replace) => {
				// eslint-disable-next-line svelte/no-navigation-without-resolve
				if (!outside.has(href)) return goto(href, { replace });
				if (replace) location.replace(href);
				else location.assign(href);
			},
			// A history entry for the same page, with no navigation.
			// eslint-disable-next-line svelte/no-navigation-without-resolve
			pushMenuEntry: () => goto(page.url.href, { shallow: true, state: { menu: true } }),
			popMenuEntry: () => history.back()
		});
		trigger = t;
		const disconnect = connectTrigger(t);
		return () => {
			disconnect();
			t.destroy();
			trigger = undefined;
		};
	});
</script>

<canvas id="actor" bind:this={actor} aria-hidden="true"></canvas>
<button
	id="trigger"
	bind:this={button}
	type="button"
	aria-label="Menu"
	aria-haspopup="dialog"
	aria-expanded="false"
></button>
