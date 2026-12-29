<script lang="ts">
	// The artwork's green sheet, laced down both sides with red cord. It grows
	// with what is on it, and the lacing repeats.
	import type { Snippet } from 'svelte';
	import { asset } from '$app/paths';
	let { children, width = '62rem' }: { children: Snippet; width?: string } = $props();
</script>

<div class="sheet" style:--width={width}>
	<div class="cord left" style:background-image="url({asset('art/cord-left.webp')})"></div>
	<div class="cord right" style:background-image="url({asset('art/cord-right.webp')})"></div>
	<div class="inner">{@render children()}</div>
</div>

<style>
	.sheet {
		--s: clamp(0.28px, 0.062vw, 0.8px);
		position: relative;
		width: min(var(--width), 100% - var(--s) * 290);
		margin: 0 auto;
		border: var(--line) solid var(--ink);
		background: var(--green);
	}
	.inner {
		position: relative;
		padding: clamp(1.75rem, 4vw, 3.5rem) calc(var(--s) * 92 + clamp(0.5rem, 1.5vw, 1.5rem));
	}
	.cord {
		position: absolute;
		top: 1.2rem;
		bottom: 0;
		background-repeat: repeat-y;
		background-size: 100% auto;
	}
	.left {
		width: calc(var(--s) * 242);
		left: calc(var(--s) * -149 - var(--line));
	}
	.right {
		width: calc(var(--s) * 228);
		right: calc(var(--s) * -140 - var(--line));
	}
</style>
