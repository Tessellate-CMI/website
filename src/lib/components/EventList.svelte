<script lang="ts">
	// The events of one category (events.ts), as a list: each event's name,
	// when it is on (from the timetable, schedule.ts, once it has times), and
	// what it is. Its name and its Register button lead to its own page. The
	// timetable's entries with no page of their own lead here, by slug.
	import EventPageLink from '#lib/components/EventPageLink.svelte';
	import LinkedText from '#lib/components/LinkedText.svelte';
	import RegisterButton from '#lib/components/RegisterButton.svelte';
	import { events, type FestEvent } from '#lib/content/events.ts';
	import { slotLabel, slotsOf } from '#lib/content/schedule.ts';

	let { category }: { category: FestEvent['category'] } = $props();

	const list = $derived(
		events
			.filter((e) => e.category === category)
			.map((e) => ({
				...e,
				when: slotsOf(e.slug).map(slotLabel)
			}))
	);
</script>

<ul class="event-list">
	{#each list as event (event.slug)}
		<li id={event.slug}>
			<div class="top">
				<span class="h3 title"
					><span class="event-name"
						>{#if event.page}
							<EventPageLink class="to-page" page={event.page} outside={event.outside}
								>{event.title}</EventPageLink
							>
						{:else}{event.title}{/if}</span
					>
					{#if event.isNew}<span class="tag">New</span>{/if}</span
				>
				<RegisterButton {event} />
			</div>
			{#if event.when.length}
				<span class="when">
					{#each event.when as w, n (n)}<span class="label">{w}</span>{/each}
				</span>
			{/if}
			{#if event.description}
				<span><LinkedText text={event.description} /></span>
			{/if}
			{#if event.items?.length}<span class="label muted">{event.items.join(' · ')}</span>{/if}
		</li>
	{/each}
</ul>
