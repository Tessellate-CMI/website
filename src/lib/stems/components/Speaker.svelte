<script>
	export let name = 'Speaker';
	export let image = 'default.png';
	export let university = 'University';
	export let link = '/stems';
</script>

<!-- The picture keeps its size and the caption grows with its text (the
     original split a fixed height 77/23, which long names or large text
     overflowed); the cards in a row stretch to the tallest. -->
<a
	href={link}
	target="_blank"
	class="group border-black bg-white text-black lg:w-[13rem] flex w-[10.4rem] cursor-pointer flex-col border-2"
>
	<div class="bg-white lg:h-[13rem] flex h-[11.5rem] w-full flex-none items-center justify-center">
		<div
			style="background-image: url({'https://cdn.tessellate.cmi.ac.in/assets/PastSpeakers/speakers/' +
				image})"
			class="bg-gray-100 h-full w-full bg-cover bg-center bg-no-repeat"
		></div>
	</div>

	<div
		class="border-black ease-in-out group-hover:border-sea-green group-hover:bg-sea-green group-hover:text-white px-1 pb-2 pt-1 sm:px-2 md:pt-2 min-h-[3.75rem] flex-1 border-t-2 transition-colors duration-300"
	>
		<p class="text-base font-semibold leading-tight">{name}</p>
		<p class="mt-0.5 text-xs leading-tight">{university}</p>
	</div>
</a>
