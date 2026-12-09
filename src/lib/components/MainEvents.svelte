<script lang="ts">
	// A list of main events (mainEvents.ts), one to a row: each by its name,
	// with a few words about it. Each row carries its slug as its id, which is
	// where the schedule's links lead.
	import type { MainEvent } from '#lib/content/mainEvents.ts';

	let { list }: { list: MainEvent[] } = $props();
</script>

<ul class="main-events">
	{#each list as event (event.slug)}
		<li id={event.slug}>
			<span class="h3">{event.title}</span>
			{#if event.description.trim()}
				<span class="dash muted" aria-hidden="true">—</span>
				<span class="label muted">{event.description}</span>
			{/if}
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

	.main-events li {
		display: flex;
		align-items: baseline;
		column-gap: 0.75rem;
		padding-block: 0.75rem;
		border-top: var(--line) solid var(--ink);
		border-bottom: 0;
	}

	.main-events .h3 {
		font-size: 1.15rem;
	}

	.main-events li > .label {
		flex: 1;
		min-width: 0;
		white-space: normal;
	}

	.main-events li:last-child {
		border-bottom: var(--line) solid var(--ink);
	}

	/* A narrow screen has no room for both, so the description goes below. */
	@media (max-width: 40rem) {
		.main-events li {
			flex-direction: column;
		}

		.main-events .dash {
			display: none;
		}
	}
</style>
