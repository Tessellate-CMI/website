<script lang="ts">
	// The events of one category (events.ts), as a list: each event's name,
	// when it is on (from the timetable, schedule.ts, once it has times), and
	// what it is. Its name and its Register button lead to its own page. The
	// timetable's entries with no page of their own lead here, by slug.
	import EventPageLink from '#lib/components/EventPageLink.svelte';
	import RegisterButton from '#lib/components/RegisterButton.svelte';
	import { events, type FestEvent } from '#lib/content/events.ts';
	import { slotLabel, slotsOf } from '#lib/content/schedule.ts';

	let { category }: { category: FestEvent['category'] } = $props();

	// Splits a description at its links, written [words](address). Every third
	// piece from the first is plain text; the two after it are a link's words
	// and address.
	function pieces(description: string) {
		const parts = description.split(/\[(.+?)\]\((.+?)\)/);
		const out: { text: string; href?: string }[] = [];
		for (let i = 0; i < parts.length; i += 3) {
			out.push({ text: parts[i] });
			if (parts[i + 1]) out.push({ text: parts[i + 1], href: parts[i + 2] });
		}
		return out;
	}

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
				<span>
					{#each pieces(event.description) as piece, n (n)}{#if piece.href}<a
								href={piece.href}
								target="_blank"
								rel="external noopener">{piece.text}</a
							>{:else}{piece.text}{/if}{/each}
				</span>
			{/if}
			{#if event.items?.length}<span class="label muted">{event.items.join(' · ')}</span>{/if}
		</li>
	{/each}
</ul>
