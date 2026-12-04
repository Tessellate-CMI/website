<script lang="ts">
	// SvelteKit loads this page with every page, STEMS's too, so the fest
	// site's error page (and its frame and stylesheet) is only fetched when an
	// error is actually shown.
	const errorPage = import('#lib/components/SiteError.svelte');
</script>

{#await errorPage then { default: SiteError }}
	<SiteError />
{/await}
