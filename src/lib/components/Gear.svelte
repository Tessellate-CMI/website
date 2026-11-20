<script lang="ts">
	// A flat spur gear in the style of the clock's: aqua, outlined, with a pink
	// underside showing below it. Purely decorative. `seconds` is the time for
	// one full turn; a negative value turns it the other way.
	let {
		teeth = 24,
		size = 120,
		seconds = 24,
		class: className = ''
	}: { teeth?: number; size?: number; seconds?: number; class?: string } = $props();

	const path = $derived.by(() => {
		const tip = 48;
		const root = 48 - Math.max(4, 150 / teeth);
		const step = (Math.PI * 2) / teeth;
		const points: string[] = [];
		for (let i = 0; i < teeth; i++) {
			const a = i * step;
			for (const [da, r] of [
				[-0.3, root],
				[-0.14, tip],
				[0.14, tip],
				[0.3, root]
			]) {
				const angle = a + da * step;
				points.push(`${(Math.cos(angle) * r).toFixed(2)},${(Math.sin(angle) * r).toFixed(2)}`);
			}
		}
		return `M${points.join('L')}Z`;
	});
</script>

<svg
	class="gear {className}"
	width={size}
	height={size}
	viewBox="-52 -52 104 110"
	aria-hidden="true"
	style:--turn="{Math.abs(seconds)}s"
	style:--way={seconds < 0 ? 'reverse' : 'normal'}
>
	<g transform="translate(0 5)"><path class="under" d={path} /></g>
	<g><path class="top" d={path} /><circle r="5" class="hole" /></g>
</svg>

<style>
	.gear {
		overflow: visible;
	}

	path,
	circle {
		stroke: #111;
		stroke-width: 1.6;
		stroke-linejoin: round;
		vector-effect: non-scaling-stroke;
	}

	g {
		transform-box: view-box;
		transform-origin: 0 0;
	}

	g > path,
	g > circle {
		transform-origin: 0 0;
		animation: turn var(--turn) linear infinite var(--way);
	}

	.top {
		fill: #c1efed;
	}

	.under {
		fill: #ff8694;
	}

	.hole {
		fill: #fff;
	}

	@keyframes turn {
		to {
			transform: rotate(360deg);
		}
	}

	@media (prefers-reduced-motion: reduce) {
		g > path,
		g > circle {
			animation: none;
		}
	}
</style>
