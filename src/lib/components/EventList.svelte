<script lang="ts">
	// The events of one category (events.ts), as a list: each event's name,
	// when it is on (from the timetable, schedule.ts, once it has times), and
	// what it is. The timetable's entries lead here by the event's slug.
	import { resolve } from '$app/paths';
	import type { Path } from '$app/types';
	import { events, type FestEvent } from '#lib/content/events.ts';
	import { dayLabel, slotsOf, timeRange } from '#lib/content/schedule.ts';

	let { category }: { category: FestEvent['category'] } = $props();

	const list = $derived(
		events
			.filter((e) => e.category === category)
			.map((e) => ({
				...e,
				when: slotsOf(e.slug).map(
					(s) =>
						`${s.part ?? s.title ?? ''}${s.part || s.title ? ': ' : ''}${dayLabel(s.date)}, ${timeRange(s.from, s.to)}`
				)
			}))
	);
</script>

<ul class="event-list">
	{#each list as event (event.slug)}
		<li id={event.slug}>
			<span class="h3"
				>{event.title}{#if event.isNew}
					<span class="tag">New</span>{/if}</span
			>
			{#if event.when.length}
				<span class="when">
					{#each event.when as w, n (n)}<span class="label">{w}</span>{/each}
				</span>
			{/if}
			<span
				>{event.description}{#if event.items?.length}<span class="label muted"
						>{event.items.join(' · ')}</span
					>{/if}</span
			>
			{#if event.link}
				<!-- Loaded afresh, as its page is outside the world. -->
				<span
					><a
						class="label ul"
						href={resolve(event.link.href.slice(1) as Path)}
						data-sveltekit-reload>{event.link.label} →</a
					></span
				>
			{/if}
		</li>
	{/each}
</ul>
