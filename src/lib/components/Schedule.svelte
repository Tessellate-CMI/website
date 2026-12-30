<script lang="ts">
	// The fest's timetable (schedule.ts): a column for each day, its events in
	// order, each with its time, by the event's own name, and leading to the
	// event's own page, or to the event in the lists below if it has none. Under
	// it is its Register button. A day with nothing in the timetable has internal events only.
	import EventPageLink from '#lib/components/EventPageLink.svelte';
	import RegisterButton from '#lib/components/RegisterButton.svelte';
	import { eventBySlug } from '#lib/content/events.ts';
	import { dayLabel, days, slotName, timeRange } from '#lib/content/schedule.ts';

	const list = days();
</script>

<ol class="schedule">
	{#each list as day (day.date)}
		<li>
			<span class="h3 day">{dayLabel(day.date)}</span>
			{#if day.slots.length}
				<ul>
					{#each day.slots as slot, n (n)}
						{@const event = eventBySlug(slot.event)}
						<li>
							<span class="label">{timeRange(slot.from, slot.to)}</span>
							{#if event?.page}
								<EventPageLink class="name ul" page={event.page} outside={event.outside}
									>{slotName(slot)}</EventPageLink
								>
							{:else}
								<a class="name ul" href="#{slot.event}">{slotName(slot)}</a>
							{/if}
							{#if slot.part}<span class="label muted">{slot.part}</span>{/if}
							{#if event}<RegisterButton {event} />{/if}
						</li>
					{/each}
				</ul>
			{:else}
				<p class="label muted">Internal events</p>
			{/if}
		</li>
	{/each}
</ol>
