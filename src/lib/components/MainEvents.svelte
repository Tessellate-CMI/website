<script lang="ts">
	// A list of main events (mainEvents.ts), one to a row: each by its name,
	// with a few words about it. Each row carries its slug as its id, which is
	// where the schedule's links lead.
	import type { mainEvents } from '#lib/content/mainEvents.ts';

	let { list }: { list: typeof mainEvents } = $props();
</script>

<ul class="main-events">
	{#each list as event (event.slug)}
		<li id={event.slug}>
			<span class="h3">{event.title}</span>
			<span class="muted">—</span>
			{#if event.description.trim()}
				<span class="label muted">{event.description}</span>
			{/if}
		</li>
	{/each}
</ul>

<style>
	.main-events {
		list-style: none;
		padding: 0;
	}

	.main-events li {
		display: flex;
		align-items: baseline;
		column-gap: 0.75rem;
		padding-block: 0.75rem;
		border-top: 1px solid currentColor;
		border-bottom: 0;
	}

	.main-events li > .label {
		flex: 1;
		min-width: 0;
		white-space: normal;
	}

	.main-events li:last-child {
		border-bottom: 1px solid currentColor;
	}

	/* A narrow screen has no room for both, so the description goes below. */
	@media (max-width: 40rem) {
		.main-events li {
			flex-direction: column;
		}
	}
</style>
