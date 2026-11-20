<script lang="ts">
	import { merchImage, type MerchItem } from '#lib/content/merch.ts';
	import { reveal } from '#lib/motion/reveal.ts';

	let { item, index = 0 }: { item: MerchItem; index?: number } = $props();
	const image = $derived(merchImage(item.image));
</script>

<article class="slab flex h-full flex-col" {@attach reveal({ delay: (index % 3) * 80 })}>
	<div class="aspect-square overflow-hidden border-b-2 border-ink">
		{#if image}
			<enhanced:img
				src={image}
				alt={item.name}
				sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
				loading="lazy"
				class="h-full w-full object-cover"
			/>
		{:else}
			<div class="hatch grid h-full place-items-center">
				<span class="tag">Design in progress</span>
			</div>
		{/if}
	</div>
	<div class="p-5">
		<div class="flex items-baseline justify-between gap-4">
			<h3 class="font-display text-xl font-black uppercase">{item.name}</h3>
			{#if item.price}<span class="kicker">{item.price}</span>{/if}
		</div>
		<p class="mt-2">{item.description}</p>
	</div>
</article>
