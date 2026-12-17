<script>
	export let year = '2024';
	// Where the PDFs live. Older years are on the CDN; newer ones can be served from static/.
	export let folder = 'https://cdn.tessellate.cmi.ac.in/stems/PastPapers';
	/**
	 * @type {string[]}
	 */
	export let maths = [];
	/**
	 * @type {string[]}
	 */
	export let physics = [];
	/**
	 * @type {string[]}
	 */
	export let cs = [];
</script>

<div class="mt-5 max-w-screen-lg mx-auto w-full">
	<div class="my-10 font-heading text-5xl font-medium w-full text-center">
		STEMS {year.replace(/-/g, ' ')}
	</div>
	<div class="my-12 text-xl md:grid-cols-3 grid grid-cols-1 text-center">
		<div class="mb-10 border-black px-8 md:mb-0 md:border-r-2">
			<div class="mb-4 font-heading text-3xl font-medium">Mathematics</div>
			<ul class="space-y-1">
				{#each maths as category}
					<li>
						<a
							class="underline underline-offset-4 hover:no-underline"
							target="_blank"
							href="{folder}/STEMS{year}-Maths-Category{category}.pdf">Category {category}</a
						>
					</li>
				{/each}
			</ul>
		</div>
		<div class="mb-10 border-black px-8 md:mb-0 md:border-r-2">
			<div class="mb-4 font-heading text-3xl font-medium">Physics</div>
			<ul class="space-y-1">
				{#each physics as category}
					<li>
						<a
							class="underline underline-offset-4 hover:no-underline"
							target="_blank"
							href="{folder}/STEMS{year}-Physics-Category{category}.pdf">Category {category}</a
						>
					</li>
				{/each}
			</ul>
		</div>
		<div class="mb-5 px-8 md:mb-0">
			<div class="mb-4 font-heading text-3xl font-medium">Computer Science</div>
			<ul class="space-y-1">
				{#each cs as category}
					<li>
						<a
							class="underline underline-offset-4 hover:no-underline"
							target="_blank"
							href="{folder}/STEMS{year}-CS-Category{category}.pdf">Category {category}</a
						>
					</li>
				{/each}
			</ul>
		</div>
	</div>
</div>
