<script lang="ts">
	// An event's own page (eventPages.ts): its name in 3D across the walls,
	// and under it one white board with what it is, when it is, and how to register.
	import World from '#lib/components/World.svelte';
	import type { EventPage } from '#lib/content/eventPages.ts';
	import { slotLabel, slotsOf } from '#lib/content/schedule.ts';
	import type { PageWorldHandle } from '#lib/scene/page-world.ts';
	import { site } from '#lib/content/site.ts';

	let { event }: { event: EventPage } = $props();

	/** The clear floor between the 3D name and the board under it, in pixels. */
	const GAP = 90;
	let opening: HTMLElement;

	/** Start the board below the 3D name. Run before each layout pass. */
	function placeBoard(world: PageWorldHandle) {
		opening.style.paddingTop = `${Math.round(world.nameBox().y1 + GAP)}px`;
	}

	const dates = $derived([...(event.earlierDates ?? []), ...slotsOf(event.slug).map(slotLabel)]);
</script>

<svelte:head>
	<title>{event.title} · {site.name}</title>
</svelte:head>

<header class="opening event-page" bind:this={opening}>
	<div class="lead" data-keep>
		<h1 class="h3">{event.title}</h1>
		<ul class="dates">
			{#each dates as date (date)}
				<li class="label">{date}</li>
			{/each}
		</ul>
		<div class="copy">
			{#each event.body as paragraph, n (n)}
				<p>{paragraph}</p>
			{/each}
		</div>
		{#if event.facts}
			<dl class="facts">
				{#each event.facts as fact (fact.label)}
					<div>
						<dt class="label muted">{fact.label}</dt>
						<dd>{fact.value}</dd>
					</div>
				{/each}
			</dl>
		{/if}
		{#if event.registerUrl}
			<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- outside the site -->
			<a class="btn pink" href={event.registerUrl} target="_blank" rel="noopener">Register</a>
		{:else}
			<p class="soon label">Registrations will open soon.</p>
		{/if}
	</div>
</header>

<World
	title={event.rightWall}
	number={event.leftWall}
	phoneTitle={event.phoneWall}
	stations={[]}
	arrange={placeBoard}
/>

<style>
	/* The board stands in the middle, under the 3D name (placeBoard), and the
	   opening grows with it. */
	.opening.event-page {
		height: auto;
		min-height: 100svh;
		padding-top: 6rem;
		padding-bottom: 6rem;
	}

	.opening.event-page .lead {
		position: static;
		max-width: 44rem;
		margin-inline: auto;
	}

	.lead .copy {
		max-width: none;
	}

	@media (max-width: 599px) {
		/* Each date on one line. */
		.dates .label {
			letter-spacing: 0.08em;
		}
	}

	.dates {
		display: flex;
		flex-direction: column;
		gap: 0.2rem;
		margin: 0.8rem 0 0;
		padding: 0;
		list-style: none;
	}

	/* A row each: the label on the left, what it says on the right. */
	.facts {
		margin: 0 0 1.4rem;
		border-bottom: var(--line) solid var(--ink);
	}

	.facts div {
		display: grid;
		grid-template-columns: 12rem 1fr;
		gap: 0.2rem 1rem;
		align-items: baseline;
		padding-block: 0.6rem;
		border-top: var(--line) solid var(--ink);
	}

	.facts dd {
		margin: 0;
	}

	@media (max-width: 599px) {
		/* The label above instead. */
		.facts div {
			grid-template-columns: 1fr;
		}
	}

	.soon {
		margin: 0;
	}
</style>
