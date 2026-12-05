<script lang="ts">
	import Opening from '#lib/components/Opening.svelte';
	import Section from '#lib/components/Section.svelte';
	import World from '#lib/components/World.svelte';
	import { pages } from '#lib/content/pages.ts';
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
</script>

<svelte:head>
	<title>About · {site.name}</title>
</svelte:head>

<Opening name="About" number={about.number} lede={about.lede} />

{#each about.sections as section (section.id)}
	<Section {section} station={!!STATIONS[section.id]}>
		{#if section.id === 'team'}
			{#each about.team as group (group.title)}
				<h3 class="label team-group">{group.title}</h3>
				<ul class="team">
					{#each group.people as person (person.name)}
						<li>
							{#if person.site}
								<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- outside the site -->
								<a class="h3 ul" href={person.site} rel="noopener">{person.name}</a>
							{:else}
								<span class="h3">{person.name}</span>
							{/if}
							{#if person.role}<span class="label muted">{person.role} head</span>{/if}
							{#if person.site}
								<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- outside the site -->
								<a class="email ul" href={person.site} rel="noopener"
									>{new URL(person.site).host} ↗</a
								>
							{/if}
							{#if person.email}
								<!-- In a narrow column it breaks after the @ rather than anywhere. -->
								<a class="email ul muted" href="mailto:{person.email}"
									>{person.email.split('@')[0]}@<wbr />{person.email.split('@')[1]}</a
								>
							{/if}
						</li>
					{/each}
				</ul>
			{/each}
		{/if}
	</Section>
{/each}

<World title="ABOUT" {stations} />
