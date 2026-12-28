<script lang="ts">
	// A list of main events (mainEvents.ts), one to a row: each by its name
	// and, once registration is open, a Register button. Both lead to its page.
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
			<span class="h3 event-name">
				{#if event.about?.page}
					<EventPageLink class="to-page" page={event.about.page} outside={event.about.outside}
						>{event.title}</EventPageLink
					>
				{:else}
					{event.title}
				{/if}
			</span>
			{#if event.about}<RegisterButton event={event.about} />{/if}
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

	/* The name on the left, Register on the right. */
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

	.main-events .h3 {
		font-size: 1.15rem;
		/* Room for the underline between two lines of a name. */
		line-height: 1.2;
	}
</style>
