<script lang="ts">
	// The small Register button beside an event in a list. Nothing until the
	// event has a registration form (registerUrl in eventPages.ts).
	import { registerUrlOf } from '#lib/content/eventPages.ts';

	let { slug, title }: { slug: string; title: string } = $props();

	const url = $derived(registerUrlOf(slug));
</script>

{#if url}
	<!-- eslint-disable svelte/no-navigation-without-resolve -- outside the site -->
	<a
		class="btn pink small"
		href={url}
		target="_blank"
		rel="noopener"
		aria-label="Register for {title}">Register</a
	>
{/if}
