<script lang="ts">
	import type { FestEvent } from '#lib/content/events.ts';
	import { reveal } from '#lib/motion/reveal.ts';

	let { event, index = 0 }: { event: FestEvent; index?: number } = $props();
</script>

<article class="slab flex h-full flex-col p-5" {@attach reveal({ delay: (index % 3) * 80 })}>
	<div class="flex items-center justify-between gap-3">
		<span class="kicker" aria-hidden="true">
			{String(index + 1).padStart(2, '0')}
		</span>
		<span class="flex gap-2">
			{#if event.isNew}<span class="tag tag-new">New</span>{/if}
			<span class="tag">{event.category}</span>
		</span>
	</div>
	<h3 class="mt-5 font-display text-2xl leading-tight font-black uppercase">{event.title}</h3>
	<p class="mt-3 grow">{event.description}</p>
	{#if event.items}
		<ul class="mt-4 flex flex-wrap gap-2">
			{#each event.items as item (item)}
				<li class="chip">{item}</li>
			{/each}
		</ul>
	{/if}
	{#if event.day}
		<p class="mt-4 text-sm">Day {event.day}{event.time ? ` · ${event.time}` : ''}</p>
	{/if}
	{#if event.registerUrl}
		<!-- External link, so resolve() does not apply. -->
		<!-- eslint-disable svelte/no-navigation-without-resolve -->
		<a href={event.registerUrl} rel="noopener" target="_blank" class="button mt-5 self-start">
			Register
		</a>
		<!-- eslint-enable svelte/no-navigation-without-resolve -->
	{/if}
</article>
