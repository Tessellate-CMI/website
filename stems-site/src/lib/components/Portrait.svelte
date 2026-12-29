<script lang="ts">
	// A past speaker. Their photos are on the Tessellate CDN.
	type Speaker = { name: string; university: string; image: string; link: string };
	let { speaker, n }: { speaker: Speaker; n: number } = $props();
	const rings = ['red', 'yellow', 'teal'];
</script>

<a href={speaker.link} target="_blank" rel="noopener">
	<span class="ring" style:background="var(--{rings[n % 3]})">
		<img
			src="https://cdn.tessellate.cmi.ac.in/assets/PastSpeakers/speakers/{speaker.image}"
			alt=""
			loading="lazy"
		/>
	</span>
	<span class="name">{speaker.name}</span>
	<span class="where">{speaker.university}</span>
</a>

<style>
	a {
		display: block;
		text-align: center;
		text-decoration: none;
	}
	.ring {
		display: block;
		width: 82%;
		margin: 0 auto 0.6em;
		padding: 5%;
		border: var(--line) solid var(--ink);
		border-radius: 50%;
	}
	img {
		width: 100%;
		aspect-ratio: 1;
		border: var(--line) solid var(--ink);
		border-radius: 50%;
		background: #fff;
		object-fit: cover;
	}
	.name {
		display: block;
		font: 1.15em/1.15 var(--display);
	}
	a:hover .name {
		text-decoration: underline;
	}
	.where {
		display: block;
		margin-top: 0.2em;
		font-size: 0.92em;
		line-height: 1.25;
	}
</style>
