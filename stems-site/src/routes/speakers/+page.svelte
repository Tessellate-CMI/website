<script lang="ts">
	import { speakers } from '#lib/speakers.ts';
	import PageHead from '#lib/components/PageHead.svelte';
	import Portrait from '#lib/components/Portrait.svelte';
	import Sheet from '#lib/components/Sheet.svelte';

	let search = $state('');
	const found = $derived(
		speakers.filter((one) =>
			`${one.name} ${one.university}`.toLowerCase().includes(search.trim().toLowerCase())
		)
	);
</script>

<svelte:head><title>Past speakers · STEMS 2027</title></svelte:head>

<PageHead title="Past speakers" from={575} flip>
	<p>Researchers who have spoken at past editions.</p>
</PageHead>

<div class="space">
	<Sheet width="70rem">
		<label class="field">
			<span>Find a name or institute</span>
			<input type="search" bind:value={search} />
		</label>
		<div class="people">
			{#each found as speaker (speaker.name)}
				<Portrait {speaker} n={speakers.indexOf(speaker)} />
			{/each}
		</div>
		<p role="status">{found.length ? '' : `No speakers match “${search}”.`}</p>
	</Sheet>
</div>

<style>
	.space {
		margin-top: 4rem;
	}
	.field {
		max-width: 24rem;
		margin: 0 auto 2.8rem;
	}
	.people {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(min(9.5rem, 42%), 1fr));
		gap: 2.2rem 0.8rem;
	}
	p {
		text-align: center;
	}
</style>
