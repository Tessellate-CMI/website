<script lang="ts">
	// A list of main events (mainEvents.ts), one to a row: each by its name,
	// with a link to its own page and, once it has one, its Register button.
	import EventPageLink from '#lib/components/EventPageLink.svelte';
	import RegisterButton from '#lib/components/RegisterButton.svelte';
	import { eventBySlug } from '#lib/content/events.ts';
	import type { MainEvent } from '#lib/content/mainEvents.ts';

	let { list }: { list: MainEvent[] } = $props();

	const rows = $derived(list.map((e) => ({ ...e, about: eventBySlug(e.slug) })));
</script>

<ul class="main-events">
	{#each rows as event (event.slug)}
		<li id={event.slug}>
			<div class="name">
				<span class="h3">{event.title}</span>
				{#if event.about?.page}
					<EventPageLink
						class="label ul"
						page={event.about.page}
						outside={event.about.outside}
						label="Learn more about {event.title}">Learn more →</EventPageLink
					>
				{/if}
			</div>
			<RegisterButton slug={event.slug} title={event.title} />
		</li>
	{/each}
</ul>

<style>
	.main-events {
		margin: 1.6rem 0 0;
		list-style: none;
		padding: 0;
		line-height: 1.45;
	}

	/* The name and its link on the left, Register on the right. */
	.main-events li {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 0.75rem;
		padding-block: 0.75rem;
		border-top: var(--line) solid var(--ink);
	}

	.main-events li:last-child {
		border-bottom: var(--line) solid var(--ink);
	}

	.main-events .name {
		display: flex;
		flex-direction: column;
		align-items: flex-start;
		gap: 0.35rem;
		min-width: 0;
	}

	.main-events .h3 {
		font-size: 1.15rem;
	}
</style>
