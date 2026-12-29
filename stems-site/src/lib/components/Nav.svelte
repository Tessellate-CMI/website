<script lang="ts">
	import { page } from '$app/state';
	import { resolve } from '$app/paths';
	import { afterNavigate } from '$app/navigation';
	import { nav } from '#lib/content.ts';
	import Logo from './Logo.svelte';

	let open = $state(false);
	afterNavigate(() => (open = false));

	const here = (href: string) =>
		page.url.pathname.replace(/\/$/, '') === resolve(href as '/').replace(/\/$/, '');
</script>

<svelte:window onkeydown={(e) => e.key === 'Escape' && (open = false)} />

<header class={{ open }}>
	<a class="logo" href={resolve('/')} aria-label="STEMS home"><Logo /></a>
	<button
		class="toggle"
		type="button"
		aria-expanded={open}
		aria-controls="menu"
		onclick={() => (open = !open)}
	>
		{open ? 'Close' : 'Menu'}
	</button>
	<nav id="menu" aria-label="Pages">
		{#each nav as link (link.href)}
			<a href={resolve(link.href)} aria-current={here(link.href) ? 'page' : undefined}>
				{link.label}
			</a>
		{/each}
	</nav>
	<a
		class="button apply"
		href={resolve('/apply')}
		aria-current={here('/apply') ? 'page' : undefined}
	>
		Apply
	</a>
</header>

<style>
	header {
		position: fixed;
		z-index: 10;
		top: 0.9rem;
		left: 50%;
		display: flex;
		align-items: center;
		gap: 1.6rem;
		width: max-content;
		max-width: calc(100% - 1.5rem);
		padding: 0.4rem 0.45rem 0.4rem 1.1rem;
		border: var(--line) solid var(--ink);
		border-radius: 2rem;
		background: #fff;
		transform: translateX(-50%);
	}
	.logo {
		width: 4.1rem;
		flex: none;
	}
	nav {
		display: flex;
		gap: 0.3rem;
	}
	nav a {
		padding: 0.45rem 0.8rem;
		border-radius: 999px;
		text-decoration: none;
		white-space: nowrap;
	}
	nav a:hover {
		background: var(--yellow);
	}
	nav a[aria-current] {
		background: var(--green);
	}
	.apply {
		padding-block: 0.4em 0.45em;
	}
	.toggle {
		display: none;
	}

	@media (max-width: 799px) {
		header {
			width: calc(100% - 1.5rem);
			flex-wrap: wrap;
			gap: 0.5rem;
			padding-left: 0.9rem;
		}
		.logo {
			margin-right: auto;
		}
		.toggle {
			display: block;
			min-height: 2.75rem;
			padding: 0 0.9rem;
			border: 0;
			border-radius: 999px;
			background: none;
			cursor: pointer;
		}
		nav {
			display: none;
			order: 1;
			flex-direction: column;
			width: 100%;
			padding: 0.3rem 0.4rem 0.5rem 0;
		}
		.open nav {
			display: flex;
		}
		nav a {
			padding: 0.6rem 0.9rem;
			font: 1.35rem/1.2 var(--display);
		}
	}
</style>
