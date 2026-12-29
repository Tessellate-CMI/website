<script lang="ts">
	// The top of every page but home: a stretch of the artwork's rainbows going
	// down into its bank of cloud, then the page's name on the teal bar.
	// `from`: how far down the picture the stretch starts, in 1400ths of its width.
	import type { Snippet } from 'svelte';
	import { asset } from '$app/paths';
	import Bar from './Bar.svelte';

	let {
		title,
		from = 0,
		flip = false,
		children
	}: { title: string; from?: number; flip?: boolean; children?: Snippet } = $props();
</script>

<div class="window" style:--from={from}>
	<img
		class={['rainbow', { flip }]}
		src={asset('art/home-1.webp')}
		alt=""
		width="2732"
		height="2676"
	/>
	<img class="clouds" src={asset('art/clouds.webp')} alt="" width="2732" height="469" />
</div>
<Bar {title} />
{#if children}<div class="lede">{@render children()}</div>{/if}

<style>
	.window {
		position: relative;
		--w: max(100vw, 52rem);
		height: calc(var(--w) * 0.31);
		margin-bottom: 1rem;
		overflow: hidden;
	}
	img {
		position: absolute;
		left: 50%;
		width: var(--w);
		height: auto;
		translate: -50%;
	}
	.rainbow {
		top: calc(var(--w) / -1400 * var(--from));
		/* Stops behind the cloud, short of the window's edge, where it would
		   show through as a hairline. */
		clip-path: inset(0 0 calc(var(--w) * (0.9795 - 0.29 - var(--from) / 1400)) 0);
	}
	.flip {
		scale: -1 1;
	}
	.clouds {
		bottom: -4px;
	}
	.lede {
		width: min(42rem, 100% - 2.5rem);
		margin: 3.4rem auto 0;
		font-size: 1.2rem;
		text-align: center;
	}
</style>
