<script lang="ts">
	// Photos from past editions, the 2023 reels from Instagram, and where to
	// watch and follow. The photos and reels take the page's whole width; the
	// last section has the team's exhibit beside it.
	import InstagramEmbed from '#lib/components/InstagramEmbed.svelte';
	import Opening from '#lib/components/Opening.svelte';
	import Photos from '#lib/components/Photos.svelte';
	import Section from '#lib/components/Section.svelte';
	import World from '#lib/components/World.svelte';
	import { pages } from '#lib/content/pages.ts';
	import { site } from '#lib/content/site.ts';
	import type { StationKind } from '#lib/scene/page-world.ts';

	const page = pages.gallery;
	const photos = { id: 'photos', head: page.photos.head, title: page.photos.title };
	const reels = {
		id: 'reels',
		head: page.reels.head,
		title: page.reels.title,
		body: [page.reels.intro],
		link: page.reels.link
	};
	const STATIONS: Record<string, StationKind> = { watch: 'stream' };
	const stations = page.sections.flatMap((s) => STATIONS[s.id] ?? []);
</script>

<svelte:head>
	<title>Gallery · {site.name}</title>
</svelte:head>

<Opening name="Gallery" number={page.number} lede={page.lede} />

<Section section={photos} wide>
	<Photos />
</Section>

{#if page.reels.posts.length}
	<Section section={reels} wide>
		<InstagramEmbed posts={page.reels.posts} />
	</Section>
{/if}

{#each page.sections as section (section.id)}
	<Section {section} station={!!STATIONS[section.id]} />
{/each}

<World title="GALLERY" {stations} />
