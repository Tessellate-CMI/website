<script lang="ts">
	// Home: the hero's room (TESSE | LLATE, the logo on its stand, the 2027),
	// the gear clock with a block for every day left, then the big four, what's
	// on, and CMI.
	import { onMount } from 'svelte';
	import Section from '#lib/components/Section.svelte';
	import World from '#lib/components/World.svelte';
	import { events } from '#lib/content/events.ts';
	import { pages } from '#lib/content/pages.ts';
	import { site } from '#lib/content/site.ts';
	import type { PageWorldHandle, StationKind } from '#lib/scene/page-world.ts';
	import { placeHomeNotes } from '#lib/world/home-notes.ts';

	const home = pages.home;
	const opens = Date.parse(site.countdownTo);
	// Each section's exhibit, by id.
	const STATIONS: Record<string, StationKind> = {
		'big-four': 'bigfour',
		'whats-on': 'whatson',
		cmi: 'campus'
	};
	const stations = home.sections.flatMap((s) => STATIONS[s.id] ?? []);

	// The days left, counted in the visitor's browser (the page is built ahead of time).
	let now = $state(Date.now());
	onMount(() => (now = Date.now()));
	const days = $derived(String(Math.max(0, Math.ceil((opens - now) / 864e5))));

	const bigFour = events
		.filter((e) => e.category === 'Signature')
		.map((e) => ({
			slug: e.slug,
			name: e.title.replace('CMI ', ''),
			line: `${e.description.split('. ')[0].replace(/\.$/, '')}.`
		}));

	// The intro stands beside the clock and the days note beside the day
	// blocks (world/home-notes.ts).
	let opening: HTMLElement;
	const arrange = (world: PageWorldHandle) => placeHomeNotes(world, opening);
</script>

<svelte:head>
	<title>{site.name}</title>
</svelte:head>

<header class="opening home" bind:this={opening}>
	<h1 class="sr page-name">{site.name}</h1>
	<!-- These two stand next to the clock and the day blocks in the scene. -->
	<div class="note clock-note" data-keep>
		<span class="label">{home.clock.label}</span>
		<p class="lede">{home.clock.lede}</p>
		<p class="copy">{home.clock.text}</p>
	</div>
	<div class="note blocks-note" data-keep>
		<h2 class="h2" data-head={home.days.head.replace('{days}', days)}>
			{home.days.title.replace('{days}', days)}
		</h2>
		<div class="head-spot" aria-hidden="true"></div>
	</div>
</header>

{#each home.sections as section (section.id)}
	<Section {section} station={!!STATIONS[section.id]}>
		{#if section.id === 'big-four'}
			<ul class="four">
				{#each bigFour as e (e.slug)}
					<li><span class="h3">{e.name}</span>{e.line}</li>
				{/each}
			</ul>
		{/if}
	</Section>
{/each}

<World title="LLATE" number="TESSE" hero {stations} countdownTo={opens} {arrange} />
