<script lang="ts">
	// The foot of every page. It stands on the floor like the rest of the text
	// (a board behind it in the world), with no panel of its own.
	import { resolve } from '$app/paths';
	import type { Path } from '$app/types';
	import { prefersReducedMotion } from 'svelte/motion';
	import { footer } from '#lib/content/pages.ts';
	import { navLinks } from '#lib/content/site.ts';
	import SiteLink from './SiteLink.svelte';

	const toTop = () =>
		scrollTo({ top: 0, behavior: prefersReducedMotion.current ? 'auto' : 'smooth' });
</script>

<footer class="foot">
	<div class="panel">
		<p class="h2">{footer.headline}</p>
		<div class="cols">
			<div>
				<span class="label">Find us</span>
				<p>
					{#each footer.address as line, n (n)}{#if n}<br />{/if}{line}{/each}
				</p>
			</div>
			<div>
				<span class="label">{footer.email ? 'Write' : 'Follow'}</span>
				<p>
					{#if footer.email}<a class="ul" href="mailto:{footer.email}">{footer.email}</a><br
						/>{/if}{#each footer.links as link, n (link.href)}{#if n}<br />{/if}<SiteLink
							{link}
							class="ul"
						/>{/each}
				</p>
			</div>
			<div>
				<span class="label">Pages</span>
				<p>
					{#each navLinks as link, n (link.href)}{#if n}<br />{/if}<a
							class="ul"
							href={resolve(link.href.slice(1) as Path)}
							data-sveltekit-reload={'outside' in link || undefined}>{link.label}</a
						>{/each}
				</p>
			</div>
			<div>
				<span class="label">When</span>
				<p>
					{#each footer.when as line, n (n)}{#if n}<br />{/if}{line}{/each}
				</p>
			</div>
		</div>
		<div class="base label">
			<span>{footer.copyright}</span>
			<button class="ul" type="button" onclick={toTop}>Back to top ↑</button>
		</div>
	</div>
</footer>
