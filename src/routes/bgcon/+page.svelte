<script lang="ts">
	// BGCon's rulebook, shown with pdf.js (the library under Firefox's PDF
	// viewer) and our own controls. There is no download or print button,
	// and nothing links to the PDF file itself.
	//
	// It is read like the real thing: the book lies open on a game table's
	// green felt, a spread at a time (the cover alone, then pages 2 and 3,
	// 4 and 5, ...), with the spine's shadow down the middle. The controls
	// are parchment and gold, in the booklet's own colours. A phone shows
	// one page at a time and turns it with a swipe.
	//
	// pdf.js is large, so it is loaded only here, once the page is open.
	// The booklet lives in static/bgcon/booklet.pdf and is kept out of git:
	// the repository is public.
	//
	// This page is outside the fest site's 3D world, like STEMS. Links out of
	// it reload the page, so this page's stylesheet doesn't stay behind.
	import { onMount } from 'svelte';
	import { asset, resolve } from '$app/paths';
	import type { PDFViewer, EventBus } from 'pdfjs-dist/web/pdf_viewer.mjs';

	const bookletUrl = asset('bgcon/booklet.pdf');

	// Narrower than this, one page at a time; wider, two.
	const phoneWidth = 880;

	// The room kept clear round the book, in CSS pixels: above it for the
	// title and the top plates, below it for the page plaque, at the sides
	// for the turning arrows.
	const wideRoom = { top: 84, bottom: 96, side: 96 };
	const phoneRoom = { top: 68, bottom: 84, side: 14 };
	let room = wideRoom;

	// pdf.js's names for its layouts (ScrollMode.PAGE: one page or spread
	// at a time; SpreadMode.EVEN: pages side by side, the first alone, as
	// in a book; SpreadMode.NONE: one page).
	const scrollOneAtATime = 3;
	const spreadsFromPageTwo = 2;
	const singlePages = 0;

	// The scrolling box and the page column pdf.js draws into, and the
	// search field.
	let scrollBox: HTMLDivElement;
	let pageColumn: HTMLDivElement;
	let searchBox: HTMLInputElement | undefined = $state();

	let viewer: PDFViewer | null = null;
	let eventBus: EventBus | null = null;

	// What the page shows.
	let loading = $state(true);
	let loadedPercent = $state(0);
	let failed = $state(false);
	let pageCount = $state(0);
	let pageNumber = $state(1);
	let twoPages = $state(true);
	let zoomPercent = $state(100);
	// True while the book fits the window; false once zoomed by hand.
	let fitted = $state(true);
	let searching = $state(false);
	let searchText = $state('');
	let searchResult = $state('');

	// The pages in view: on a spread the even page is on the left, so
	// page 3 shows as "2–3"; the cover and an odd last page stand alone.
	let leftPage = $derived(
		twoPages && pageNumber > 1 && pageNumber % 2 === 1 ? pageNumber - 1 : pageNumber
	);
	let lastPageInView = $derived(
		twoPages && leftPage > 1 ? Math.min(leftPage + 1, pageCount) : leftPage
	);
	let pagesInView = $derived(
		lastPageInView > leftPage ? `Pages ${leftPage}–${lastPageInView}` : `Page ${leftPage}`
	);

	// The PDF and the download of it, and its page size at 100% in CSS
	// pixels. Every page of the booklet is the same size.
	let pdfDocument: import('pdfjs-dist').PDFDocumentProxy | null = null;
	let loadingTask: import('pdfjs-dist').PDFDocumentLoadingTask | null = null;
	let pageWidth = 0;
	let pageHeight = 0;

	onMount(() => {
		const stopEverything = new AbortController();
		openBooklet(stopEverything.signal);
		return () => {
			stopEverything.abort();
			loadingTask?.destroy();
		};
	});

	async function openBooklet(signal: AbortSignal) {
		try {
			const pdfjs = await import('pdfjs-dist');
			const workerUrl = (await import('pdfjs-dist/build/pdf.worker.min.mjs?url')).default;
			pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;

			// The viewer part of pdf.js finds the library through this global.
			(globalThis as unknown as { pdfjsLib: typeof pdfjs }).pdfjsLib = pdfjs;
			const viewerLib = await import('pdfjs-dist/web/pdf_viewer.mjs');
			await import('pdfjs-dist/web/pdf_viewer.css');

			eventBus = new viewerLib.EventBus();
			const linkService = new viewerLib.PDFLinkService({
				eventBus,
				externalLinkTarget: viewerLib.LinkTarget.BLANK
			});
			const findController = new viewerLib.PDFFindController({ eventBus, linkService });

			viewer = new viewerLib.PDFViewer({
				container: scrollBox,
				viewer: pageColumn,
				eventBus,
				linkService,
				findController,
				removePageBorders: true
			});
			linkService.setViewer(viewer);

			eventBus.on('pagesinit', () => {
				viewer!.scrollMode = scrollOneAtATime;
				chooseLayout();
				fitBook();
			});
			eventBus.on('pagechanging', (event: { pageNumber: number }) => {
				pageNumber = event.pageNumber;
				// A spread may be a page wider or narrower than the last one
				// (the cover stands alone), so it is centred again.
				centreBook();
			});
			eventBus.on('scalechanging', (event: { scale: number }) => {
				zoomPercent = Math.round(event.scale * 100);
			});
			eventBus.on(
				'updatefindmatchescount',
				(event: { matchesCount: { current: number; total: number } }) => {
					showSearchCount(event.matchesCount);
				}
			);
			eventBus.on(
				'updatefindcontrolstate',
				(event: { state: number; matchesCount: { current: number; total: number } }) => {
					// 1 is "not found" in pdf.js's FindState.
					if (event.state === 1) searchResult = 'None';
					else showSearchCount(event.matchesCount);
				}
			);

			loadingTask = pdfjs.getDocument({ url: bookletUrl });
			loadingTask.onProgress = (progress: { loaded: number; total: number }) => {
				if (progress.total) loadedPercent = Math.round((100 * progress.loaded) / progress.total);
			};
			pdfDocument = await loadingTask.promise;
			if (signal.aborted) return;
			// pdf.js's 100% is 96 CSS pixels to a PDF's 72-point inch.
			const firstPage = (await pdfDocument.getPage(1)).getViewport({ scale: 96 / 72 });
			pageWidth = firstPage.width;
			pageHeight = firstPage.height;

			viewer.setDocument(pdfDocument);
			linkService.setDocument(pdfDocument);
			pageCount = pdfDocument.numPages;
			loading = false;

			listenForPinches(pdfjs.TouchManager, signal);
			listenForSwipes(signal);
			scrollBox.addEventListener('wheel', zoomOnCtrlWheel, { passive: false, signal });
			keepFitWhenResized(signal);
		} catch (error) {
			console.error(error);
			failed = true;
			loading = false;
		}
	}

	// Two pages side by side on a wide screen, one on a phone.
	function chooseLayout() {
		if (!viewer) return;
		twoPages = window.innerWidth >= phoneWidth;
		room = twoPages ? wideRoom : phoneRoom;
		viewer.spreadMode = twoPages ? spreadsFromPageTwo : singlePages;
	}

	// Zooms so a whole spread (or, on a phone, a whole page) fits between
	// the plates. The cover is fitted as half a spread, so the book keeps
	// one size as it opens.
	function fitBook() {
		if (!viewer || !pageWidth) return;
		const bookWidth = twoPages ? 2 * pageWidth : pageWidth;
		// clientWidth, not offsetWidth: it leaves out the scrollbar's room.
		const widthScale = (scrollBox.clientWidth - 2 * room.side) / bookWidth;
		const heightScale = (scrollBox.offsetHeight - room.top - room.bottom) / pageHeight;
		viewer.currentScale = Math.min(widthScale, heightScale);
		fitted = true;
		centreBook();
	}

	// Puts the book in the middle of the room between the plates (or just
	// under the top plates, once it is zoomed taller than that).
	function centreBook() {
		const spread = pageColumn.firstElementChild as HTMLElement | null;
		if (!spread) return;
		const spare = scrollBox.offsetHeight - room.top - room.bottom - spread.offsetHeight;
		pageColumn.style.paddingTop = `${room.top + Math.max(0, spare / 2)}px`;
		pageColumn.style.paddingBottom = `${room.bottom}px`;
	}

	// When the window changes size, the layout is chosen again and a fitted
	// book is fitted again (a hand-picked zoom stays).
	function keepFitWhenResized(signal: AbortSignal) {
		const observer = new ResizeObserver(() => {
			chooseLayout();
			if (fitted) fitBook();
			else centreBook();
		});
		observer.observe(scrollBox);
		signal.addEventListener('abort', () => observer.disconnect());
	}

	function previousPage() {
		viewer?.previousPage();
	}
	function nextPage() {
		viewer?.nextPage();
	}

	function zoomIn() {
		fitted = false;
		viewer?.increaseScale();
	}
	function zoomOut() {
		fitted = false;
		viewer?.decreaseScale();
	}
	function zoomToFit() {
		fitBook();
	}

	// Two fingers on a phone zoom around the point between them.
	function listenForPinches(
		TouchManager: typeof import('pdfjs-dist').TouchManager,
		signal: AbortSignal
	) {
		new TouchManager({
			container: scrollBox,
			signal,
			onPinching: (
				origin: [number, number],
				previousDistance: number,
				distance: number,
				panX: number,
				panY: number
			) => {
				fitted = false;
				viewer?.updateScale({
					scaleFactor: distance / previousDistance,
					origin,
					pan: [panX, panY],
					drawingDelay: 300
				});
			}
		});
	}

	// One finger swiped sideways turns the page, as long as the page is not
	// zoomed in (then a swipe moves round the page instead).
	function listenForSwipes(signal: AbortSignal) {
		let startX = 0;
		let startY = 0;
		scrollBox.addEventListener(
			'touchstart',
			(event) => {
				startX = event.touches[0].clientX;
				startY = event.touches[0].clientY;
			},
			{ passive: true, signal }
		);
		scrollBox.addEventListener(
			'touchend',
			(event) => {
				if (!fitted || event.touches.length > 0) return;
				const movedX = event.changedTouches[0].clientX - startX;
				const movedY = event.changedTouches[0].clientY - startY;
				if (Math.abs(movedX) < 50 || Math.abs(movedY) > Math.abs(movedX)) return;
				if (movedX < 0) nextPage();
				else previousPage();
			},
			{ passive: true, signal }
		);
	}

	// Ctrl (or ⌘) and the scroll wheel zoom the book, not the whole page.
	function zoomOnCtrlWheel(event: WheelEvent) {
		if (!viewer || !(event.ctrlKey || event.metaKey)) return;
		event.preventDefault();
		fitted = false;
		viewer.updateScale({
			scaleFactor: Math.exp(-event.deltaY / 300),
			origin: [event.clientX, event.clientY],
			drawingDelay: 300
		});
	}

	function showSearchCount(matchesCount: { current: number; total: number }) {
		if (!searchText) searchResult = '';
		else if (matchesCount.total === 0) searchResult = 'None';
		else searchResult = `${matchesCount.current} of ${matchesCount.total}`;
	}
	function search(findPrevious = false, again = false) {
		if (!eventBus) return;
		if (!searchText) searchResult = '';
		eventBus.dispatch('find', {
			source: null,
			type: again ? 'again' : '',
			query: searchText,
			caseSensitive: false,
			entireWord: false,
			highlightAll: true,
			findPrevious,
			matchDiacritics: false
		});
	}
	async function openSearch() {
		searching = true;
		// Wait for the field to be drawn before putting the cursor in it.
		await Promise.resolve();
		searchBox?.focus();
		searchBox?.select();
	}
	function closeSearch() {
		searching = false;
		searchText = '';
		search();
	}
	function onSearchKey(event: KeyboardEvent) {
		if (event.key === 'Enter') {
			event.preventDefault();
			search(event.shiftKey, true);
		}
		if (event.key === 'Escape') closeSearch();
	}

	function toggleFullScreen() {
		if (document.fullscreenElement) document.exitFullscreen();
		else document.documentElement.requestFullscreen();
	}

	function onKeyDown(event: KeyboardEvent) {
		const typing = event.target instanceof HTMLInputElement;
		const command = event.ctrlKey || event.metaKey;

		// The browser's own find only sees pages already drawn; use ours.
		if (command && event.key === 'f') {
			event.preventDefault();
			openSearch();
			return;
		}
		if (command && (event.key === '=' || event.key === '+')) {
			event.preventDefault();
			zoomIn();
			return;
		}
		if (command && event.key === '-') {
			event.preventDefault();
			zoomOut();
			return;
		}
		if (typing || command) return;
		if (event.key === 'ArrowLeft' || event.key === 'PageUp') previousPage();
		if (event.key === 'ArrowRight' || event.key === 'PageDown') nextPage();
	}
</script>

<svelte:window onkeydown={onKeyDown} />

<svelte:head>
	<title>BGCon rulebook · Tessellate</title>
	<link rel="icon" type="image/png" href={asset('favicon.png')} />
</svelte:head>

<!-- The plates' icons: 16 by 16, drawn in lines. -->
{#snippet icon(name: string)}
	<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
		{#if name === 'back'}
			<path d="M14 8H2M7 3 2 8l5 5" />
		{:else if name === 'previous'}
			<path d="M10 2 4 8l6 6" />
		{:else if name === 'next'}
			<path d="m6 2 6 6-6 6" />
		{:else if name === 'up'}
			<path d="m3 10 5-5 5 5" />
		{:else if name === 'down'}
			<path d="m3 6 5 5 5-5" />
		{:else if name === 'close'}
			<path d="m3 3 10 10M13 3 3 13" />
		{:else if name === 'minus'}
			<path d="M3 8h10" />
		{:else if name === 'plus'}
			<path d="M3 8h10M8 3v10" />
		{:else if name === 'fit'}
			<path d="M1 5V1h4M11 1h4v4M15 11v4h-4M5 15H1v-4M5 5h6v6H5z" />
		{:else if name === 'full-screen'}
			<path d="M1 5V1h4M11 1h4v4M15 11v4h-4M5 15H1v-4" />
		{:else if name === 'search'}
			<path d="M10.5 10.5 15 15" /><circle cx="6.5" cy="6.5" r="5" />
		{/if}
	</svg>
{/snippet}

<div class="table">
	<!-- pdf.js requires this box to be absolutely positioned. -->
	<div class="scroll-box" class:two-pages={twoPages} bind:this={scrollBox}>
		<div class="pdfViewer" bind:this={pageColumn}></div>
	</div>

	<!-- Top left: the way back to the fest site. -->
	<a class="plate back" href={resolve('')} data-sveltekit-reload>
		{@render icon('back')}<span>Tessellate</span>
	</a>

	<!-- Top middle: what this is. -->
	<h1 class="title">
		<span class="rule" aria-hidden="true"></span>
		CMIBGCon '27 · Rules of Play
		<span class="rule" aria-hidden="true"></span>
	</h1>

	<!-- Top right: search, zoom and full screen. -->
	<div class="tools">
		{#if searching}
			<div class="plate search" role="search">
				{@render icon('search')}
				<input
					bind:this={searchBox}
					bind:value={searchText}
					oninput={() => search()}
					onkeydown={onSearchKey}
					type="search"
					placeholder="Search the rules…"
					aria-label="Search the rules"
				/>
				<span class="search-count" aria-live="polite">{searchResult}</span>
				<button
					onclick={() => search(true, true)}
					disabled={!searchText}
					aria-label="Previous match"
					title="Previous match">{@render icon('up')}</button
				>
				<button
					onclick={() => search(false, true)}
					disabled={!searchText}
					aria-label="Next match"
					title="Next match">{@render icon('down')}</button
				>
				<button onclick={closeSearch} aria-label="Close search" title="Close search"
					>{@render icon('close')}</button
				>
			</div>
		{:else}
			<button class="plate" onclick={openSearch} aria-label="Search the rules" title="Search"
				>{@render icon('search')}</button
			>
		{/if}

		<div class="plate zoom">
			<button onclick={zoomOut} aria-label="Zoom out" title="Zoom out"
				>{@render icon('minus')}</button
			>
			<span class="zoom-value" aria-live="polite">{zoomPercent}%</span>
			<button onclick={zoomIn} aria-label="Zoom in" title="Zoom in">{@render icon('plus')}</button>
			<button
				onclick={zoomToFit}
				disabled={fitted}
				aria-label="Fit the book to the window"
				title="Fit the book to the window">{@render icon('fit')}</button
			>
		</div>

		<button
			class="plate full-screen"
			onclick={toggleFullScreen}
			aria-label="Full screen"
			title="Full screen">{@render icon('full-screen')}</button
		>
	</div>

	{#if !loading && !failed}
		<!-- In the margins: the big arrows that turn the page. -->
		<button
			class="turn turn-back"
			onclick={previousPage}
			disabled={leftPage <= 1}
			aria-label="Previous page"
		>
			<svg viewBox="0 0 24 48" aria-hidden="true"><path d="M20 4 4 24l16 20" /></svg>
		</button>
		<button
			class="turn turn-on"
			onclick={nextPage}
			disabled={lastPageInView >= pageCount}
			aria-label="Next page"
		>
			<svg viewBox="0 0 24 48" aria-hidden="true"><path d="m4 4 16 20L4 44" /></svg>
		</button>

		<!-- Bottom middle: which pages are open. -->
		<nav class="plate plaque" aria-label="Pages">
			<button onclick={previousPage} disabled={leftPage <= 1} aria-label="Previous page"
				>{@render icon('previous')}</button
			>
			<span class="pages-in-view" aria-live="polite">
				{pagesInView} <span class="of">of {pageCount}</span>
			</span>
			<button onclick={nextPage} disabled={lastPageInView >= pageCount} aria-label="Next page"
				>{@render icon('next')}</button
			>
		</nav>
	{/if}

	<!-- Opening: a gold hairline filling as the book loads. -->
	{#if loading}
		<div class="status">
			<p>Opening the rulebook</p>
			<div class="progress"><span style:transform="scaleX({loadedPercent / 100})"></span></div>
		</div>
	{/if}
	{#if failed}
		<div class="status">
			<p class="plate message">The rulebook couldn't be opened. Try reloading the page.</p>
		</div>
	{/if}
</div>

<style>
	:global(html),
	:global(body) {
		margin: 0;
		height: 100%;
		overflow: hidden;
		background: #15291f;
	}

	/* Printing shows nothing: the rulebook is for reading here. */
	@media print {
		:global(body) {
			display: none;
		}
	}

	/* The booklet's colours: leather, parchment and gold, on green felt. */
	.table {
		--felt: #1f3d30;
		--felt-dark: #0f2018;
		--parchment: #f2e6c9;
		--parchment-deep: #e6d3a8;
		--brown: #3b2716;
		--gold: #c9a44c;
		--gold-dark: #8c6b2a;
		--serif: 'Iowan Old Style', 'Palatino Linotype', Palatino, 'Book Antiqua', Georgia, serif;
		--plate: 2.5rem;
		--edge: 1.25rem;

		position: fixed;
		inset: 0;
		overflow: hidden;
		color: var(--parchment);
		font-family: var(--serif);
		/* Felt: a fine grain over green, darker towards the edges. */
		background:
			url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='180' height='180'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.85' numOctaves='3' stitchTiles='stitch'/%3E%3CfeColorMatrix values='0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 .55 0'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)' opacity='.5'/%3E%3C/svg%3E"),
			radial-gradient(ellipse at 50% 45%, var(--felt) 35%, var(--felt-dark) 100%);
	}

	/* --- The book. --- */

	.scroll-box {
		position: absolute;
		inset: 0;
		overflow: auto;
		scrollbar-width: thin;
		scrollbar-color: var(--gold-dark) transparent;
		/* Room for the scrollbar on both sides, so the book stays centred. */
		scrollbar-gutter: stable both-edges;
	}

	/* A spread: two pages meeting at the spine, lying on the felt. */
	.scroll-box :global(.pdfViewer .spread) {
		display: flex;
		justify-content: center;
		width: fit-content;
		margin: 0 auto;
		box-shadow:
			0 2px 3px rgb(0 0 0 / 0.35),
			0 18px 40px rgb(0 0 0 / 0.45);
	}
	/* Until pdf.js has drawn a page, it shows as plain parchment, not white. */
	.scroll-box :global(.pdfViewer .spread .page),
	.scroll-box :global(.pdfViewer .page) {
		margin: 0 auto;
		background-color: #dcc595;
	}
	/* One page alone (a phone, or the cover): it gets the shadow itself. */
	.scroll-box:not(.two-pages) :global(.pdfViewer > .page),
	.scroll-box :global(.pdfViewer .spread .page:only-child) {
		box-shadow:
			0 2px 3px rgb(0 0 0 / 0.35),
			0 18px 40px rgb(0 0 0 / 0.45);
	}
	/* The spine: each page darkens towards the fold. */
	.scroll-box :global(.spread .page:first-child:not(:only-child)::after),
	.scroll-box :global(.spread .page:last-child:not(:only-child)::after) {
		content: '';
		position: absolute;
		top: 0;
		bottom: 0;
		width: 9%;
		pointer-events: none;
		z-index: 1;
	}
	.scroll-box :global(.spread .page:first-child:not(:only-child)::after) {
		right: 0;
		background: linear-gradient(to left, rgb(40 20 5 / 0.45), rgb(40 20 5 / 0.12) 35%, transparent);
	}
	.scroll-box :global(.spread .page:last-child:not(:only-child)::after) {
		left: 0;
		background: linear-gradient(
			to right,
			rgb(40 20 5 / 0.45),
			rgb(40 20 5 / 0.12) 35%,
			transparent
		);
	}

	/* --- Plates: parchment, edged with a double gold rule. --- */

	.plate {
		display: flex;
		align-items: center;
		height: var(--plate);
		background: var(--parchment);
		color: var(--brown);
		border: 1px solid var(--gold-dark);
		box-shadow:
			inset 0 0 0 2px var(--parchment),
			inset 0 0 0 3px rgb(140 107 42 / 0.55),
			0 4px 12px rgb(0 0 0 / 0.35);
	}
	.plate button,
	button.plate {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		width: calc(var(--plate) - 2px);
		height: 100%;
		margin: 0;
		padding: 0;
		border: none;
		border-radius: 0;
		background: none;
		color: inherit;
		font: inherit;
		cursor: pointer;
		transition: background 0.2s;
	}
	button.plate {
		width: var(--plate);
		height: var(--plate);
		border: 1px solid var(--gold-dark);
		background: var(--parchment);
		color: var(--brown);
	}
	.plate button:hover:not(:disabled),
	button.plate:hover {
		background: var(--parchment-deep);
	}
	.plate button:disabled {
		color: rgb(59 39 22 / 0.28);
		cursor: default;
	}
	svg {
		display: block;
		fill: none;
		stroke: currentColor;
		stroke-width: 1.5;
		stroke-linecap: round;
		stroke-linejoin: round;
	}
	button:focus-visible,
	a:focus-visible,
	input:focus-visible {
		outline: 2px solid var(--gold);
		outline-offset: 3px;
	}

	.back {
		position: absolute;
		top: var(--edge);
		left: var(--edge);
		z-index: 2;
		gap: 0.55rem;
		padding: 0 1rem 0 0.85rem;
		font-variant: small-caps;
		font-size: 1rem;
		letter-spacing: 0.08em;
		text-decoration: none;
		transition: background 0.2s;
	}
	.back:hover {
		background: var(--parchment-deep);
	}

	/* The title, in gold on the felt, between two hairlines. */
	.title {
		position: absolute;
		top: var(--edge);
		left: 50%;
		z-index: 1;
		display: flex;
		align-items: center;
		gap: 0.9rem;
		height: var(--plate);
		margin: 0;
		transform: translateX(-50%);
		color: var(--gold);
		font-size: 0.95rem;
		font-weight: 400;
		font-variant: small-caps;
		letter-spacing: 0.22em;
		white-space: nowrap;
		pointer-events: none;
	}
	.title .rule {
		display: block;
		width: 2.5rem;
		height: 1px;
		background: linear-gradient(to right, transparent, var(--gold));
	}
	.title .rule:last-child {
		background: linear-gradient(to left, transparent, var(--gold));
	}

	.tools {
		position: absolute;
		top: var(--edge);
		right: var(--edge);
		z-index: 2;
		display: flex;
		gap: 0.6rem;
	}
	.zoom-value {
		min-width: 3.4rem;
		text-align: center;
		font-variant-numeric: tabular-nums;
		font-size: 0.9rem;
	}

	.search {
		gap: 0.2rem;
		padding-left: 0.8rem;
	}
	.search input {
		width: 13rem;
		height: 100%;
		margin: 0 0 0 0.4rem;
		padding: 0;
		border: none;
		outline: none;
		background: none;
		color: inherit;
		font: inherit;
		font-size: 1rem;
	}
	.search input::placeholder {
		color: rgb(59 39 22 / 0.5);
		font-style: italic;
	}
	.search input::-webkit-search-cancel-button {
		display: none;
	}
	.search-count {
		min-width: 4rem;
		padding-right: 0.3rem;
		text-align: right;
		font-size: 0.85rem;
		font-style: italic;
		color: rgb(59 39 22 / 0.7);
		white-space: nowrap;
	}

	/* --- Turning the page. --- */

	/* The big arrows: tall strips down each side, the arrow gold on the felt. */
	.turn {
		position: absolute;
		top: 50%;
		z-index: 1;
		display: grid;
		place-items: center;
		width: 4.5rem;
		height: 12rem;
		margin-top: -6rem;
		padding: 0;
		border: none;
		background: none;
		color: var(--gold);
		cursor: pointer;
		opacity: 0.75;
		transition:
			opacity 0.2s,
			transform 0.2s;
	}
	.turn svg {
		width: 1.4rem;
		height: 2.8rem;
		stroke-width: 2;
	}
	.turn-back {
		left: 0.75rem;
	}
	.turn-on {
		right: 0.75rem;
	}
	.turn:hover:not(:disabled) {
		opacity: 1;
	}
	.turn-back:hover:not(:disabled) {
		transform: translateX(-3px);
	}
	.turn-on:hover:not(:disabled) {
		transform: translateX(3px);
	}
	.turn:disabled {
		opacity: 0.15;
		cursor: default;
	}

	.plaque {
		position: absolute;
		bottom: var(--edge);
		left: 50%;
		z-index: 2;
		transform: translateX(-50%);
		height: 2.75rem;
	}
	.plaque button {
		width: 2.75rem;
	}
	.pages-in-view {
		min-width: 9.5rem;
		padding: 0 0.5rem;
		text-align: center;
		font-variant: small-caps;
		font-size: 1.05rem;
		letter-spacing: 0.06em;
		white-space: nowrap;
	}
	.of {
		font-style: italic;
		font-variant: normal;
		letter-spacing: 0;
		color: rgb(59 39 22 / 0.65);
	}

	/* --- Opening and failure. --- */

	.status {
		position: absolute;
		inset: 0;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 1rem;
		pointer-events: none;
	}
	.status p {
		margin: 0;
		color: var(--gold);
		font-variant: small-caps;
		letter-spacing: 0.2em;
	}
	.progress {
		width: min(160px, 40vw);
		height: 1px;
		background: rgb(201 164 76 / 0.25);
	}
	.progress span {
		display: block;
		height: 100%;
		background: var(--gold);
		transform-origin: left;
		transition: transform 0.4s ease-out;
	}
	.status .message {
		height: auto;
		padding: 1rem 1.25rem;
		color: var(--brown);
		font-variant: normal;
		letter-spacing: 0;
	}

	/* --- The title steps aside for an open search, and on narrower
	   screens goes before it meets the plates. --- */

	.table:has(.search) .title {
		display: none;
	}
	@media (max-width: 1240px) {
		.title {
			display: none;
		}
	}

	/* --- Phones: one page at a time, turned by swiping or the plaque's
	   arrows. Zooming is by pinching, and iPhones don't let a page go full
	   screen, so those plates go, and so do the arrows in the margins. An
	   open search takes the whole top row. --- */

	@media (max-width: 880px) {
		.table {
			--edge: 0.75rem;
		}
		.tools .zoom,
		.tools .full-screen,
		.turn {
			display: none;
		}
		.tools:has(.search) {
			left: var(--edge);
		}
		.search {
			flex: 1;
			min-width: 0;
		}
		.search input {
			flex: 1;
			width: auto;
			min-width: 0;
		}
		.search-count {
			min-width: 0;
		}
		.table:has(.search) .back {
			display: none;
		}
	}
</style>
