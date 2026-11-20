<script lang="ts">
	import PageHeader from '#lib/components/PageHeader.svelte';
	import PipeRun from '#lib/components/PipeRun.svelte';
	import Section from '#lib/components/Section.svelte';
	import MerchCard from '#lib/components/MerchCard.svelte';
	import { merch } from '#lib/content/merch.ts';
	import { site } from '#lib/content/site.ts';
	import { reveal } from '#lib/motion/reveal.ts';
</script>

<svelte:head>
	<title>Merch · {site.name}</title>
</svelte:head>

<PageHeader
	number="05 / MERCH"
	title="Merch"
	intro="Every year we come up with quirky maths designs for our T-shirts, often with a maths joke. CMI students wear them with pride long after the fest."
/>

<Section>
	<div class="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
		{#each merch as item, i (item.name)}
			<MerchCard {item} index={i} />
		{/each}
	</div>

	<PipeRun />

	<p class="slab slab-aqua max-w-2xl p-5 text-lg" {@attach reveal()}>
		This year’s designs are still on the production line. How to order will be announced here.
	</p>
</Section>
