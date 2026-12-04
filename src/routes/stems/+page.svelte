<script>
	import SpeakerPanel from '#lib/stems/components/SpeakerPanel.svelte';
	import { asset } from '$app/paths';
</script>

<div
	class="bg-stems-hero-phone md:bg-stems-hero relative flex h-screen w-full items-center justify-center"
	style="background-size:cover"
>
	<div class="flex w-full flex-col items-center justify-center">
		<img
			src={asset('stems/logos/STEMS-black-bold-bordered-2.svg')}
			alt="STEMS Logo"
			class="my-4 mb-6 md:block lg:my-2 lg:w-1/2 hidden w-5/6"
		/>
		<img
			src={asset('stems/logos/STEMS-black-bold-bordered.svg')}
			alt="STEMS Logo"
			class="my-4 mb-6 md:hidden lg:my-2 lg:w-1/2 w-5/6"
		/>
	</div>
	<!-- Announcements, sticky element -->
	<!-- Announcements, sticky element -->
	<div
		class="bottom-0 md:h-[20%] absolute flex h-[25%] w-full"
		style="background: linear-gradient( #ffffffe6 15%, rgba(255,255,255,40) 100%);"
	>
		<div class="max-w-screen-lg p-5 mx-auto flex w-full justify-center">
			<div class="flex flex-col">
				<p
					class="mt-1 font-heading text-xl font-medium md:mt-3 md:text-3xl text-red-500 text-center"
				>
					Registrations for STEMS 2027 open soon
				</p>
				<a
					href="https://www.instagram.com/tessellate_cmi/"
					target="_blank"
					rel="noopener"
					class="my-2 px-6 py-2 text-lg font-bold hover:bg-black hover:text-white md:text-xl text-center underline underline-offset-4 transition duration-300"
				>
					Follow us to hear first</a
				>
			</div>
		</div>
	</div>
</div>

<div class="mt-10 flex w-full">
	<div class="max-w-screen-lg mx-auto w-full">
		<!-- About -->
		<div class="lg:flex-row flex flex-col">
			<div
				class="bg-sea-green px-4 py-4 font-heading text-6xl font-semibold text-white lg:w-1/3 lg:text-7xl flex w-full items-center justify-center"
			>
				About
			</div>
			<!-- Fix spacing -->
			<div
				class=" bg-pista/10 p-6 md:text-lg lg:min-h-[40vh] lg:w-2/3 flex w-full flex-col justify-center"
			>
				STEMS (Scholastic Test of Excellence in Mathematical Sciences) is an annual
				first-of-its-kind open resource examination conducted for students from 8th grade to
				undergraduates across India. <span class="mb-4" />The exam will be held in Mathematics,
				Physics and (theoretical) Computer Science in March. The relaxed duration of the exam and
				original conceptual questions promote academic creativity over rote learning and research
				interest, increasing the interest and awareness of mathematical sciences amongst the
				students.
			</div>
		</div>

		<div class="mt-2 lg:flex-row flex flex-col-reverse">
			<div
				class=" bg-pista/10 p-6 md:text-lg lg:min-h-[40vh] lg:w-2/3 flex w-full flex-col justify-center"
			>
				About 35-40 of the best scorers across the three disciplines of STEMS will be selected for a
				3-day, fully-funded camp at CMI. Past students selected for this camp include various
				medalists at the IMO, IOI and few of the brightest school and college students across India.
			</div>
			<div
				class="bg-sea-green py-4 font-heading text-6xl font-semibold text-white lg:w-1/3 lg:px-4 lg:py-0 lg:text-7xl flex w-full items-center justify-center"
			>
				<div class="text-center">STEMS <br class="md:hidden" />Camp</div>
			</div>
		</div>
	</div>
</div>

<div class="mt-16 flex w-full">
	<div class="max-w-screen-lg lg:grid-cols-2 mx-auto grid w-full grid-cols-1 text-center">
		<!-- Details -->
		<div class=" bg-butterscotch/30">
			<div class="bg-butterscotch p-6 font-heading text-6xl font-semibold lg:text-7xl">Details</div>
			<div class="p-6 px-8 text-lg">
				STEMS 2027 will be held <span class="font-semibold">offline</span>, with tentative dates in
				the <span class="font-semibold">second or third week of March</span>. The papers will be in
				Mathematics, Computer Science, and Physics. The list of centres will be released soon, and
				will dynamically change based on registrations. Top 35-40 performers will be invited to CMI
				to attend a sponsored residential camp with guest lectures by leading experts.
			</div>
		</div>
		<!-- Resources -->
		<div class=" bg-brick/30">
			<div class="bg-brick p-6 px-8 font-heading text-6xl font-semibold lg:text-7xl">Resources</div>
			<div class="p-6 px-8 text-lg">
				The question papers from the previous editions of STEMS and sample papers can be found on
				the resources page.
			</div>
			<div class="py-6 flex">
				<a
					href="resources"
					class="border-black px-6 py-3 text-xl font-medium hover:border-brick hover:bg-brick lg:hidden m-auto border-2 transition-all duration-300"
					>Resources</a
				>
			</div>
		</div>

		<!-- Beside the Resources button, so the two columns stay the same height. -->
		<div class="bg-butterscotch/30 lg:block hidden"></div>
		<div class="bg-brick/30 py-6 lg:flex hidden">
			<a
				href="resources"
				class="border-black px-6 py-3 text-xl font-medium hover:border-brick hover:bg-brick hover:text-white lg:block m-auto hidden border-2 transition-all duration-300"
				>Resources</a
			>
		</div>
	</div>
</div>

<SpeakerPanel></SpeakerPanel>

<style>
	:global(html) {
		scroll-behavior: smooth;
	}
</style>
