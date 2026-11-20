<script lang="ts">
	import { fade } from 'svelte/transition';
	import PageHeader from '#lib/components/PageHeader.svelte';
	import Raised from '#lib/components/Raised.svelte';
	import Section from '#lib/components/Section.svelte';
	import InstagramEmbed from '#lib/components/InstagramEmbed.svelte';
	import { gallery } from '#lib/content/gallery.ts';
	import { site } from '#lib/content/site.ts';
	import { reveal } from '#lib/motion/reveal.ts';

	let openIndex = $state<number | null>(null);
	const current = $derived(openIndex === null ? null : gallery[openIndex]);

	function step(by: number) {
		if (openIndex === null) return;
		openIndex = (openIndex + by + gallery.length) % gallery.length;
	}

	function onkeydown(e: KeyboardEvent) {
		if (openIndex === null) return;
		if (e.key === 'Escape') openIndex = null;
		if (e.key === 'ArrowRight') step(1);
		if (e.key === 'ArrowLeft') step(-1);
	}
</script>

<svelte:head>
	<title>Gallery · {site.name}</title>
</svelte:head>

<svelte:window {onkeydown} />

<PageHeader
	number="04 / GALLERY"
	title="Gallery"
	intro="Moments from previous editions, and this year, mathematical art from the On(off)line Mathematical Art Jam."
/>

<Section>
	{#if gallery.length}
		<div class="columns-1 gap-4 sm:columns-2 lg:columns-3">
			{#each gallery as image, i (image.src)}
				<button
					class="slab slab-low mb-5 block w-[calc(100%-6px)] overflow-hidden"
					aria-label="Open {image.alt}"
					onclick={() => (openIndex = i)}
					{@attach reveal({ delay: (i % 3) * 60 })}
				>
					<enhanced:img
						src={image.src}
						alt={image.alt}
						sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
						loading="lazy"
						class="w-full"
					/>
				</button>
			{/each}
		</div>
	{:else}
		<!-- No photos yet: empty frames, hatched like the lettering. -->
		<div class="columns-2 gap-5 lg:columns-3" aria-hidden="true">
			{#each [4 / 3, 1, 3 / 4, 1, 4 / 3, 1] as ratio, i (i)}
				<div
					class="slab slab-low hatch mb-5 grid w-[calc(100%-6px)] break-inside-avoid place-items-center"
					style:aspect-ratio={ratio}
					{@attach reveal({ delay: (i % 3) * 60 })}
				>
					<span class="kicker bg-paper px-2">{String(i + 1).padStart(2, '0')}</span>
				</div>
			{/each}
		</div>
		<p class="slab slab-aqua mt-10 max-w-2xl p-5 text-lg">
			Photos from previous editions are on their way.
		</p>
	{/if}
</Section>

{#if site.instagram.embedPermalink}
	<Section class="mt-24">
		<h2 class="mb-8 text-3xl sm:text-5xl" aria-label="On Instagram" {@attach reveal()}>
			<Raised text="On Instagram" />
		</h2>
		<InstagramEmbed permalink={site.instagram.embedPermalink} />
	</Section>
{/if}

{#if current}
	<div
		class="fixed inset-0 z-50 grid place-items-center bg-ink/95 p-4"
		role="dialog"
		aria-modal="true"
		aria-label={current.alt}
		transition:fade={{ duration: 150 }}
	>
		<button
			class="absolute inset-0 cursor-zoom-out"
			aria-label="Close"
			onclick={() => (openIndex = null)}
		></button>
		<enhanced:img
			src={current.src}
			alt={current.alt}
			sizes="100vw"
			class="relative max-h-[90svh] w-auto border-2 border-paper object-contain"
		/>
		<div class="absolute inset-x-0 bottom-4 flex justify-center gap-3">
			<button class="button" onclick={() => step(-1)}> Previous </button>
			<button class="button" onclick={() => step(1)}> Next </button>
		</div>
	</div>
{/if}
