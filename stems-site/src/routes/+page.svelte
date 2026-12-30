<script lang="ts">
	// Home is the artwork itself, top to bottom, with the words set into its
	// panels. On wide windows everything is placed in units of the drawing
	// (--u: a 1400th of its width), so words and picture scale together. Below
	// 1000px the panels are drawn in CSS instead and stack up.
	import { asset, resolve } from '$app/paths';
	import { file } from '#lib/file.ts';
	import { campDates, examDates, home } from '#lib/content.ts';
	import Logo from '#lib/components/Logo.svelte';
	import Sponsors from '#lib/components/Sponsors.svelte';
</script>

<svelte:head>
	<title>STEMS 2027</title>
	<meta
		name="description"
		content="STEMS is a national exam in mathematics, physics and computer science, with a camp at Chennai Mathematical Institute."
	/>
</svelte:head>

<div class="stage">
	<div class="art" aria-hidden="true">
		{#each [1, 2, 3] as n (n)}
			<img
				src={file(`art/home-${n}.webp`)}
				srcset="{file(`art/home-${n}-small.webp`)} 1400w, {file(`art/home-${n}.webp`)} 2732w"
				sizes={n === 1 ? '(max-width: 999px) max(900px, 130vw), 100vw' : '100vw'}
				alt=""
				width="2732"
				height={[2676, 1670, 2110][n - 1]}
				loading={n === 1 ? 'eager' : 'lazy'}
			/>
		{/each}
	</div>

	<section class="hero">
		<div class="badge">
			<h1><Logo lively /></h1>
			<p class="full">Scholastic Test of Excellence in Mathematical Sciences</p>
			<p class="date">{examDates}</p>
			<p class="small">Dates are tentative</p>
			<a class="button" href={resolve('/apply')}>Apply</a>
		</div>
	</section>

	<section class="about">
		<h2 class="hidden">About</h2>
		<img
			class="phone word"
			src={asset('art/about.webp')}
			alt=""
			loading="lazy"
			width="760"
			height="459"
		/>
		<div class="panel">
			{#each home.about as text (text)}<p>{text}</p>{/each}
		</div>
	</section>

	<section class="camp">
		<h2 class="hidden">STEMS camp</h2>
		<img
			class="phone campbadge"
			src={asset('art/camp-badge.webp')}
			alt=""
			loading="lazy"
			width="700"
			height="721"
		/>
		<div class="words">
			<p class="date">{campDates} (tentative)</p>
			{#each home.camp as text (text)}<p>{text}</p>{/each}
		</div>
	</section>

	<section class="parts">
		<h2 class="hidden">The paper</h2>
		<img
			class="phone stripes"
			src={asset('art/stripes.webp')}
			alt=""
			loading="lazy"
			width="1600"
			height="315"
		/>
		{#each [{ name: 'Part A', ...home.partA }, { name: 'Part B', ...home.partB }] as part (part.name)}
			<div class="part">
				<h3>{part.name}</h3>
				<p>{part.text}</p>
				<ul>
					{#each part.points as point (point)}<li>{point}</li>{/each}
				</ul>
			</div>
		{/each}
		<img
			class="phone clouds"
			src={asset('art/clouds.webp')}
			alt=""
			loading="lazy"
			width="2732"
			height="469"
		/>
	</section>
</div>

<Sponsors />

<style>
	.stage {
		position: relative;
		overflow-x: clip;
		container-type: inline-size;
	}
	.date {
		font-family: var(--display);
	}
	.badge {
		position: absolute;
		left: 50%;
		display: flex;
		flex-direction: column;
		align-items: center;
		width: var(--d);
		height: var(--d);
		padding-top: calc(var(--d) * 0.075);
		border: var(--line) solid var(--ink);
		border-radius: 50%;
		background: #fff;
		text-align: center;
		translate: -50%;
	}
	.badge h1 {
		width: 71%;
	}
	.badge .full {
		width: 62%;
		margin-top: calc(var(--d) * 0.012);
		font-size: calc(var(--d) * 0.036);
		line-height: 1.3;
	}
	.badge .date {
		margin-top: calc(var(--d) * 0.018);
		font-size: calc(var(--d) * 0.058);
		line-height: 1.1;
	}
	.badge .small {
		margin: calc(var(--d) * 0.008) 0 calc(var(--d) * 0.025);
		font-size: max(0.8rem, calc(var(--d) * 0.028));
	}
	.badge .button {
		font-size: calc(var(--d) * 0.05);
	}
	.part ul {
		padding-left: 1.1em;
	}
	.part li {
		margin-top: 0.45em;
	}
	.part li::marker {
		content: '●  ';
		font-size: 0.6em;
	}

	/* Wide: words placed on the drawing. */
	@media (min-width: 1000px) {
		.stage {
			aspect-ratio: 1400 / 3308;
			line-height: 1.45;
		}
		.phone {
			display: none;
		}
		.art img {
			width: 100%;
			height: auto;
		}
		/* A hair of overlap, so no gap shows between the parts. */
		.art img + img {
			margin-top: -0.5px;
		}
		section {
			--u: calc(100cqw / 1400);
			font-size: max(14.5px, calc(var(--u) * 18));
		}
		.badge {
			--d: min(calc(var(--u) * 590), 100svh - 7rem);
			top: max(5.4rem, calc(var(--u) * 85));
		}
		.about .panel,
		.camp .words,
		.part {
			position: absolute;
		}
		.panel {
			left: calc(var(--u) * 512);
			top: calc(var(--u) * 1032);
			display: flex;
			flex-direction: column;
			justify-content: center;
			gap: 0.8em;
			width: calc(var(--u) * 704);
			height: calc(var(--u) * 448);
			padding: 0 calc(var(--u) * 66);
			font-size: max(15px, calc(var(--u) * 23));
		}
		.words {
			left: calc(var(--u) * 510);
			top: calc(var(--u) * 1634);
			display: flex;
			flex-direction: column;
			justify-content: center;
			gap: 0.8em;
			width: calc(var(--u) * 690);
			height: calc(var(--u) * 430);
			font-size: max(15px, calc(var(--u) * 22));
		}
		.words .date {
			font-size: 1.9em;
			line-height: 1.1;
		}
		.part {
			top: calc(var(--u) * 2508);
			left: calc(var(--u) * 204);
			width: calc(var(--u) * 490);
			padding: calc(var(--u) * 48) calc(var(--u) * 50);
			font-size: max(15px, calc(var(--u) * 24));
		}
		.part + .part {
			left: calc(var(--u) * 704);
		}
		.part h3 {
			margin-bottom: 0.3em;
			font-size: 3.2em;
		}
		.part ul {
			margin-top: 1em;
		}
	}

	/* Narrow: the panels stack. */
	@media (max-width: 999px) {
		.art img + img {
			display: none;
		}
		.art {
			--w: max(900px, 130vw);
			height: calc(var(--w) * 0.722);
			overflow: hidden;
		}
		.art img {
			position: relative;
			left: calc(50% - var(--w) * 0.443);
			width: var(--w);
			height: auto;
		}
		.badge {
			--d: min(88vw, 30rem);
			top: 5.6rem;
		}
		.badge .full {
			font-size: max(0.82rem, calc(var(--d) * 0.036));
		}
		.badge h1 {
			width: 68%;
		}
		.about {
			position: relative;
			padding: 0 1rem;
		}
		.word {
			width: min(78vw, 24rem);
			height: auto;
			margin: 1.5rem 0 -0.6rem -1rem;
			position: relative;
			z-index: 1;
		}
		.panel {
			display: grid;
			gap: 0.9rem;
			padding: 2.2rem 1.6rem;
			border: var(--line) solid var(--ink);
			border-radius: 2.6rem;
			background: var(--teal);
		}
		.camp {
			margin-top: 4.5rem;
			padding: 0 1.4rem 3rem;
			border-block: var(--line) solid var(--ink);
			border-radius: 0 0 7rem 0;
			background: var(--green);
		}
		.campbadge {
			width: min(62vw, 17rem);
			height: auto;
			margin: 0 auto;
			translate: 0 -2.5rem;
		}
		.words {
			display: grid;
			gap: 0.9rem;
			max-width: 38rem;
			margin: -1rem auto 0;
		}
		.words .date {
			font-size: 1.6rem;
			line-height: 1.15;
		}
		.parts {
			position: relative;
			margin-top: 4rem;
			padding: 0 1rem;
		}
		.stripes {
			position: relative;
			left: 50%;
			translate: -50%;
			width: calc((100% - 0px) * 1.125);
			height: auto;
			z-index: 1;
		}
		.part {
			padding: 1.6rem 1.5rem 2.2rem;
			border: var(--line) solid var(--ink);
			border-top: 0;
			background: var(--yellow);
		}
		.part + .part {
			padding-bottom: 8rem;
			background: var(--green);
		}
		.part h3 {
			margin-bottom: 0.4rem;
			font-size: 2.6rem;
		}
		.part ul {
			margin-top: 0.8rem;
		}
		.clouds {
			position: relative;
			left: 50%;
			translate: -50%;
			width: max(100vw, 40rem);
			height: auto;
			margin-top: -6.4rem;
		}
	}
</style>
