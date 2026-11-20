<script lang="ts">
	import Gear from '#lib/components/Gear.svelte';
	import PageHeader from '#lib/components/PageHeader.svelte';
	import PipeRun from '#lib/components/PipeRun.svelte';
	import Raised from '#lib/components/Raised.svelte';
	import Section from '#lib/components/Section.svelte';
	import { site } from '#lib/content/site.ts';
	import { reveal } from '#lib/motion/reveal.ts';

	// Text and figures from the 2027 pitch deck.
	const stats = [
		['13+', 'years running'],
		['4', 'days of events'],
		['600+', 'people at past editions'],
		['1', 'DJ night to end it']
	];

	const strands = [
		['Talks and seminars', 'On cutting-edge research in STEM and beyond.'],
		['Contests and competitions', 'The signature CMI Integration Bee, Fermi contests and more.'],
		[
			'Sports and games',
			'Football, volleyball and badminton tournaments, alongside board games and esports.'
		],
		['Arts', 'Indian and international dance, music, cloth printing and a short film marathon.'],
		['Music', 'Concerts, and a CMI special DJ night to wrap it up.']
	];
</script>

<svelte:head>
	<title>About · {site.name}</title>
</svelte:head>

<PageHeader
	number="02 / ABOUT"
	title="About"
	intro="Tessellate is the annual fest of the Chennai Mathematical Institute: four days of events put together by a community of curious, nerdy and analytical minds."
/>

<Section>
	<dl class="grid grid-cols-2 gap-4 lg:grid-cols-4">
		{#each stats as [value, label], i (label)}
			<div
				class="slab flex flex-col-reverse justify-end p-5 {i % 2 ? 'slab-blush' : 'slab-aqua'}"
				{@attach reveal({ delay: i * 70 })}
			>
				<dt class="mt-2 text-sm tracking-widest uppercase">{label}</dt>
				<dd class="text-5xl sm:text-6xl"><Raised text={value} solid /></dd>
			</div>
		{/each}
	</dl>

	<PipeRun />

	<div class="grid gap-8 lg:grid-cols-[19rem_1fr]">
		<div>
			<p class="kicker" aria-hidden="true">A</p>
			<h2 class="mt-2 text-4xl" aria-label="Who are we?">
				<Raised text="Who are we?" />
			</h2>
		</div>
		<div class="slab space-y-4 p-6 text-lg" {@attach reveal()}>
			<p>
				Chennai Mathematical Institute (CMI) is one of India’s premier research institutes for the
				mathematical and natural sciences. Every year it admits some of the country’s most gifted
				students into its programmes in mathematics, physics, computer science and data science.
			</p>
			<p>
				Our graduates go on to shape research, academia and industry, particularly in tech,
				quantitative finance and data-driven fields, at institutions and firms around the world.
			</p>
		</div>
	</div>

	<PipeRun flip />

	<div class="grid gap-8 lg:grid-cols-[19rem_1fr]">
		<div>
			<p class="kicker" aria-hidden="true">B</p>
			<h2 class="mt-2 text-4xl" aria-label="What is Tessellate?">
				<Raised text="What is Tessellate?" />
			</h2>
		</div>
		<div>
			<div class="slab space-y-4 p-6 text-lg" {@attach reveal()}>
				<p>
					Tessellate is CMI’s annual fest, which has been running for more than 13 years (previously
					under the name Fiesta). Our community comes together for a four-day marathon of events,
					and previous editions have drawn a footfall of more than 600 people.
				</p>
			</div>
			<ul class="mt-6 grid gap-4 sm:grid-cols-2">
				{#each strands as [name, text], i (name)}
					<li class="slab slab-low p-4" {@attach reveal({ delay: i * 60 })}>
						<span class="kicker" aria-hidden="true">
							{String(i + 1).padStart(2, '0')}
						</span>
						<h3 class="mt-2 font-display text-lg font-black uppercase">{name}</h3>
						<p class="mt-1">{text}</p>
					</li>
				{/each}
			</ul>
		</div>
	</div>

	<PipeRun />

	<div class="grid gap-8 lg:grid-cols-[19rem_1fr]">
		<div>
			<p class="kicker" aria-hidden="true">C</p>
			<h2 class="mt-2 text-4xl" aria-label="What is STEMS?">
				<Raised text="What is STEMS?" />
			</h2>
			<div class="mt-8 hidden md:block" aria-hidden="true">
				<Gear teeth={30} size={110} seconds={30} />
			</div>
		</div>
		<div class="slab slab-blush space-y-4 p-6 text-lg" {@attach reveal()}>
			<p>
				STEMS is a special India-wide contest held under Tessellate, where CMI students pose
				challenging problems in mathematics, computer science, physics and statistics, in an
				open-book setting, to high school and undergraduate students studying in India.
			</p>
			<p>
				The top five or so performers in each category are invited to a three to four day camp at
				CMI, packed with talks by some of the best researchers from around the world in mathematics,
				computer science and the natural sciences.
			</p>
			<p>
				The attending students are some of India’s brightest: several alumni have represented India
				at the IMO, IOI, IPhO or IOAA, or attended the respective olympiad camps, and now continue
				their studies at leading places around the world, including CMI itself.
			</p>
		</div>
	</div>
</Section>
