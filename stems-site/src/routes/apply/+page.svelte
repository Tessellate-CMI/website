<script lang="ts">
	// A working preview of the registration form. It keeps a draft on this
	// device and sends nothing: put the real submission in finish().
	import { onMount, tick } from 'svelte';
	import {
		category,
		examDates,
		fee,
		subjectNames,
		subjects,
		years,
		type Subject
	} from '#lib/content.ts';
	import PageHead from '#lib/components/PageHead.svelte';
	import Sheet from '#lib/components/Sheet.svelte';

	const steps = ['You', 'Subjects', 'Centre', 'Check'];
	const key = 'stems-2027-draft';
	const blank = {
		name: '',
		email: '',
		year: '',
		school: '',
		picked: [] as Subject[],
		city: '',
		scholarship: false,
		needs: ''
	};

	let step = $state(0);
	let done = $state(false);
	let ready = $state(false);
	let noSubject = $state(false);
	let draft = $state({ ...blank });
	let heading = $state<HTMLElement>();
	const total = $derived(draft.picked.length * fee);

	onMount(() => {
		try {
			Object.assign(draft, JSON.parse(localStorage.getItem(key) ?? '{}'));
		} catch {
			// No draft, or storage is off: start blank.
		}
		ready = true;
	});
	$effect(() => {
		const text = JSON.stringify(draft);
		if (!ready) return;
		try {
			localStorage.setItem(key, text);
		} catch {
			// Storage is off: the form still works, without a saved draft.
		}
	});

	async function go(to: number) {
		step = to;
		await tick();
		heading?.focus({ preventScroll: true });
		heading?.scrollIntoView({ block: 'center' });
	}
	function next(event: SubmitEvent) {
		event.preventDefault();
		noSubject = step === 1 && !draft.picked.length;
		if (noSubject) return;
		if (step < 3) go(step + 1);
		else finish();
	}
	function finish() {
		done = true;
		go(3);
	}
	function restart() {
		draft = { ...blank, picked: [] };
		done = false;
		go(0);
	}
</script>

<svelte:head><title>Apply · STEMS 2027</title></svelte:head>

<PageHead title="Apply" from={150}>
	<p>
		Registration for {examDates} isn’t open yet. This form is a preview: it saves on this device and sends
		nothing.
	</p>
</PageHead>

<ol class="pipe" aria-label="Steps">
	{#each steps as name, n (name)}
		<li class={{ lit: n <= step || done }} aria-current={n === step && !done ? 'step' : undefined}>
			<button type="button" disabled={n >= step || done} onclick={() => go(n)}>
				<i></i><span>{name}</span>
			</button>
		</li>
	{/each}
</ol>

<Sheet width="48rem">
	{#if done}
		<div class="form">
			<h2 tabindex="-1" bind:this={heading}>That’s everything</h2>
			<p>
				This is where {draft.name} would pay ₹{total} and get a roll number. Nothing was sent, because
				registration isn’t open yet.
			</p>
			<div><button class="button plain" type="button" onclick={restart}>Start again</button></div>
		</div>
	{:else}
		<form class="form" onsubmit={next}>
			{#if step === 0}
				<h2 tabindex="-1" bind:this={heading}>About you</h2>
				<label class="field">
					<span>Full name</span><input bind:value={draft.name} autocomplete="name" required />
				</label>
				<label class="field">
					<span>Email</span><input
						type="email"
						bind:value={draft.email}
						autocomplete="email"
						required
					/>
				</label>
				<label class="field">
					<span>Year of study</span><select bind:value={draft.year} required>
						<option value="" disabled>Choose one</option>
						{#each years as year (year)}<option>{year}</option>{/each}
					</select>
				</label>
				<label class="field">
					<span>School or college</span><input
						bind:value={draft.school}
						autocomplete="organization"
						required
					/>
				</label>
			{:else if step === 1}
				<h2 tabindex="-1" bind:this={heading}>Your subjects</h2>
				<p>Pick as many as you like. Each one is ₹{fee}.</p>
				<fieldset>
					<legend class="hidden">Subjects</legend>
					{#each subjects as subject (subject)}
						<label class="pick">
							<input
								type="checkbox"
								value={subject}
								bind:group={draft.picked}
								onchange={() => (noSubject = false)}
							/>
							<span class="what">{subjectNames[subject]}</span>
							<span>Category {category(subject, draft.year)}</span>
						</label>
					{/each}
				</fieldset>
				<p role="status">
					{#if noSubject}Pick at least one subject to go on.{:else if total}Total: ₹{total}{/if}
				</p>
			{:else if step === 2}
				<h2 tabindex="-1" bind:this={heading}>Your centre</h2>
				<p>The list of centres isn’t out yet. Tell us where you’d travel from.</p>
				<label class="field">
					<span>Nearest city</span><input bind:value={draft.city} required />
				</label>
				<label class="field">
					<span>
						Anything you need on the day, such as step-free access or extra time (optional)
					</span><textarea bind:value={draft.needs} rows="3"></textarea>
				</label>
				<label class="tick">
					<input type="checkbox" bind:checked={draft.scholarship} /><span>
						I’d like a need-based scholarship for the fee
					</span>
				</label>
			{:else}
				<h2 tabindex="-1" bind:this={heading}>Check your details</h2>
				<dl>
					<div>
						<dt>Name</dt>
						<dd>{draft.name}</dd>
					</div>
					<div>
						<dt>Email</dt>
						<dd>{draft.email}</dd>
					</div>
					<div>
						<dt>Studying</dt>
						<dd>{draft.year}, {draft.school}</dd>
					</div>
					<div>
						<dt>Subjects</dt>
						<dd>
							{#each draft.picked as subject (subject)}
								<span class="line">
									{subjectNames[subject]}, category {category(subject, draft.year)}
								</span>
							{/each}
						</dd>
					</div>
					<div>
						<dt>Nearest city</dt>
						<dd>{draft.city}</dd>
					</div>
					{#if draft.needs}<div>
							<dt>On the day</dt>
							<dd>{draft.needs}</dd>
						</div>{/if}
					<div>
						<dt>Fee</dt>
						<dd>₹{total}{draft.scholarship ? ', scholarship requested' : ''}</dd>
					</div>
				</dl>
			{/if}
			<div class="moves">
				{#if step}<button class="button plain" type="button" onclick={() => go(step - 1)}>
						Back
					</button>{/if}
				<button class="button" type="submit">{step < 3 ? 'Next' : 'Finish preview'}</button>
			</div>
		</form>
	{/if}
</Sheet>

<style>
	/* The artwork's segmented pipe, with a light for each step. */
	.pipe {
		display: grid;
		grid-template-columns: repeat(4, 1fr);
		margin: 3.5rem 0 3.5rem;
		padding: 0 max(0.5rem, 50vw - 24rem);
		border-block: var(--line) solid var(--ink);
		background: repeating-linear-gradient(
			90deg,
			var(--steel-light) 0 calc(4.2rem - 2px),
			var(--ink) calc(4.2rem - 2px) 4.2rem
		);
		list-style: none;
	}
	.pipe button {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		min-height: 2.75rem;
		margin: 0.55rem auto;
		padding: 0.2rem 0.9rem 0.2rem 0.6rem;
		border: var(--line) solid var(--ink);
		border-radius: 999px;
		background: #fff;
		color: var(--text);
		cursor: pointer;
	}
	.pipe button:disabled {
		cursor: default;
	}
	.pipe i {
		width: 1.1rem;
		height: 1.1rem;
		border: 2px solid var(--ink);
		border-radius: 50%;
		background: #fff;
	}
	.pipe .lit i {
		background: var(--red);
	}
	.pipe [aria-current] button {
		background: var(--yellow);
	}
	.form {
		display: grid;
		gap: 1.2rem;
	}
	h2 {
		font-size: clamp(2rem, 5vw, 2.8rem);
		outline: none;
	}
	fieldset {
		display: grid;
		gap: 0.7rem;
		min-width: 0;
	}
	.pick {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.2rem 0.9rem;
		padding: 0.9rem 1.1rem;
		border: var(--line) solid var(--ink);
		border-radius: 1.4rem;
		background: #fff;
		cursor: pointer;
	}
	.pick:has(:checked) {
		background: var(--yellow);
	}
	.pick:has(:focus-visible) {
		outline: 3px solid var(--text);
		outline-offset: 3px;
	}
	.what {
		flex: 1;
		font: 1.3rem/1.2 var(--display);
	}
	input[type='checkbox'] {
		flex: none;
		width: 1.4rem;
		height: 1.4rem;
		margin: 0;
		accent-color: var(--ink);
	}
	.tick {
		display: flex;
		gap: 0.8rem;
		cursor: pointer;
	}
	dl div {
		display: grid;
		grid-template-columns: minmax(6rem, 9rem) 1fr;
		gap: 1rem;
		padding: 0.7rem 0;
		border-top: var(--line) solid var(--ink);
	}
	dd {
		overflow-wrap: anywhere;
	}
	.line {
		display: block;
	}
	.moves {
		display: flex;
		gap: 0.7rem;
		margin-top: 0.6rem;
	}
	@media (max-width: 560px) {
		dl div {
			grid-template-columns: 1fr;
			gap: 0;
		}
		.pipe button {
			flex-direction: column;
			gap: 0.1rem;
			padding: 0.4rem 0.6rem;
			border-radius: 1rem;
			font-size: 0.9rem;
		}
	}
</style>
