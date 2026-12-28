<script lang="ts">
	// The small Register button beside an event in a list. It leads to the
	// event's own page, which has the form. Until registration is open there is
	// nothing, or "Learn more" (`learnMore` in events.ts).
	import EventPageLink from '#lib/components/EventPageLink.svelte';
	import { registrationOpen } from '#lib/content/eventPages.ts';
	import type { FestEvent } from '#lib/content/events.ts';

	let { event }: { event: FestEvent } = $props();
</script>

{#if event.page && registrationOpen(event)}
	<EventPageLink
		class="btn pink small"
		page={event.page}
		outside={event.outside}
		label="Register for {event.title}">Register</EventPageLink
	>
{:else if event.page && event.learnMore}
	<EventPageLink
		class="btn small"
		page={event.page}
		outside={event.outside}
		label="Learn more about {event.title}">Learn more</EventPageLink
	>
{/if}
