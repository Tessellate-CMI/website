<script>
	import PastYearStuff from '#lib/stems/components/PastYearStuff.svelte';
	import { asset } from '$app/paths';

	// The 2026 papers are on this site; the older ones are on the CDN.
	// @ts-expect-error -- this is a folder, and asset()'s types only know files
	const papers2026 = asset('stems/past-papers');
</script>

<div class="mt-5 flex w-full flex-col">
	<div class="max-w-screen-lg bg-brick mx-auto w-full">
		<div
			class="bg-brick/40 p-6 py-10 font-heading text-7xl font-semibold md:text-8xl w-full text-center"
		>
			Resources
		</div>
	</div>
	<PastYearStuff
		year={'2026'}
		folder={papers2026}
		physics={['A', 'B']}
		maths={['A', 'B', 'C']}
		cs={['A', 'B']}
	/>
	<PastYearStuff
		year={'2025-Solutions'}
		physics={['A', 'B']}
		maths={['A', 'B', 'C']}
		cs={['A', 'B']}
	/>
	<PastYearStuff year={'2025'} physics={['A', 'B']} maths={['A', 'B', 'C']} cs={['A', 'B']} />
	<PastYearStuff year={'2024'} physics={['A', 'B', 'C']} maths={['A', 'B', 'C']} cs={['A', 'B']} />
	<PastYearStuff
		year={'2023'}
		physics={['A', 'B', 'C']}
		maths={['A', 'A(2)', 'B', 'B(2)', 'C']}
		cs={['A', 'B']}
	/>
	<PastYearStuff year={'2021'} physics={['A', 'B', 'C']} maths={['A', 'B', 'C']} cs={['A', 'B']} />
	<PastYearStuff year={'2020'} physics={['A', 'B']} maths={['A', 'B']} cs={['A', 'B']} />
</div>
