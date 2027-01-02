<script lang="ts">
	// Home: the hero's room (TESSE | LLATE, the logo on its stand, the 2027),
	// the gear clock with a block for every day left, then the main events
	// (over two sections), what's on, and CMI.
	import MainEvents from '#lib/components/MainEvents.svelte';
	import Section from '#lib/components/Section.svelte';
	import World from '#lib/components/World.svelte';
	import { pages } from '#lib/content/pages.ts';
	import { site } from '#lib/content/site.ts';
	import type { PageWorldHandle, StationKind } from '#lib/scene/page-world.ts';
	import { placeHomeNotes } from '#lib/world/home-notes.ts';
	import { mainEventsFirst, mainEventsSecond } from '#lib/content/mainEvents.ts';

	const home = pages.home;
	const opens = Date.parse(site.countdownTo);
	// The site's name for search engines, which otherwise guess one.
	const siteData = JSON.stringify({
		'@context': 'https://schema.org',
		'@type': 'WebSite',
		name: site.shortName,
		alternateName: [site.name, 'Tessellate CMI'],
		url: site.url
	});
	// Each section's exhibit, by id.
	const STATIONS: Record<string, StationKind> = {
		'main-event-1': 'bigfour',
		'main-event-2': 'gaming',
		'whats-on': 'whatson',
		cmi: 'campus'
	};
	const stations = home.sections.flatMap((s) => STATIONS[s.id] ?? []);

	// The intro stands beside the clock (world/home-notes.ts).
	let opening: HTMLElement;
	const arrange = (world: PageWorldHandle) => placeHomeNotes(world, opening);
</script>

<svelte:head>
	<title>{site.name}</title>
	<link rel="canonical" href={site.url} />
	<meta property="og:type" content="website" />
	<meta property="og:site_name" content={site.shortName} />
	<meta property="og:title" content={site.name} />
	<meta property="og:description" content={site.description} />
	<meta property="og:url" content={site.url} />
	<!-- eslint-disable-next-line svelte/no-at-html-tags -- our own constants -->
	{@html `<script type="application/ld+json">${siteData}</${'script'}>`}
</svelte:head>

<header class="opening home" bind:this={opening}>
	<h1 class="sr page-name">{site.name}</h1>
	<!-- Stands next to the clock in the scene. -->
	<div class="note clock-note" data-keep>
		<span class="label">{home.clock.label}</span>
		<p class="lede">{home.clock.lede}</p>
	</div>
</header>

{#each home.sections as section (section.id)}
	<Section {section} station={!!STATIONS[section.id]}>
		{#if section.id === 'main-event-1'}
			<MainEvents list={mainEventsFirst} />
		{/if}
		{#if section.id === 'main-event-2'}
			<MainEvents list={mainEventsSecond} />
		{/if}
	</Section>
{/each}

<World title="LLATE" number="TESSE" hero {stations} countdownTo={opens} {arrange} />
