<script lang="ts">
	// BGCon's booklet, shown with pdf.js (the library under Firefox's PDF
	// viewer) and our own controls. There is no download or print button,
	// and nothing links to the PDF file itself.
	//
	// It looks like the rest of the site: the room's aqua with the logo
	// tessellated faintly over it (the loading screen's wallpaper), each
	// page a board with an ink outline and a pink edge, and the controls on
	// small white plates floating over it. The page number is split-flap
	// tiles, like the names in the menu tower.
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
	import wallpaper from '#lib/assets/loader/pattern.svg?url';

	const bookletUrl = asset('bgcon/booklet.pdf');
	const title = "CMIBGCon '27 · Rules of play";

	// Narrower than this, the page is laid out for a phone.
	const phoneWidth = 880;

	// The room kept clear round a fitted page, in CSS pixels: above it for
	// the top plates, below it for the page flipper, and at the sides.
	// The style below reads them as --room-top, --room-bottom, --room-side.
	const wideRoom = { top: 76, bottom: 92, side: 32 };
	const phoneRoom = { top: 64, bottom: 80, side: 12 };
	let room = $state(wideRoom);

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
	let zoomPercent = $state(100);
	// 'page' (the whole page fits the window), 'width' (the page's width
	// does), or '' once zoomed by hand.
	let fit = $state('');
	let searching = $state(false);
	let searchText = $state('');
	let searchResult = $state('');

	// The page number as two-digit tiles: page 3 of 8 is 03 of 08.
	let pageDigits = $derived(String(pageNumber).padStart(2, '0').split(''));
	let countDigits = $derived(String(pageCount).padStart(2, '0').split(''));

	// The PDF and the download of it, and its page size at 100% in CSS
	// pixels. Every page of the booklet is the same size.
	let pdfDocument: import('pdfjs-dist').PDFDocumentProxy | null = null;
	let loadingTask: import('pdfjs-dist').PDFDocumentLoadingTask | null = null;
	let pageWidth = 0;
	let pageHeight = 0;

	onMount(() => {
		const stopEverything = new AbortController();
		room = window.innerWidth < phoneWidth ? phoneRoom : wideRoom;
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
				findController
			});
			linkService.setViewer(viewer);

			eventBus.on('pagesinit', () => {
				// A phone shows the page's full width; a wider screen the whole page.
				setFit(window.innerWidth < phoneWidth ? 'width' : 'page');
				showPage(1);
			});
			eventBus.on('pagechanging', (event: { pageNumber: number }) => {
				pageNumber = event.pageNumber;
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
			scrollBox.addEventListener('wheel', zoomOnCtrlWheel, { passive: false, signal });
			keepFitWhenResized(signal);
		} catch (error) {
			console.error(error);
			failed = true;
			loading = false;
		}
	}

	// When the window changes size, a fitted page is fitted again (a
	// hand-picked zoom stays).
	function keepFitWhenResized(signal: AbortSignal) {
		const observer = new ResizeObserver(() => {
			room = window.innerWidth < phoneWidth ? phoneRoom : wideRoom;
			if (!fit) return;
			setFit(fit);
			showPage(pageNumber);
		});
		observer.observe(scrollBox);
		signal.addEventListener('abort', () => observer.disconnect());
	}

	// Zooms so the whole page ('page') or its width ('width') fits between
	// the plates. (pdf.js's own fitting knows nothing of them.)
	function setFit(value: string) {
		if (!viewer || !pageWidth) return;
		// clientWidth leaves out the scrollbar's room on both sides, which is
		// always kept. offsetHeight, not clientHeight: a sideways scrollbar
		// may show for a moment while the old zoom is still on.
		const widthScale = (scrollBox.clientWidth - 2 * room.side) / pageWidth;
		const heightScale = (scrollBox.offsetHeight - room.top - room.bottom) / pageHeight;
		viewer.currentScale = value === 'page' ? Math.min(widthScale, heightScale) : widthScale;
		fit = value;
	}
	// One button: the whole page, or the page's width.
	function toggleFit() {
		setFit(fit === 'page' ? 'width' : 'page');
		showPage(pageNumber);
	}

	// Scrolls to a page: one that fits whole is centred between the plates,
	// a taller one starts just under the top plates.
	function showPage(number: number) {
		const page = pageColumn.children[number - 1] as HTMLElement | undefined;
		if (!page) return;
		const pageTop = page.offsetTop + page.clientTop;
		const spare = scrollBox.offsetHeight - room.top - room.bottom - page.clientHeight;
		scrollBox.scrollTop = pageTop - room.top - Math.max(0, spare / 2);
	}

	function goToPage(number: number) {
		if (!viewer || number < 1 || number > pageCount) return;
		showPage(number);
	}
	function previousPage() {
		goToPage(pageNumber - 1);
	}
	function nextPage() {
		goToPage(pageNumber + 1);
	}

	function zoomIn() {
		fit = '';
		viewer?.increaseScale();
	}
	function zoomOut() {
		fit = '';
		viewer?.decreaseScale();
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
				fit = '';
				viewer?.updateScale({
					scaleFactor: distance / previousDistance,
					origin,
					pan: [panX, panY],
					drawingDelay: 300
				});
			}
		});
	}

	// Ctrl (or ⌘) and the scroll wheel zoom the booklet, not the whole page.
	function zoomOnCtrlWheel(event: WheelEvent) {
		if (!viewer || !(event.ctrlKey || event.metaKey)) return;
		event.preventDefault();
		fit = '';
		viewer.updateScale({
			scaleFactor: Math.exp(-event.deltaY / 300),
			origin: [event.clientX, event.clientY],
			drawingDelay: 300
		});
	}

	function showSearchCount(matchesCount: { current: number; total: number }) {
		if (!searchText) searchResult = '';
		else if (matchesCount.total === 0) searchResult = 'None';
		else searchResult = `${matchesCount.current} / ${matchesCount.total}`;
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
		if (event.key === 'ArrowLeft') previousPage();
		if (event.key === 'ArrowRight') nextPage();
	}
</script>

<svelte:window onkeydown={onKeyDown} />

<svelte:head>
	<title>BGCon rulebook · Tessellate</title>
	<link rel="icon" type="image/png" href={asset('favicon.png')} />
</svelte:head>

<!-- The plates' icons: 16 by 16, drawn in lines like the site's ink. -->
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
		{:else if name === 'fit-width'}
			<path d="M1 8h14M4 5 1 8l3 3M12 5l3 3-3 3" />
		{:else if name === 'fit-page'}
			<path d="M4 1.5h8v13H4zM8 4v8M6 6l2-2 2 2M6 10l2 2 2-2" />
		{:else if name === 'full-screen'}
			<path d="M1 5V1h4M11 1h4v4M15 11v4h-4M5 15H1v-4" />
		{:else if name === 'search'}
			<path d="M10.5 10.5 15 15" /><circle cx="6.5" cy="6.5" r="5" />
		{/if}
	</svg>
{/snippet}

<!-- One split-flap tile: a digit cut across the middle, flipping in when
     it changes. -->
{#snippet tile(digit: string)}
	<span class="tile">
		{#key digit}<span class="tile-face">{digit}</span>{/key}
	</span>
{/snippet}

<div
	class="booklet"
	style:--wallpaper="url({wallpaper})"
	style:--room-top="{room.top}px"
	style:--room-bottom="{room.bottom}px"
	style:--room-side="{room.side}px"
>
	<div class="wallpaper" aria-hidden="true"></div>

	<!-- pdf.js requires this box to be absolutely positioned. -->
	<div class="scroll-box" bind:this={scrollBox}>
		<div class="pdfViewer" bind:this={pageColumn}></div>
	</div>

	<!-- Top left: the way back to the fest site. -->
	<a class="plate back" href={resolve('')} data-sveltekit-reload>
		{@render icon('back')}<span>Tessellate</span>
	</a>

	<!-- Top middle: what this is. -->
	<h1 class="title label">{title}</h1>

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
					placeholder="Search the booklet"
					aria-label="Search the booklet"
				/>
				<span class="search-count label" aria-live="polite">{searchResult}</span>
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
			<button class="plate" onclick={openSearch} aria-label="Search the booklet" title="Search"
				>{@render icon('search')}</button
			>
		{/if}

		<div class="plate zoom">
			<button onclick={zoomOut} aria-label="Zoom out" title="Zoom out"
				>{@render icon('minus')}</button
			>
			<span class="zoom-value label" aria-live="polite">{zoomPercent}%</span>
			<button onclick={zoomIn} aria-label="Zoom in" title="Zoom in">{@render icon('plus')}</button>
			<button
				onclick={toggleFit}
				aria-label={fit === 'page' ? 'Fit the page width' : 'Fit the whole page'}
				title={fit === 'page' ? 'Fit the page width' : 'Fit the whole page'}
				>{@render icon(fit === 'page' ? 'fit-width' : 'fit-page')}</button
			>
		</div>

		<button
			class="plate full-screen"
			onclick={toggleFullScreen}
			aria-label="Full screen"
			title="Full screen">{@render icon('full-screen')}</button
		>
	</div>

	<!-- Bottom middle: the page flipper. -->
	{#if !loading && !failed}
		<nav class="plate flipper" aria-label="Pages">
			<button
				onclick={previousPage}
				disabled={pageNumber <= 1}
				aria-label="Previous page"
				title="Previous page">{@render icon('previous')}</button
			>
			<span class="counter" aria-live="polite">
				<span class="visually-hidden">Page {pageNumber} of {pageCount}</span>
				<span class="tiles" aria-hidden="true">
					{#each pageDigits as digit, index (index)}{@render tile(digit)}{/each}
				</span>
				<span class="of label" aria-hidden="true">of</span>
				<span class="tiles small" aria-hidden="true">
					{#each countDigits as digit, index (index)}{@render tile(digit)}{/each}
				</span>
			</span>
			<button
				onclick={nextPage}
				disabled={pageNumber >= pageCount}
				aria-label="Next page"
				title="Next page">{@render icon('next')}</button
			>
		</nav>
	{/if}

	<!-- Opening: the loading screen's hairline. -->
	{#if loading}
		<div class="status">
			<p class="label">Opening the booklet</p>
			<div class="progress"><span style:transform="scaleX({loadedPercent / 100})"></span></div>
		</div>
	{/if}
	{#if failed}
		<div class="status">
			<p class="plate message">The booklet couldn't be opened. Try reloading the page.</p>
		</div>
	{/if}
</div>

<style>
	@font-face {
		font-family: 'FUNGIS';
		src: url('../../lib/assets/fonts/fungis-heavy.woff2') format('woff2');
		font-weight: 900;
		font-display: swap;
	}
	@font-face {
		font-family: 'Neue Konstant Grotesk';
		src: url('../../lib/assets/fonts/NeueKonstantGrotesk-Book.otf') format('opentype');
		font-weight: 400;
		font-display: swap;
	}

	:global(html),
	:global(body) {
		margin: 0;
		height: 100%;
		overflow: hidden;
		background: #c1efed;
	}

	/* Printing shows nothing: the booklet is for reading here. */
	@media print {
		:global(body) {
			display: none;
		}
	}

	/* The site's palette and measures (routes/layout.css). */
	.booklet {
		--ink: #1a1a1a;
		--paper: #ffffff;
		--pink: #ff8694;
		--blush: #ffe0e2;
		--aqua: #c1efed;
		--display: 'FUNGIS', 'Arial Black', system-ui, sans-serif;
		--sans: 'Neue Konstant Grotesk', system-ui, sans-serif;
		--line: 1.5px;
		--ease: cubic-bezier(0.16, 1, 0.3, 1);
		--plate: 2.5rem;
		--edge: 1.25rem;

		position: fixed;
		inset: 0;
		overflow: hidden;
		background: var(--aqua);
		color: var(--ink);
		font-family: var(--sans);
		-webkit-font-smoothing: antialiased;
	}

	/* The loading screen's wallpaper, still: texture, not picture.
	   (One voxel of it is 8px; its tile is 22.52 by 39 voxels.) */
	.wallpaper {
		position: absolute;
		inset: 0;
		background: var(--wallpaper) 0 0 / calc(8px * 22.52) calc(8px * 39) repeat;
		/* Fainter than on the loading screen: the pages are read over it. */
		opacity: 0.08;
		pointer-events: none;
	}

	.label {
		margin: 0;
		font-size: 0.72rem;
		font-weight: 400;
		letter-spacing: 0.2em;
		line-height: 1.4;
		text-transform: uppercase;
	}
	.visually-hidden {
		position: absolute;
		width: 1px;
		height: 1px;
		overflow: hidden;
		clip: rect(0 0 0 0);
		white-space: nowrap;
	}

	/* --- The pages: boards in the room. --- */

	.scroll-box {
		position: absolute;
		inset: 0;
		overflow: auto;
		scrollbar-width: thin;
		scrollbar-color: var(--ink) transparent;
		/* Room for the scrollbar on both sides, so the pages stay centred. */
		scrollbar-gutter: stable both-edges;
	}
	/* pdf.js puts a 9px clear border round each page. The column starts and
	   ends clear of the plates, and the gap between pages is wider than the
	   room above a page, so the page before never peeps out under the top
	   plates (and pdf.js counts the right page as current). */
	.scroll-box :global(.pdfViewer) {
		padding: calc(var(--room-top) - 9px) 0 calc(var(--room-bottom) - 9px);
	}
	.scroll-box :global(.pdfViewer .page) {
		margin: 0 auto calc(var(--room-top) + 8px);
	}
	.scroll-box :global(.pdfViewer .page:last-child) {
		margin-bottom: 0;
	}
	/* Each page a board: outlined in ink, with a pink edge under it. */
	.scroll-box :global(.pdfViewer .page .canvasWrapper) {
		box-shadow:
			0 0 0 var(--line) var(--ink),
			0 7px 0 var(--line) var(--pink),
			0 7px 0 calc(var(--line) * 2) var(--ink);
	}

	/* --- Plates: white, outlined in ink, ink when pressed. --- */

	.plate {
		display: flex;
		align-items: center;
		height: var(--plate);
		background: var(--paper);
		border: var(--line) solid var(--ink);
		color: var(--ink);
	}
	.plate button,
	button.plate {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		width: calc(var(--plate) - 2 * var(--line));
		height: 100%;
		margin: 0;
		padding: 0;
		border: none;
		border-radius: 0;
		background: none;
		color: inherit;
		font: inherit;
		cursor: pointer;
		transition:
			background 0.2s,
			color 0.2s;
	}
	button.plate {
		width: var(--plate);
		height: var(--plate);
		border: var(--line) solid var(--ink);
		background: var(--paper);
	}
	.plate button:hover:not(:disabled),
	button.plate:hover {
		background: var(--ink);
		color: var(--paper);
	}
	.plate button:disabled {
		color: rgb(26 26 26 / 0.25);
		cursor: default;
	}
	svg {
		display: block;
		fill: none;
		stroke: currentColor;
		stroke-width: 1.5;
		stroke-linecap: square;
	}
	button:focus-visible,
	a:focus-visible,
	input:focus-visible {
		outline: 2px solid var(--pink);
		outline-offset: 3px;
	}

	/* The way back: like the site's buttons, ink on hover. */
	.back {
		position: absolute;
		top: var(--edge);
		left: var(--edge);
		z-index: 2;
		gap: 0.6rem;
		padding: 0 1rem 0 0.8rem;
		font-size: 0.74rem;
		letter-spacing: 0.18em;
		text-transform: uppercase;
		text-decoration: none;
		transition:
			background 0.2s,
			color 0.2s;
	}
	.back:hover {
		background: var(--ink);
		color: var(--paper);
	}

	.title {
		position: absolute;
		top: var(--edge);
		left: 50%;
		z-index: 1;
		height: var(--plate);
		display: flex;
		align-items: center;
		transform: translateX(-50%);
		white-space: nowrap;
		pointer-events: none;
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
		min-width: 3.6rem;
		text-align: center;
		letter-spacing: 0.1em;
		font-variant-numeric: tabular-nums;
	}

	.search {
		gap: 0.25rem;
		padding-left: 0.75rem;
	}
	.search input {
		width: 13rem;
		height: 100%;
		margin: 0 0 0 0.35rem;
		padding: 0;
		border: none;
		outline: none;
		background: none;
		color: inherit;
		font: inherit;
		font-size: 0.95rem;
	}
	.search input::-webkit-search-cancel-button {
		display: none;
	}
	.search-count {
		min-width: 3.5rem;
		text-align: right;
		padding-right: 0.25rem;
		letter-spacing: 0.1em;
		color: rgb(26 26 26 / 0.62);
		font-variant-numeric: tabular-nums;
	}

	/* --- The page flipper: split-flap tiles between two arrows. --- */

	.flipper {
		position: absolute;
		bottom: var(--edge);
		left: 50%;
		z-index: 2;
		transform: translateX(-50%);
		height: 3.25rem;
		gap: 0.25rem;
	}
	.flipper button {
		width: 3rem;
	}
	.counter {
		display: flex;
		align-items: center;
		gap: 0.6rem;
		padding: 0 0.5rem;
	}
	.tiles {
		display: flex;
		gap: 3px;
	}
	.tile {
		position: relative;
		display: grid;
		place-items: center;
		width: 1.65rem;
		height: 2.25rem;
		overflow: hidden;
		background: var(--ink);
		color: var(--paper);
		font-family: var(--display);
		font-weight: 900;
		font-size: 1.45rem;
		line-height: 1;
		perspective: 120px;
	}
	/* The cut across the middle of a split-flap tile. */
	.tile::after {
		content: '';
		position: absolute;
		left: 0;
		right: 0;
		top: 50%;
		height: 1px;
		background: rgb(255 255 255 / 0.35);
	}
	.tile-face {
		display: block;
		padding-top: 0.12em;
		animation: flap 0.35s var(--ease);
	}
	@keyframes flap {
		from {
			transform: rotateX(-90deg);
		}
	}
	.tiles.small .tile {
		width: 1.2rem;
		height: 1.65rem;
		font-size: 1.05rem;
		background: var(--paper);
		color: var(--ink);
		box-shadow: inset 0 0 0 var(--line) var(--ink);
	}
	.tiles.small .tile::after {
		background: rgb(26 26 26 / 0.3);
	}
	.of {
		letter-spacing: 0.14em;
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
	.progress {
		width: min(140px, 40vw);
		height: var(--line);
		background: rgb(26 26 26 / 0.18);
	}
	.progress span {
		display: block;
		height: 100%;
		background: var(--ink);
		transform-origin: left;
		transition: transform 0.5s var(--ease);
	}
	.message {
		height: auto;
		margin: 0;
		padding: 1rem 1.25rem;
	}

	/* --- The title steps aside for an open search, and on narrower
	   screens goes before it meets the plates. --- */

	.booklet:has(.search) .title {
		display: none;
	}
	@media (max-width: 1180px) {
		.title {
			display: none;
		}
	}

	/* --- Phones: back and search at the top, the flipper at the bottom.
	   Zooming is by pinching, and iPhones don't let a page go full screen,
	   so those plates go. An open search takes the whole top row. --- */

	@media (max-width: 880px) {
		.booklet {
			--edge: 0.75rem;
		}
		.tools .zoom,
		.tools .full-screen {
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
		.booklet:has(.search) .back {
			display: none;
		}
		.wallpaper {
			background-size: calc(6px * 22.52) calc(6px * 39);
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.tile-face {
			animation: none;
		}
	}
</style>
