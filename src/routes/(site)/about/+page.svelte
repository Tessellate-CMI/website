<script lang="ts">
	import Opening from '#lib/components/Opening.svelte';
	import Section from '#lib/components/Section.svelte';
	import World from '#lib/components/World.svelte';
	import { pages, type Section as SectionData } from '#lib/content/pages.ts';
	import { site } from '#lib/content/site.ts';
	import type { StationKind } from '#lib/scene/page-world.ts';

	const about = pages.about;
	// Each section's exhibit, by id.
	const STATIONS: Record<string, StationKind> = {
		'made-by-us': 'gears',
		cmi: 'campus',
		stems: 'stems',
		team: 'team'
	};
	const stations = about.sections.flatMap((s) => STATIONS[s.id] ?? []);
	// Contributions by: a section after the team.
	const credits = about.credits;
	const creditsSection = {
		id: 'credits',
		head: credits.head,
		title: credits.title
	} satisfies SectionData;
</script>

<svelte:head>
	<title>About · {site.name}</title>
</svelte:head>

<Opening name="About" number={about.number} lede={about.lede} />

{#each about.sections as section (section.id)}
	<Section {section} station={!!STATIONS[section.id]}>
		{#if section.id === 'team' && about.team.length}
			<ul class="team">
				{#each about.team as member (member.name)}
					<li>
						<span class="h3">{member.name}</span><span class="label muted">{member.role}</span>
					</li>
				{/each}
			</ul>
		{/if}
	</Section>
{/each}

<Section section={creditsSection}>
	{#if credits.people.length}
		<ul class="team">
			{#each credits.people as person (person.name)}
				<li>
					<span class="h3">{person.name}</span>
					{#if person.role}<span class="label muted">{person.role}</span>{/if}
				</li>
			{/each}
		</ul>
	{:else}
		<p class="copy">Names to come.</p>
	{/if}
</Section>

<World title="ABOUT" {stations} />
