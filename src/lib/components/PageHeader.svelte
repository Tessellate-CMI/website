<script lang="ts">
	import Gear from './Gear.svelte';
	import Raised from './Raised.svelte';
	import { reveal } from '#lib/motion/reveal.ts';

	let { title, intro, number }: { title: string; intro?: string; number?: string } = $props();
</script>

<header class="mx-auto max-w-6xl px-4 pt-14 pb-12 sm:px-6 sm:pt-20">
	<div class="flex items-end justify-between gap-6">
		<div>
			{#if number}
				<p class="kicker" aria-hidden="true">{number}</p>
			{/if}
			<h1 class="mt-2 text-6xl sm:text-8xl lg:text-9xl" aria-label={title} {@attach reveal()}>
				<Raised text={title} />
			</h1>
		</div>
		<!-- Two meshing gears, like the pair on the floor in front of the clock. -->
		<div class="gears relative hidden shrink-0 md:block" aria-hidden="true">
			<Gear teeth={40} size={150} seconds={40} />
			<Gear teeth={15} size={62} seconds={-15} class="absolute -bottom-3 -left-12" />
		</div>
	</div>
	{#if intro}
		<p class="slab mt-10 max-w-2xl p-5 text-lg" {@attach reveal({ delay: 100 })}>{intro}</p>
	{/if}
</header>
