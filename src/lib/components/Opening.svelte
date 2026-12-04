<script lang="ts">
	// The top of an inner page: its name stands on the wall in the world (the
	// <h1> is for screen readers and search), and its number and opening line
	// stand on a board on the floor.
	let { name, number, lede }: { name: string; number: string; lede: string } = $props();
</script>

<header class="opening">
	<h1 class="sr page-name">{name}</h1>
	<div class="lead" data-keep>
		<span class="label">{number} · {name}</span>
		<p class="lede">{lede}</p>
	</div>
</header>
