<script lang="ts">
	// A link from the page content: a pink button, a link to another page of
	// the site, an email address (mailto:), or one outside it (which opens in
	// a new tab).
	import { resolve } from '$app/paths';
	import type { Path } from '$app/types';
	import type { Link } from '#lib/content/pages.ts';

	let { link, class: className = 'label ul' }: { link: Link; class?: string } = $props();

	const external = $derived(/^https?:/.test(link.href));
	const mail = $derived(link.href.startsWith('mailto:'));
	const cls = $derived(link.button ? 'btn pink' : className);
</script>

{#if mail}
	<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- an email address, not a page -->
	<a class={cls} href={link.href}>{link.label}</a>
{:else if external}
	<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- outside the site -->
	<a class={cls} href={link.href} target="_blank" rel="noopener">{link.label}</a>
{:else}
	<!-- Page addresses in the content are the site's own ('/visit'), before any base path; resolve() takes them without the leading slash ('visit'). -->
	<a
		class={cls}
		href={resolve(link.href.slice(1) as Path)}
		data-sveltekit-reload={link.outside ? '' : 'off'}>{link.label}</a
	>
{/if}
