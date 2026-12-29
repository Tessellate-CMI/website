<script lang="ts">
	import { asset } from '$app/paths';
	import { email, team } from '#lib/content.ts';
	import PageHead from '#lib/components/PageHead.svelte';

	let name = $state('');
	let about = $state('The exam');
	let message = $state('');

	// The form has no server: it opens the visitor's own email app, filled in.
	function write(event: SubmitEvent) {
		event.preventDefault();
		const body = `${message}\n\n${name}`;
		location.href = `mailto:${email}?subject=${encodeURIComponent(`STEMS: ${about}`)}&body=${encodeURIComponent(body)}`;
	}
</script>

<svelte:head><title>Team & contact · STEMS 2027</title></svelte:head>

<PageHead title="Team & contact" from={575}>
	<p>STEMS is written, run and marked by students at CMI.</p>
</PageHead>

<section class="team">
	{#each team as group (group.title)}
		<div>
			<h2>{group.title}</h2>
			<ul>
				{#each group.people as person (person.name)}
					<li>
						<span class="name">
							{#if person.site}<a href={person.site} target="_blank" rel="noopener">
									{person.name}
								</a>{:else}{person.name}{/if}
						</span>
						<a class="mail" href="mailto:{person.email}">{person.email}</a>
					</li>
				{:else}
					<li>Names to be announced.</li>
				{/each}
			</ul>
		</div>
	{/each}
</section>

<section class="contact" id="contact">
	<img class="side" src={asset('art/tangle-right.webp')} alt="" loading="lazy" />
	<img class="corner" src={asset('art/bar-right.webp')} alt="" loading="lazy" />
	<form onsubmit={write}>
		<h2>Write to us</h2>
		<p>This opens in your email app, addressed to <a href="mailto:{email}">{email}</a>.</p>
		<div class="two">
			<label class="field">
				<span>Your name</span><input bind:value={name} autocomplete="name" required />
			</label>
			<label class="field">
				<span>What it’s about</span><select bind:value={about}>
					{#each ['The exam', 'Registration', 'The camp', 'Hosting a centre', 'Something else'] as one (one)}
						<option>{one}</option>
					{/each}
				</select>
			</label>
		</div>
		<label class="field">
			<span>Message</span><textarea bind:value={message} rows="5" required></textarea>
		</label>
		<button class="button" type="submit">Open in email</button>
	</form>
</section>

<style>
	/* The artwork's green field, off the left edge and round at the right. */
	.team {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(16rem, 1fr));
		gap: 2.5rem;
		margin: 4.5rem clamp(0.75rem, 6vw, 7rem) 0 0;
		padding: clamp(2.5rem, 6vw, 5rem) clamp(2rem, 9vw, 9rem) clamp(3rem, 7vw, 6rem)
			clamp(1.25rem, 7vw, 8rem);
		border: var(--line) solid var(--ink);
		border-left: 0;
		border-radius: 0 clamp(3rem, 14vw, 13rem) clamp(4rem, 18vw, 17rem) 0;
		background: var(--green);
	}
	h2 {
		margin-bottom: 1rem;
		font-size: 1.9rem;
	}
	ul {
		display: grid;
		gap: 1rem;
		list-style: none;
	}
	.name {
		display: block;
		font-size: 1.25rem;
		line-height: 1.3;
	}
	.mail {
		overflow-wrap: anywhere;
	}
	.contact {
		position: relative;
		width: min(50rem, 100% - 2.5rem);
		margin: 6.5rem auto 0;
	}
	.contact img {
		position: absolute;
		height: auto;
	}
	.side {
		left: calc(100% - 1rem);
		top: 3rem;
		width: 12rem;
	}
	.corner {
		display: none;
	}
	form {
		position: relative;
		display: grid;
		gap: 1.2rem;
		justify-items: start;
		padding: clamp(2rem, 6vw, 4rem);
		border: var(--line) solid var(--ink);
		border-radius: clamp(2.5rem, 7vw, 5rem);
		background: var(--teal);
	}
	form h2 {
		margin: 0;
		font-size: clamp(2rem, 5vw, 3rem);
	}
	form .field,
	.two {
		width: 100%;
	}
	.two {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(min(14rem, 100%), 1fr));
		gap: 1.2rem;
	}
	@media (max-width: 799px) {
		.side {
			display: none;
		}
		.corner {
			display: block;
			right: -0.6rem;
			top: -2.4rem;
			width: 9rem;
		}
	}
</style>
