<script lang="ts">
	// The artwork's teal bar, with its two knots, holding a page's or a
	// section's name, and under it anything put inside.
	import type { Snippet } from 'svelte';
	import { asset } from '$app/paths';
	let {
		title,
		level = 1,
		children
	}: { title: string; level?: 1 | 2; children?: Snippet } = $props();
</script>

<div class="wrap">
	<img class="right" src={asset('art/bar-right.webp')} alt="" />
	<img class="left" src={asset('art/bar-left.webp')} alt="" />
	<div class={['bar', { full: children }]}>
		<svelte:element this={`h${level}`}>{title}</svelte:element>
		{@render children?.()}
	</div>
</div>

<style>
	.wrap {
		position: relative;
		--s: clamp(0.55px, 0.09vw, 1.25px); /* one unit of the drawing */
		width: min(61rem, 100% - 3.5rem);
		margin: 0 auto;
	}
	.bar {
		position: relative;
		display: grid;
		place-items: center;
		min-height: clamp(5rem, 11vw, 9rem);
		padding: 0.8rem 1.5rem;
		border: var(--line) solid var(--ink);
		border-radius: 0.8rem;
		background: var(--teal);
		text-align: center;
	}
	.full {
		gap: clamp(1.25rem, 3vw, 2.25rem);
		padding: clamp(1.5rem, 3.5vw, 2.5rem) clamp(1rem, 4vw, 3rem) clamp(1.25rem, 4vw, 3rem);
	}
	.bar :global(:is(h1, h2)) {
		font-size: clamp(2.3rem, 6.2vw, 5rem);
	}
	img {
		position: absolute;
		height: auto;
	}
	.right {
		width: calc(var(--s) * 192);
		right: calc(var(--s) * -54);
		top: calc(var(--s) * -55);
	}
	.left {
		width: calc(var(--s) * 154);
		left: calc(var(--s) * -55);
		bottom: calc(var(--s) * -76);
	}
</style>
