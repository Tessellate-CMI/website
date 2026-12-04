<script lang="ts">
	// The fest site's footer (lib/components/Footer.svelte), redrawn for STEMS:
	// the same layout and type on a strip of the site's aqua instead of a board
	// in the world, with STEMS's own words, and all the accounts STEMS listed
	// (the site lists only Instagram and YouTube). Its styles are its own, as
	// the site's stylesheet never reaches these pages. The link back to the fest
	// reloads the page, like the button at the top.
	import { resolve } from '$app/paths';
	import { footer } from '#lib/content/pages.ts';

	// STEMS's own address for questions, as it had before.
	const email = 'tessellate@cmi.ac.in';
	const follow = [
		...footer.links,
		{ label: 'Facebook', href: 'https://www.facebook.com/CMITessellate' },
		{ label: 'Twitter', href: 'https://twitter.com/cmitessellate' },
		{ label: 'LinkedIn', href: 'https://www.linkedin.com/company/tessellate-cmi/' }
	];

	const toTop = () =>
		scrollTo({
			top: 0,
			behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'
		});
</script>

<footer class="foot">
	<div class="panel">
		<p class="h2">See you soon.</p>
		<div class="cols">
			<div>
				<span class="label">The camp</span>
				<p>
					{#each footer.address as line, n (n)}{#if n}<br />{/if}{line}{/each}
				</p>
			</div>
			<div>
				<span class="label">Questions</span>
				<p><a class="ul" href="mailto:{email}">{email}</a></p>
			</div>
			<div>
				<span class="label">Follow</span>
				<p>
					{#each follow as link, n (link.href)}{#if n}<br />{/if}<a
							class="ul"
							href={link.href}
							target="_blank"
							rel="noopener">{link.label}</a
						>{/each}
				</p>
			</div>
			<div>
				<span class="label">Part of</span>
				<p>
					<a class="ul" href={resolve('')} data-sveltekit-reload>Tessellate 2027 ↗</a><br
					/>{#each footer.when as line, n (n)}{#if n}{' '}{/if}{line}{/each}
				</p>
			</div>
		</div>
		<div class="base label">
			<span>© 2027 STEMS · Tessellate · Chennai Mathematical Institute</span>
			<button class="ul" type="button" on:click={toTop}>Back to top ↑</button>
		</div>
	</div>
</footer>

<style>
	.foot {
		--ink: #1a1a1a;
		--line: 1.5px;
		margin-top: clamp(3rem, 8vw, 5rem);
		padding: clamp(2.5rem, 6vw, 4.5rem) clamp(1.25rem, 5vw, 3rem) 1.5rem;
		border-top: var(--line) solid var(--ink);
		background: #c1efed;
		color: var(--ink);
		font-family: 'Neue Konstant Grotesk', system-ui, sans-serif;
		-webkit-font-smoothing: antialiased;
	}
	.panel {
		max-width: 1024px;
		margin: 0 auto;
	}
	.h2 {
		margin: 0;
		font-family: 'FUNGIS', 'Arial Black', system-ui, sans-serif;
		font-weight: 900;
		font-size: clamp(2.2rem, 6vw, 4.5rem);
		line-height: 0.86;
		letter-spacing: -0.02em;
		text-transform: uppercase;
	}
	.cols {
		display: grid;
		grid-template-columns: repeat(4, minmax(0, 1fr));
		gap: 2rem;
		margin-top: clamp(1.5rem, 3vw, 2.25rem);
		padding-top: 1.6rem;
		border-top: var(--line) solid var(--ink);
		line-height: 1.55;
	}
	.cols p {
		margin: 0.6rem 0 0;
		overflow-wrap: anywhere;
	}
	.label {
		font-size: 0.72rem;
		letter-spacing: 0.2em;
		line-height: 1.4;
		text-transform: uppercase;
	}
	.ul {
		background: linear-gradient(currentColor 0 0) 0 100% / 0 var(--line) no-repeat;
		transition: background-size 0.4s cubic-bezier(0.16, 1, 0.3, 1);
	}
	.ul:hover,
	.ul:focus-visible {
		background-size: 100% var(--line);
	}
	.base {
		display: flex;
		justify-content: space-between;
		flex-wrap: wrap;
		gap: 1rem;
		margin-top: clamp(2rem, 5vw, 3.5rem);
	}
	.base button {
		padding: 0;
		letter-spacing: inherit;
		text-transform: inherit;
	}
	@media (max-width: 900px) {
		.cols {
			grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
			gap: 1.4rem 1rem;
		}
	}
	/* Two columns this narrow break the email address in half. */
	@media (max-width: 480px) {
		.cols {
			grid-template-columns: minmax(0, 1fr);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.ul {
			transition: none;
		}
	}
</style>
