<script lang="ts">
	import { asset } from '$app/paths';
	import { file } from '#lib/file.ts';
	import { papers, subjectNames, subjects, syllabus, type Subject } from '#lib/content.ts';
	import PageHead from '#lib/components/PageHead.svelte';
	import Screen from '#lib/components/Screen.svelte';

	let shown = $state<Subject | 'All'>('All');
	const columns = $derived(shown === 'All' ? [...subjects] : [shown]);

	const link = (year: string, at: string | null, subject: Subject, set: string) => {
		const name = `STEMS${year}-${subject}-Category${set}.pdf`;
		return at ? `${at}/${name}` : file(`past-papers/${name}`);
	};
</script>

<svelte:head><title>Resources · STEMS 2027</title></svelte:head>

<PageHead title="Resources" flip>
	<p>Past papers and syllabuses. Everything opens as a PDF.</p>
</PageHead>

<section class="papers">
	<Screen>
		<div class="top">
			<h2>Past papers</h2>
			<div class="tabs" role="group" aria-label="Subject">
				{#each ['All', ...subjects] as const as one (one)}
					<button type="button" aria-pressed={shown === one} onclick={() => (shown = one)}>
						{one === 'All' ? 'All' : subjectNames[one]}
					</button>
				{/each}
			</div>
		</div>
		{#each papers as paper (paper.year)}
			<div class="year">
				<h3>{paper.name}</h3>
				<div class="sets">
					{#each columns as subject (subject)}
						<div>
							<h4>{subjectNames[subject]}</h4>
							<div class="chips">
								{#each paper.sets[subject] as set (set)}
									<a
										href={link(paper.year, paper.at, subject, set)}
										target="_blank"
										rel="noopener"
										aria-label="{subjectNames[subject]} {paper.name}, category {set}"
										class={subject}
									>
										{set.replace('(2)', ' part 2')}
									</a>
								{/each}
							</div>
						</div>
					{/each}
				</div>
			</div>
		{/each}
		<p class="note">
			Letters are categories: A is for younger students, and the last is for undergraduates.
		</p>
	</Screen>
</section>

<section class="syllabus">
	<img src={asset('art/tangle-right.webp')} alt="" loading="lazy" width="530" height="634" />
	<div class="panel">
		<h2>Syllabus</h2>
		<p>These are from STEMS 2026. We’ll replace them when the 2027 syllabus is out.</p>
		<div class="files">
			{#each syllabus as one (one.file)}
				<a class="button plain" href={file(`syllabus/${one.file}`)} target="_blank" rel="noopener">
					{one.label}
				</a>
			{/each}
		</div>
	</div>
</section>

<style>
	.papers {
		margin-top: 4rem;
	}
	.top {
		display: flex;
		flex-wrap: wrap;
		justify-content: space-between;
		align-items: center;
		gap: 1rem 2rem;
		margin-bottom: 1.6rem;
	}
	h2 {
		font-size: clamp(2rem, 4vw, 2.8rem);
	}
	.tabs {
		display: flex;
		flex-wrap: wrap;
		gap: 0.4rem;
	}
	.tabs button {
		min-height: 2.6rem;
		padding: 0.3rem 1rem;
		border: var(--line) solid var(--ink);
		border-radius: 999px;
		background: #fff;
		cursor: pointer;
	}
	.tabs button:hover {
		background: var(--yellow);
	}
	.tabs button[aria-pressed='true'] {
		background: var(--green);
	}
	.year {
		display: grid;
		grid-template-columns: 9rem 1fr;
		gap: 0.8rem 1.5rem;
		padding: 1.2rem 0;
		border-top: var(--line) solid var(--ink);
	}
	h3 {
		font-size: 1.6rem;
	}
	h4 {
		margin: 0 0 0.4rem;
		font: inherit;
		font-size: 0.95rem;
	}
	.sets {
		display: grid;
		grid-template-columns: repeat(3, 1fr);
		gap: 1rem;
	}
	.chips {
		display: flex;
		flex-wrap: wrap;
		gap: 0.4rem;
	}
	.chips a {
		display: grid;
		place-items: center;
		min-width: 2.75rem;
		height: 2.75rem;
		padding: 0 0.85rem;
		border: var(--line) solid var(--ink);
		border-radius: 999px;
		font: 1.1rem/1 var(--display);
		text-decoration: none;
	}
	.chips a:hover {
		background: #fff;
	}
	.Maths {
		background: var(--red);
	}
	.Physics {
		background: var(--yellow);
	}
	.CS {
		background: var(--teal);
	}
	.note {
		padding-top: 1.2rem;
		border-top: var(--line) solid var(--ink);
	}
	.syllabus {
		position: relative;
		width: min(50rem, 100% - 2.5rem);
		margin: 6rem auto 0;
	}
	.syllabus img {
		position: absolute;
		right: calc(100% - 1rem);
		top: 2.6rem;
		width: 10rem;
		height: auto;
		scale: -1 1;
	}
	.panel {
		position: relative;
		display: grid;
		gap: 1rem;
		padding: clamp(2rem, 5vw, 3.5rem);
		border: var(--line) solid var(--ink);
		border-radius: clamp(2.5rem, 7vw, 5rem);
		background: var(--teal);
	}
	.files {
		display: flex;
		flex-wrap: wrap;
		gap: 0.7rem;
	}
	@media (max-width: 799px) {
		.year {
			grid-template-columns: 1fr;
		}
	}
	@media (max-width: 560px) {
		.sets {
			grid-template-columns: 1fr;
		}
	}
</style>
