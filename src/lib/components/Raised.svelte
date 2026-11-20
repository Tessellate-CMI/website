<script lang="ts">
	// Lettering that stands out of the page like the title in the hero: a white,
	// hatched front with an ink body behind it, stepping down and to the right.
	// Sized in em, so it follows the font size of whatever it sits in.
	// Each word is its own piece, so a long heading wraps between words and the
	// body always sits exactly behind its front.
	let { text, solid = false }: { text: string; solid?: boolean } = $props();
	const words = $derived(text.split(' '));
</script>

{#each words as word, i (i)}
	<span class="raised" class:solid data-text={word}><span class="face">{word}</span></span>
{/each}

<style>
	.raised {
		--depth: 0.09em;
		--step: calc(var(--depth) / 8);
		--stroke: max(1.5px, 0.02em);
		position: relative;
		display: inline-block;
		padding: 0 var(--depth) var(--depth) 0;
		white-space: nowrap;
	}

	/* The gap between words (the pieces themselves hold no spaces). */
	.raised:not(:last-child) {
		margin-right: 0.2em;
		font-family: var(--font-display);
		font-weight: 900;
		line-height: 0.95;
		text-transform: uppercase;
	}

	.raised::before {
		content: attr(data-text);
		position: absolute;
		top: 0;
		left: 0;
		color: #111;
		-webkit-text-stroke: var(--stroke) #111;
		text-shadow:
			calc(var(--step) * 1) calc(var(--step) * 1) 0 #111,
			calc(var(--step) * 2) calc(var(--step) * 2) 0 #111,
			calc(var(--step) * 3) calc(var(--step) * 3) 0 #111,
			calc(var(--step) * 4) calc(var(--step) * 4) 0 #111,
			calc(var(--step) * 5) calc(var(--step) * 5) 0 #111,
			calc(var(--step) * 6) calc(var(--step) * 6) 0 #111,
			calc(var(--step) * 7) calc(var(--step) * 7) 0 #111,
			calc(var(--step) * 8) calc(var(--step) * 8) 0 #111;
	}

	.face {
		position: relative;
		display: inline-block;
		transform: translate(var(--depth), var(--depth));
		color: transparent;
		/* The "Text Front" hatching of the key art: thin diagonal lines on white. */
		background: repeating-linear-gradient(45deg, transparent 0 0.07em, #111 0.07em 0.085em), #fff;
		-webkit-background-clip: text;
		background-clip: text;
		-webkit-text-stroke: var(--stroke) #111;
		paint-order: stroke fill;
	}

	.solid .face {
		background: #fff;
		-webkit-background-clip: text;
		background-clip: text;
	}
</style>
