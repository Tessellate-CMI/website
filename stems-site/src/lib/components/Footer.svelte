<script lang="ts">
	import { asset } from '$app/paths';
	import { address, email, socials } from '#lib/content.ts';
</script>

<footer>
	<img
		class="row"
		src={asset('art/tangle-row.webp')}
		alt=""
		loading="lazy"
		width="1700"
		height="249"
	/>
	<div class="ground">
		<div class="cols">
			<div>
				<h2>Questions</h2>
				<p><a href="mailto:{email}">{email}</a></p>
			</div>
			<div>
				<h2>Find us</h2>
				<p>
					{#each address as line, n (n)}{#if n}<br />{/if}{line}{/each}
				</p>
			</div>
			<div>
				<h2>Follow</h2>
				<ul>
					{#each socials as link (link.href)}
						<li><a href={link.href} target="_blank" rel="noopener">{link.label}</a></li>
					{/each}
				</ul>
			</div>
		</div>
		<p class="base">
			STEMS is part of <a href="https://tessellate.cmi.ac.in">Tessellate</a>, the annual fest of
			Chennai Mathematical Institute.
		</p>
	</div>
</footer>

<style>
	footer {
		margin-top: 6rem;
		overflow-x: clip;
	}
	.row {
		width: clamp(46rem, 84vw, 100rem);
		height: auto;
		margin: 0 auto calc(var(--line) * -1);
		position: relative;
		left: 50%;
		translate: -50%;
	}
	.ground {
		padding: 3rem clamp(1.25rem, 6vw, 6rem) 2rem;
		border-top: var(--line) solid var(--ink);
		background: var(--green);
	}
	.cols {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(15rem, 1fr));
		gap: 2rem;
		max-width: 75rem;
		margin: 0 auto;
	}
	h2 {
		margin-bottom: 0.5rem;
		font-size: 1.6rem;
	}
	ul {
		display: flex;
		flex-wrap: wrap;
		gap: 0.2rem 1.1rem;
		list-style: none;
	}
	.base {
		max-width: 75rem;
		margin: 2.5rem auto 0;
	}
</style>
