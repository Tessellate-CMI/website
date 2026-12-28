<script lang="ts">
	// The events of one category (events.ts), as a list: each event's name,
	// when it is on (from the timetable, schedule.ts, once it has times), and
	// what it is, with links to its own page and its registration. The
	// timetable's entries with no page of their own lead here, by slug.
	import EventPageLink from '#lib/components/EventPageLink.svelte';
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
				<div>
					<span class="h3 title"
						>{event.title}
						{#if event.isNew}<span class="tag">New</span>{/if}</span
					>
					{#if event.when.length}
						<span class="when">
							{#each event.when as w, n (n)}<span class="label">{w}</span>{/each}
						</span>
					{/if}
				</div>
				<RegisterButton slug={event.slug} title={event.title} />
			</div>
			{#if event.description}<span>{event.description}</span>{/if}
			{#if event.items?.length}<span class="label muted">{event.items.join(' · ')}</span>{/if}
			{#if event.page}
				<EventPageLink
					class="label ul more"
					page={event.page}
					outside={event.outside}
					label="Learn more about {event.title}">Learn more →</EventPageLink
				>
			{/if}
		</li>
	{/each}
</ul>
