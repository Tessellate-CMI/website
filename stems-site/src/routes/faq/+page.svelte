<script lang="ts">
	import { asset, resolve } from '$app/paths';
	import { email, faq } from '#lib/content.ts';
	import PageHead from '#lib/components/PageHead.svelte';
</script>

<svelte:head><title>FAQ · STEMS 2027</title></svelte:head>

<PageHead title="FAQ" />

<div class="board">
	<img class="fringe left" src={asset('art/fringe-left.webp')} alt="" width="290" height="1541" />
	<img class="fringe right" src={asset('art/fringe-right.webp')} alt="" width="308" height="1678" />
	<img class="stripes" src={asset('art/stripes.webp')} alt="" width="1600" height="315" />
	<div class="columns">
		<nav aria-label="Topics">
			{#each faq as group (group.id)}<a href="#{group.id}">{group.title}</a>{/each}
		</nav>
		<div class="answers">
			{#each faq as group (group.id)}
				<section id={group.id}>
					<h2>{group.title}</h2>
					{#each group.questions as item (item.q)}
						<details name="faq">
							<summary>{item.q}</summary>
							<p>{item.a}</p>
						</details>
					{/each}
				</section>
			{/each}
		</div>
	</div>
</div>

<p class="more">
	Something else? <a href={resolve('/team')}>Write to us</a> or email
	<a href="mailto:{email}">{email}</a>.
</p>

<style>
	.board {
		position: relative;
		width: min(64rem, 100% - clamp(2.5rem, 22vw, 20rem));
		margin: 6rem auto 0;
	}
	.stripes {
		position: relative;
		z-index: 1;
		left: 50%;
		translate: -50%;
		width: 112.4%;
		height: auto;
	}
	.fringe {
		position: absolute;
		top: 0;
		margin-top: 2.9%;
		width: 14.7%;
		height: auto;
	}
	.fringe.left {
		right: 100%;
	}
	.fringe.right {
		left: 100%;
	}
	.columns {
		position: relative;
		display: grid;
		grid-template-columns: 17rem 1fr;
		margin-top: -2px;
		border: var(--line) solid var(--ink);
		border-top: 0;
		background: var(--green);
	}
	nav {
		padding: 2.5rem 1.8rem;
		border-right: var(--line) solid var(--ink);
		background: var(--yellow);
	}
	nav a {
		display: block;
		padding: 0.35rem 0;
		font: 1.4rem/1.2 var(--display);
		text-decoration: none;
	}
	nav a:hover {
		text-decoration: underline;
	}
	.answers {
		padding: 2.5rem clamp(1.2rem, 3vw, 2.6rem) 3.5rem;
	}
	section + section {
		margin-top: 3rem;
	}
	h2 {
		margin-bottom: 0.8rem;
		font-size: 2.3rem;
	}
	details {
		border-top: var(--line) solid var(--ink);
	}
	details:last-child {
		border-bottom: var(--line) solid var(--ink);
	}
	summary {
		display: flex;
		justify-content: space-between;
		align-items: center;
		gap: 1rem;
		padding: 0.85rem 0.2rem;
		font-size: 1.18rem;
		line-height: 1.3;
		list-style: none;
		cursor: pointer;
	}
	summary::-webkit-details-marker {
		display: none;
	}
	/* The knob, like the monitor's lights: red when its answer is open. */
	summary::after {
		content: '';
		flex: none;
		width: 1.2rem;
		height: 1.2rem;
		border: var(--line) solid var(--ink);
		border-radius: 50%;
		background: #fff;
	}
	summary:hover::after {
		background: var(--yellow);
	}
	details[open] summary::after {
		background: var(--red);
	}
	details p {
		max-width: 60ch;
		padding: 0 2.6rem 1.2rem 0.2rem;
	}
	.more {
		margin: 3rem 1.25rem 0;
		text-align: center;
	}
	@media (max-width: 799px) {
		.board {
			margin-top: 5rem;
			width: calc(100% - 2.5rem);
		}
		.fringe {
			display: none;
		}
		.columns {
			grid-template-columns: 1fr;
		}
		nav {
			display: flex;
			flex-wrap: wrap;
			gap: 0 1.3rem;
			padding: 1.2rem 1.2rem 1.1rem;
			border-right: 0;
			border-bottom: var(--line) solid var(--ink);
		}
		nav a {
			font-size: 1.2rem;
		}
	}
</style>
