<script lang="ts">
	// A section of a page: its heading (built in 3D lettering standing on the
	// floor; the <h2> stays for screen readers and search), its paragraphs,
	// whatever the page adds (a list), its links, and, when it has an exhibit,
	// the spot the exhibit stands in.
	import type { Snippet } from 'svelte';
	import type { Section } from '#lib/content/pages.ts';
	import SiteLink from './SiteLink.svelte';

	let {
		section,
		station = false,
		wide = false,
		right = false,
		children
	}: {
		section: Section;
		station?: boolean;
		wide?: boolean;
		/** With no exhibit, stand the text in the right-hand column instead. */
		right?: boolean;
		children?: Snippet;
	} = $props();
</script>

<!-- A wide section has no exhibit: its text (a timetable) takes the whole width. -->
<section class="s" class:wide class:right id={section.id}>
	<div class="text" data-keep>
		<!-- A section that carries on the one before (no title) has no heading. -->
		{#if section.title}
			<h2 class="h2" data-head={section.head}>{section.title}</h2>
			<div class="head-spot" aria-hidden="true"></div>
		{/if}
		{#if section.body?.length}
			<div class="copy">
				{#each section.body as paragraph, n (n)}
					<p>{paragraph}</p>
				{/each}
			</div>
		{/if}
		{@render children?.()}
		{#if section.links?.length}
			<ul class="links">
				{#each section.links as link (link.href)}
					<li><SiteLink {link} class="ul" /></li>
				{/each}
			</ul>
		{/if}
		{#if section.link}
			<SiteLink link={section.link} />
		{/if}
	</div>
	{#if station}
		<div class="spot" data-station></div>
	{/if}
</section>
