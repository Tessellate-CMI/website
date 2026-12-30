<script lang="ts">
	// The sponsors' logos, each on a white card in the teal bar, with what they
	// are to STEMS.
	import { file } from '#lib/file.ts';
	import { sponsors } from '#lib/content.ts';
	import Bar from './Bar.svelte';
</script>

<section>
	<Bar title="Sponsors" level={2}>
		<ul>
			{#each sponsors as { name, role, href, logo } (name)}
				<li>
					<a {href} target="_blank" rel="noopener">
						<span class="mark">
							{#if logo}
								<img
									src={file(`sponsors/${logo.file}`)}
									alt={name}
									width={logo.width}
									height={logo.height}
									loading="lazy"
								/>
							{:else}
								<span class="name">{name}</span>
							{/if}
						</span>
						<span class="role">{role}</span>
					</a>
				</li>
			{/each}
		</ul>
	</Bar>
</section>

<style>
	section {
		margin-top: 5rem;
	}
	ul {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(min(16rem, 100%), 1fr));
		gap: 1.5rem;
		width: 100%;
		list-style: none;
	}
	a {
		display: grid;
		grid-template-rows: 1fr auto;
		height: 100%;
		border: var(--line) solid var(--ink);
		border-radius: 0.8rem; /* the same as the bar round them */
		background: #fff;
		overflow: hidden;
		text-align: center;
		text-decoration: none;
	}
	.mark {
		display: grid;
		place-items: center;
		min-height: 11rem;
		padding: 2rem;
	}
	img {
		width: min(16rem, 100%);
		height: auto;
	}
	.name {
		font-size: 3rem;
		line-height: 1;
	}
	.role {
		padding: 0.7rem 1rem 0.75rem;
		border-top: var(--line) solid var(--ink);
		background: var(--yellow);
		font-family: var(--display);
		font-size: 1.25rem;
		line-height: 1.2;
		transition: background-color 0.15s;
	}
	a:hover .role {
		background: var(--green);
	}
</style>
