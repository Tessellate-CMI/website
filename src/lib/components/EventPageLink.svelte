<script lang="ts">
	// A link to an event's own page (its `page` in events.ts). A page outside
	// the world is loaded afresh.
	import type { Snippet } from 'svelte';
	import { resolve } from '$app/paths';
	import type { Path } from '$app/types';
	import type { FestEvent } from '#lib/content/events.ts';

	let {
		page,
		outside = false,
		class: className,
		label,
		children
	}: {
		page: NonNullable<FestEvent['page']>;
		outside?: boolean;
		class: string;
		/** For screen readers, when the words alone don't say which event. */
		label?: string;
		children: Snippet;
	} = $props();
</script>

<a
	class={className}
	href={resolve(page.slice(1) as Path)}
	aria-label={label}
	data-sveltekit-reload={outside ? '' : 'off'}>{@render children()}</a
>
