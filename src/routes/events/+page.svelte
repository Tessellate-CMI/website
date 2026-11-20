<script lang="ts">
	import { flip } from 'svelte/animate';
	import { fade } from 'svelte/transition';
	import { prefersReducedMotion } from 'svelte/motion';
	import PageHeader from '#lib/components/PageHeader.svelte';
	import Section from '#lib/components/Section.svelte';
	import EventCard from '#lib/components/EventCard.svelte';
	import { events } from '#lib/content/events.ts';
	import { site } from '#lib/content/site.ts';

	const categories = ['All', ...new Set(events.map((e) => e.category)), 'New this year'];
	let active = $state('All');

	const shown = $derived(
		events.filter(
			(e) => active === 'All' || e.category === active || (active === 'New this year' && e.isNew)
		)
	);
	const duration = $derived(prefersReducedMotion.current ? 0 : 300);
</script>

<svelte:head>
	<title>Events · {site.name}</title>
</svelte:head>

<PageHeader
	number="03 / EVENTS"
	title="Events"
	intro="Talks, contests, tournaments and concerts across four days. The schedule will follow once the dates are announced."
/>

<Section>
	<h2 class="sr-only">Event list</h2>
	<!-- The filter is a control panel, like the one in the home page scene. -->
	<div
		class="slab slab-blush flex flex-wrap items-center gap-3 p-4"
		role="group"
		aria-label="Filter by category"
	>
		<span class="kicker" aria-hidden="true">SORT</span>
		{#each categories as category (category)}
			<button class="button" aria-pressed={active === category} onclick={() => (active = category)}>
				{category}
			</button>
		{/each}
		<span class="kicker ml-auto" aria-live="polite">
			{String(shown.length).padStart(2, '0')} / {String(events.length).padStart(2, '0')}
		</span>
	</div>

	<div class="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
		{#each shown as event, i (event.slug)}
			<div animate:flip={{ duration }} transition:fade={{ duration }}>
				<EventCard {event} index={i} />
			</div>
		{/each}
	</div>
</Section>
