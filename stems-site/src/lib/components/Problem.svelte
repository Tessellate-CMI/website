<script lang="ts">
	// A past Part A problem to try. `solved` lights up the monitor around it.
	import { problems } from '#lib/content.ts';

	let { solved = $bindable(false) }: { solved?: boolean } = $props();
	let n = $state(0);
	let typed = $state('');
	let result = $state<'' | 'right' | 'wrong'>('');
	let showWhy = $state(false);
	const problem = $derived(problems[n]);

	function check(event: SubmitEvent) {
		event.preventDefault();
		if (!typed.trim()) return;
		result = Number(typed) === problem.answer ? 'right' : 'wrong';
		solved = result === 'right';
	}
	function next() {
		n = (n + 1) % problems.length;
		typed = '';
		result = '';
		showWhy = false;
		solved = false;
	}
</script>

<div class="problem">
	<div class="top">
		<h2>Try a past problem</h2>
		<span>{problem.source}</span>
	</div>
	{#if showWhy}
		<p class="words"><strong>{problem.answer}.</strong> {problem.why}</p>
	{:else}
		<p class="words">{problem.text}</p>
	{/if}
	<form onsubmit={check}>
		{#if !showWhy}
			<label class="hidden" for="answer">Your answer, a whole number</label>
			<input
				id="answer"
				inputmode="numeric"
				autocomplete="off"
				placeholder="Your answer"
				bind:value={typed}
				oninput={() => (result = '')}
			/>
			<button class="button" type="submit">Check</button>
		{/if}
		{#if result && !showWhy}
			<button class="link" type="button" onclick={() => (showWhy = true)}>Show solution</button>
		{/if}
		<button class="link" type="button" onclick={next}>Next problem</button>
		<span class="result" role="status">
			{#if !showWhy}{result === 'right' ? 'Correct!' : result === 'wrong' ? 'Not quite.' : ''}{/if}
		</span>
	</form>
</div>

<style>
	.problem {
		display: flex;
		flex-direction: column;
		gap: 0.7em;
		height: 100%;
	}
	.top {
		display: flex;
		flex-wrap: wrap;
		justify-content: space-between;
		align-items: baseline;
		gap: 0 1em;
	}
	h2 {
		font-size: 1.75em;
	}
	.words {
		flex: 1;
		font-size: 1.15em;
	}
	strong {
		font: 1.2em/1 var(--display);
	}
	form {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.5em 0.9em;
	}
	input {
		width: 8.5em;
		padding: 0.45em 0.8em;
		border: var(--line) solid var(--ink);
		border-radius: 999px;
	}
	.button {
		font-size: 1.05em;
		padding-block: 0.4em 0.45em;
	}
	.link {
		padding: 0.4em 0;
		border: 0;
		background: none;
		text-decoration: underline;
		text-underline-offset: 0.18em;
		cursor: pointer;
	}
	.result {
		font-family: var(--display);
	}
</style>
