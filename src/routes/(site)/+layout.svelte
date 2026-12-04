<script lang="ts">
	// The fest site's pages: each is a piece of the world (see SiteFrame).
	import SiteFrame from '#lib/components/SiteFrame.svelte';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();
</script>

<SiteFrame>
	{@render children()}
</SiteFrame>
