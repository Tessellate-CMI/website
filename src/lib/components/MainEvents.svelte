<script lang="ts">
	// A list of main events (mainEvents.ts), one to a row: each by its name,
	// with a few words about it. Each row carries its slug as its id, which is
	// where the schedule's links lead. One with a page of its own links to it.
	import { resolve } from '$app/paths';
	import type { Path } from '$app/types';
	import type { MainEvent } from '#lib/content/mainEvents.ts';

	let { list }: { list: MainEvent[] } = $props();
</script>

<ul class="main-events">
	{#each list as event (event.slug)}
		<li id={event.slug}>
			<span class="h3">{event.title}</span>
			{#if event.description.trim()}
				<span class="dash muted" aria-hidden="true">—</span>
				<span class="about">
					<span class="label muted">{event.description}</span>
					{#if event.link}
						<!-- A page outside the world is loaded afresh. -->
						<a
							class="label ul"
							href={resolve(event.link.href.slice(1) as Path)}
							data-sveltekit-reload={event.link.outside ? '' : 'off'}>{event.link.label} →</a
						>
					{/if}
				</span>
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

	.main-events .about {
		display: flex;
		flex: 1;
		flex-direction: column;
		align-items: flex-start;
		min-width: 0;
	}

	.main-events .about .label {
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
