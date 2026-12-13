<script lang="ts">
	// The tees from past years, drawn in the world's style: each a modelled
	// shirt in its own colour with its print on the front, on a hanger on a
	// rail, hanging in the middle of it.
	import Opening from '#lib/components/Opening.svelte';
	import World from '#lib/components/World.svelte';
	import { pages } from '#lib/content/pages.ts';
	import { site } from '#lib/content/site.ts';
	import type { Tee } from '#lib/scene/page-world.ts';

	const page = pages.merch;
	// Each tee's print, the shirt's colour, and where the print sits on the
	// torso, as tools/merch/prints.py measured them off the photos. The prints
	// of 01, 03, 06 and 08 have since been replaced by the designers' own
	// artwork, cropped and shrunk to 640 px, and set in the middle of the
	// chest (the photos had them a little off to one side). Their names are
	// in pages.ts, in this order.
	const TEES: [string, string, Tee['box']][] = [
		['01-tessellate-2025', '#f3f3ef', [-0.33, 0.33, 0.52, 0.84]],
		['02-tessellate-2024', '#0d0c0f', [-0.42, 0.454, 0.484, 0.837]],
		['03-you-complete-me', '#f4cdd2', [-0.352, 0.352, 0.528, 0.82]],
		['04-grass-is-greener', '#0d131e', [-0.41, 0.414, 0.527, 0.84]],
		['05-well-ordered', '#f5f0e3', [-0.319, 0.376, 0.425, 0.838]],
		['06-halting-problem', '#133074', [-0.451, 0.451, 0.439, 0.815]],
		['07-planar-on-a-t-shirt', '#2e0208', [-0.522, 0.556, 0.327, 0.762]],
		['08-old-mcdonald-had-a-form', '#0f4099', [-0.422, 0.422, 0.482, 0.843]]
	];
	// Root-anchored, so moving this page (as into the (site) group) can't make
	// the glob silently match nothing.
	const prints = import.meta.glob<string>('/src/lib/assets/merch/prints/*.webp', {
		eager: true,
		query: '?url',
		import: 'default'
	});
	const printUrl = (file: string) =>
		Object.entries(prints).find(([path]) => path.endsWith(`/${file}.webp`))?.[1] ?? '';
	const stations = TEES.slice(0, page.tees.length).map(([file, colour, box]) => ({
		tee: { print: printUrl(file), colour, box }
	}));
	const pad = (n: number) => String(n).padStart(2, '0');
	// A name's words, with hyphenated ones ("T-shirt") marked to stay whole:
	// the lettering has no non-breaking hyphen, and "T-" alone at a line's end
	// reads badly.
	const words = (title: string) => title.split(/(\S+-\S+)/).filter(Boolean);
</script>

<svelte:head>
	<title>Merch · {site.name}</title>
</svelte:head>

<Opening name="Merch" number={page.number} lede={page.lede} />

{#each page.tees as tee, n (tee.title)}
	<section class="s" class:first={n === 0}>
		<div class="text" data-keep>
			<span class="label">Tee {pad(n + 1)}</span>
			<h2 class="h2">
				{#each words(tee.title) as part, k (k)}{#if part.includes('-')}<span class="whole"
							>{part}</span
						>{:else}{part}{/if}{/each}
			</h2>
			<p class="label muted">{tee.caption}</p>
		</div>
		<div class="spot" data-station></div>
	</section>
{/each}

<World title="MERCH" {stations} />

<style>
	/* Two columns: the first tee's rack rises up the screen from its spot, and
	   on wide screens (where the tee is drawn biggest) it reached up into the
	   opening's text above it. */
	@media (min-width: 801px) {
		.first {
			padding-top: calc(clamp(3rem, 9vh, 6rem) + max(0px, 9vw - 70px));
		}
	}
</style>
