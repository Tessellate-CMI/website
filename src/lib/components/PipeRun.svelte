<script lang="ts">
	// Three pipes running across the page into a cube, as they do from the
	// clock in the home page scene. A divider between sections; decorative.
	let { flip = false }: { flip?: boolean } = $props();
</script>

<div class="run" class:flip aria-hidden="true">
	<div class="pipes"><span></span><span></span><span></span></div>
	<div class="cube"></div>
</div>

<style>
	.run {
		display: flex;
		align-items: center;
		margin: 3.5rem 0;
	}

	.run.flip {
		flex-direction: row-reverse;
	}

	.pipes {
		display: grid;
		flex: 1;
		gap: 8px;
	}

	.pipes span {
		height: 13px;
		border: 2px solid #111;
		border-inline-width: 0;
		background: linear-gradient(#fff 0 45%, #dff6f5 45% 75%, #ffb8bb 75%);
	}

	.cube {
		position: relative;
		width: 64px;
		height: 64px;
		margin: 0 12px 12px 0;
		border: 2px solid #111;
		background: #c1efed;
	}

	.cube::before,
	.cube::after {
		content: '';
		position: absolute;
		border: 2px solid #111;
		background: #ff8694;
	}

	.cube::before {
		top: -2px;
		left: 100%;
		width: 12px;
		height: calc(100% + 4px);
		border-left: 0;
		transform: skewY(45deg);
		transform-origin: 0 0;
	}

	.cube::after {
		top: 100%;
		left: -2px;
		width: calc(100% + 4px);
		height: 12px;
		border-top: 0;
		background: #ffb8bb;
		transform: skewX(45deg);
		transform-origin: 0 0;
	}
</style>
