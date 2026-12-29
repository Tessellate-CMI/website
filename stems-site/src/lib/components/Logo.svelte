<script lang="ts">
	// The bubble letters from the artwork's STEMS camp badge, traced so they are
	// sharp at any size. `lively`: each letter drops in, one after another.
	import art from '#lib/letters.json';

	let { lively = false }: { lively?: boolean } = $props();
	const order = ['s1', 't', 'e', 'm', 's2'];
</script>

<svg viewBox="150 70 2700 1760" role="img" aria-label="STEMS" class={{ lively }}>
	{#each Object.entries(art.letters) as [name, letter] (name)}
		<g class="letter" style:--n={order.indexOf(name)}>
			<path d={letter.d} transform={letter.transform} fill="var(--{letter.colour})" />
		</g>
	{/each}
</svg>

<style>
	svg {
		display: block;
		width: 100%;
		overflow: visible;
	}
	path {
		stroke: var(--ink);
		stroke-width: 300;
		stroke-linejoin: round;
	}
	.lively .letter {
		transform-box: fill-box;
		transform-origin: 50% 100%;
		animation: drop 0.6s cubic-bezier(0.3, 1.5, 0.5, 1) calc(var(--n) * 70ms + 0.1s) backwards;
	}
	@keyframes drop {
		from {
			opacity: 0;
			transform: translateY(-18%) scale(0.8, 1.15);
		}
	}
</style>
