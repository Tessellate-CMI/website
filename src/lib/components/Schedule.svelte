<script lang="ts">
	// The fest's timetable (schedule.ts): a column for each day, its events in
	// order, each with its time, by the event's own name, and leading to the
	// event in the lists below. A day with nothing timed yet says so.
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
						<li>
							<span class="label">{timeRange(slot.from, slot.to)}</span>
							<a class="name ul" href="#{slot.event}">{slotName(slot)}</a>
							{#if slot.part}<span class="label muted">{slot.part}</span>{/if}
						</li>
					{/each}
				</ul>
			{:else}
				<p class="label muted">To be announced</p>
			{/if}
		</li>
	{/each}
</ol>
