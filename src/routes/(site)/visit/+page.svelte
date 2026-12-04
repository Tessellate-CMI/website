<script lang="ts">
	import Opening from '#lib/components/Opening.svelte';
	import Section from '#lib/components/Section.svelte';
	import World from '#lib/components/World.svelte';
	import { footer, pages } from '#lib/content/pages.ts';
	import { site } from '#lib/content/site.ts';
	import type { StationKind } from '#lib/scene/page-world.ts';

	const page = pages.visit;
	const STATIONS: Record<string, StationKind> = { 'getting-here': 'campus' };
	const stations = page.sections.flatMap((s) => STATIONS[s.id] ?? []);
</script>

<svelte:head>
	<title>Visit · {site.name}</title>
</svelte:head>

<Opening name="Visit" number={page.number} lede={page.lede} />

{#each page.sections as section (section.id)}
	<Section {section} station={!!STATIONS[section.id]}>
		{#if section.id === 'follow' && footer.email}
			<div class="copy">
				<p>Write to us at <a class="ul" href="mailto:{footer.email}">{footer.email}</a>.</p>
			</div>
		{/if}
	</Section>
{/each}

<World title="VISIT" {stations} />
