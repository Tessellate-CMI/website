<script>
	import speakers from '#lib/stems/jsons/speakers.json';
	import Speaker from '#lib/stems/components/Speaker.svelte';
</script>

<div class="mt-10 flex w-full">
	<div class="max-w-screen-lg mx-auto w-full">
		<div
			class="border-black bg-sea-green p-6 font-heading text-6xl font-semibold text-white lg:text-7xl"
		>
			Past Speakers
		</div>
		<div class="gap-8 p-6 flex w-full flex-row flex-wrap place-content-center">
			{#each speakers as speaker}
				<Speaker
					name={speaker.name}
					image={speaker.image}
					university={speaker.university}
					link={speaker.link}
				/>
			{/each}
		</div>
	</div>
</div>
