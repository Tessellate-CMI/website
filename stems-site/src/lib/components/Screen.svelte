<script lang="ts">
	// The artwork's monitor, for pages where it has to grow with its contents.
	import type { Snippet } from 'svelte';
	let { children }: { children: Snippet } = $props();
	const lights = ['red', 'yellow', 'teal', 'green'];
</script>

{#snippet strip(shift: number)}
	<div class="strip" aria-hidden="true">
		{#each { length: 8 }, n}<i style:background="var(--{lights[(n + shift) % 4]})"></i>{/each}
	</div>
{/snippet}

<div class="monitor">
	{@render strip(0)}
	<div class="screen">{@render children()}</div>
	{@render strip(1)}
</div>

<style>
	.monitor {
		display: flex;
		align-items: flex-start;
		width: min(66rem, 100% - 1.5rem);
		margin: 0 auto;
	}
	.screen {
		flex: 1;
		min-width: 0;
		align-self: stretch;
		padding: clamp(1.25rem, 3.5vw, 3rem);
		border: clamp(9px, 1.4vw, 18px) solid var(--steel);
		border-radius: 1.4rem;
		outline: var(--line) solid var(--ink);
		background:
			linear-gradient(#fff, #fff) padding-box,
			var(--steel);
		box-shadow: inset 0 0 0 var(--line) var(--ink);
	}
	.strip {
		display: flex;
		flex-direction: column;
		justify-content: space-around;
		align-items: center;
		width: clamp(16px, 4vw, 52px);
		height: 30rem;
		margin-top: 2.5rem;
		padding: 0.6rem 0;
		border: var(--line) solid var(--ink);
		background: var(--steel-light);
	}
	.strip:first-child {
		border-right: 0;
		border-radius: 1.4rem 0 0 1.4rem;
	}
	.strip:last-child {
		border-left: 0;
		border-radius: 0 1.4rem 1.4rem 0;
	}
	i {
		width: 45%;
		aspect-ratio: 1;
		border: calc(var(--line) * 0.8) solid var(--ink);
		border-radius: 50%;
	}
</style>
