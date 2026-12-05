<script lang="ts">
	import Opening from '#lib/components/Opening.svelte';
	import Section from '#lib/components/Section.svelte';
	import SiteLink from '#lib/components/SiteLink.svelte';
	import World from '#lib/components/World.svelte';
	import { footer, pages } from '#lib/content/pages.ts';
	import { site } from '#lib/content/site.ts';
	import type { StationKind } from '#lib/scene/page-world.ts';

	const page = pages.visit;
	const STATIONS: Record<string, StationKind> = { 'getting-here': 'campus' };
	// Stalls and sponsorship shows once it has someone to write to (the dev
	// server shows where it goes before then).
	const sections = page.sections.filter(
		(s) => s.id !== 'stalls' || page.stalls.contact || import.meta.env.DEV
	);
	const stations = sections.flatMap((s) => STATIONS[s.id] ?? []);
</script>

<svelte:head>
	<title>Visit · {site.name}</title>
</svelte:head>

<Opening name="Visit" number={page.number} lede={page.lede} />

{#each sections as section (section.id)}
	<!-- Follow, with no exhibit, stands on the right, where the floor is empty. -->
	<Section {section} station={!!STATIONS[section.id]} right={section.id === 'follow'}>
		{#if section.id === 'stalls'}
			<div class="copy">
				<p>
					{page.stalls.text}
					{#if page.stalls.contact}
						<SiteLink link={page.stalls.contact} class="ul" />.
					{:else}
						<span class="muted">[contact to come: shown on the dev server only]</span>
					{/if}
				</p>
			</div>
		{:else if section.id === 'follow' && footer.email}
			<div class="copy">
				<p>Write to us at <a class="ul" href="mailto:{footer.email}">{footer.email}</a>.</p>
			</div>
		{/if}
	</Section>
{/each}

<World title="VISIT" {stations} />
