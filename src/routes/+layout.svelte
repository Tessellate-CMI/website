<script lang="ts">
	// Bare on purpose: the fest site's frame and stylesheet are in (site)'s
	// layout, and STEMS (/stems) has its own. Nothing here would reach both
	// without one spoiling the other.
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();
</script>

{@render children()}
