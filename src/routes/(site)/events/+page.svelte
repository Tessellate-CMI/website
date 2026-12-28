<script lang="ts">
	// Every event, by category. Each category has its heading in 3D and an
	// exhibit built from its own events (tools/models/build.py, animated in
	// scene/exhibits.ts).
	import EventList from '#lib/components/EventList.svelte';
	import Opening from '#lib/components/Opening.svelte';
	import Schedule from '#lib/components/Schedule.svelte';
	import Section from '#lib/components/Section.svelte';
	import World from '#lib/components/World.svelte';
	import { pages, type Category } from '#lib/content/pages.ts';
	import { festDates } from '#lib/content/schedule.ts';
	import { site } from '#lib/content/site.ts';
	import type { StationKind } from '#lib/scene/page-world.ts';

	const page = pages.events;
	const schedule = {
		id: 'schedule',
		head: page.schedule.head,
		title: page.schedule.title,
		body: [page.schedule.intro.replace('{dates}', festDates())]
	};
	const STATIONS: Partial<Record<Category, StationKind>> = {
		Signature: 'bigfour',
		Contests: 'contests',
		Gaming: 'gaming',
		Sports: 'sports',
		Stage: 'stage'
	};
	const stations = page.categories.flatMap((c) => STATIONS[c.category] ?? []);
	const last = page.categories.length - 1;
</script>

<svelte:head>
	<title>Events · {site.name}</title>
</svelte:head>

<Opening name="Events" number={page.number} lede={page.lede} />

<Section section={schedule} wide>
	<Schedule />
</Section>

{#each page.categories as c, n (c.category)}
	<Section
		section={{ id: c.category, head: c.head, title: c.title, body: c.intro ? [c.intro] : [] }}
		station={!!STATIONS[c.category]}
	>
		<EventList category={c.category} />
		{#if n === last && page.outro}
			<p class="copy muted">{page.outro}</p>
		{/if}
	</Section>
{/each}

<World title="EVENTS" {stations} />
