<script lang="ts">
	// BGCon's booklet, shown with pdf.js (the library under Firefox's PDF
	// viewer) and our own toolbar. There is no download or print button, and
	// nothing links to the PDF file itself.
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

	// Narrower than this, the page is laid out for a phone.
	const phoneWidth = 880;

	// The boxes pdf.js draws into (the scrolling box and the page column),
	// and the search field.
	let scrollBox: HTMLDivElement;
	let pageColumn: HTMLDivElement;
	let searchBox: HTMLInputElement;
	let thumbnailStrip: HTMLOListElement | undefined = $state();

	let viewer: PDFViewer | null = null;
	let eventBus: EventBus | null = null;

	// What the page shows.
	let loading = $state(true);
	let loadedPercent = $state(0);
	let failed = $state(false);
	let pageCount = $state(0);
	let pageNumber = $state(1);
	let pageInput = $state('1');
	let zoomPercent = $state(100);
	// 'page' (the whole page fits the window), 'width' (the page's width
	// does), or '' once zoomed by hand.
	let fit = $state('');
	let searchText = $state('');
	let searchResult = $state('');
	let showThumbnails = $state(false);
	let thumbnailsDrawn = false;
	let thumbnailUrls: string[] = $state([]);
	let pageNumbers = $derived([...Array(pageCount).keys()].map((index) => index + 1));

	// The PDF itself, kept for drawing thumbnails, and the download of it.
	let pdfDocument: import('pdfjs-dist').PDFDocumentProxy | null = null;
	let loadingTask: import('pdfjs-dist').PDFDocumentLoadingTask | null = null;
	// The first page's size at 100%, in CSS pixels. Every page of the booklet
	// is this size.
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
				pageInput = String(event.pageNumber);
				showCurrentThumbnail();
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
					if (event.state === 1) searchResult = 'No matches';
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

	// When the window or the thumbnail strip changes the room the pages
	// have, a fitted page is fitted again (a hand-picked zoom stays).
	function keepFitWhenResized(signal: AbortSignal) {
		const observer = new ResizeObserver(() => {
			if (!fit) return;
			setFit(fit);
			showPage(pageNumber);
		});
		observer.observe(scrollBox);
		signal.addEventListener('abort', () => observer.disconnect());
	}

	function showSearchCount(matchesCount: { current: number; total: number }) {
		if (!searchText) searchResult = '';
		else if (matchesCount.total === 0) searchResult = 'No matches';
		else searchResult = `${matchesCount.current} of ${matchesCount.total}`;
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

	function zoomIn() {
		fit = '';
		viewer?.increaseScale();
	}
	function zoomOut() {
		fit = '';
		viewer?.decreaseScale();
	}

	// The room kept round a fitted page.
	function pageMargin() {
		return window.innerWidth < phoneWidth ? 12 : 24;
	}

	// Zooms so the whole page ('page') or its width ('width') fits the
	// window, with an even margin round it. (pdf.js's own fitting leaves
	// none.)
	function setFit(value: string) {
		if (!viewer || !pageWidth) return;
		const margin = pageMargin();
		// clientWidth leaves out the scrollbar's room on both sides, which is
		// always kept. offsetHeight, not clientHeight: a sideways scrollbar
		// may show for a moment while the old zoom is still on.
		const widthScale = (scrollBox.clientWidth - 2 * margin) / pageWidth;
		const heightScale = (scrollBox.offsetHeight - 2 * margin) / pageHeight;
		viewer.currentScale = value === 'page' ? Math.min(widthScale, heightScale) : widthScale;
		fit = value;
	}
	// One button: the whole page, or the page's width.
	function toggleFit() {
		setFit(fit === 'page' ? 'width' : 'page');
		showPage(pageNumber);
	}

	// Scrolls to a page with a little room above it; a page that fits the
	// window whole is centred in it.
	function showPage(number: number) {
		const page = pageColumn.children[number - 1] as HTMLElement | undefined;
		if (!page) return;
		const pageTop = page.offsetTop + page.clientTop;
		const room = Math.max(pageMargin(), (scrollBox.clientHeight - page.clientHeight) / 2);
		scrollBox.scrollTop = pageTop - room;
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
	function onPageInput(event: SubmitEvent) {
		event.preventDefault();
		const number = Number(pageInput);
		if (Number.isInteger(number) && number >= 1 && number <= pageCount) goToPage(number);
		else pageInput = String(pageNumber);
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
	function onSearchKey(event: KeyboardEvent) {
		if (event.key === 'Enter') {
			event.preventDefault();
			search(event.shiftKey, true);
		}
		if (event.key === 'Escape') {
			searchText = '';
			search();
			searchBox.blur();
		}
	}

	function toggleFullScreen() {
		if (document.fullscreenElement) document.exitFullscreen();
		else document.documentElement.requestFullscreen();
	}

	async function toggleThumbnails() {
		showThumbnails = !showThumbnails;
		if (showThumbnails && !thumbnailsDrawn) {
			thumbnailsDrawn = true;
			await drawThumbnails();
		}
	}

	// Each page drawn small, once, the first time the strip opens.
	async function drawThumbnails() {
		if (!pdfDocument) return;
		const urls: string[] = [];
		for (let number = 1; number <= pdfDocument.numPages; number++) {
			const page = await pdfDocument.getPage(number);
			const width = 112 * window.devicePixelRatio;
			const viewport = page.getViewport({ scale: width / page.getViewport({ scale: 1 }).width });
			const canvas = document.createElement('canvas');
			canvas.width = Math.round(viewport.width);
			canvas.height = Math.round(viewport.height);
			await page.render({ canvas, viewport }).promise;
			urls.push(canvas.toDataURL('image/webp', 0.8));
			thumbnailUrls = [...urls];
		}
	}

	// Keeps the current page's thumbnail in sight as you read.
	function showCurrentThumbnail() {
		const current = thumbnailStrip?.children[pageNumber - 1];
		current?.scrollIntoView({ block: 'nearest' });
	}

	function onThumbnailClick(number: number) {
		goToPage(number);
		// On a phone the strip covers the page, so it gets out of the way.
		if (window.innerWidth < phoneWidth) showThumbnails = false;
	}

	function onKeyDown(event: KeyboardEvent) {
		const typing = event.target instanceof HTMLInputElement;
		const command = event.ctrlKey || event.metaKey;

		// The browser's own find only sees pages already drawn; use ours.
		if (command && event.key === 'f') {
			event.preventDefault();
			searchBox.focus();
			searchBox.select();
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

<!-- The toolbar's icons: 16 by 16, drawn in lines like the site's ink. -->
{#snippet icon(name: string)}
	<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
		{#if name === 'pages'}
			<path d="M2 2h5v5H2zM9 2h5v5H9zM2 9h5v5H2zM9 9h5v5H9z" />
		{:else if name === 'previous'}
			<path d="M10 3 5 8l5 5" />
		{:else if name === 'next'}
			<path d="m6 3 5 5-5 5" />
		{:else if name === 'up'}
			<path d="m3 10 5-5 5 5" />
		{:else if name === 'down'}
			<path d="m3 6 5 5 5-5" />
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

<div class="booklet">
	<header class="toolbar">
		<div class="toolbar-left">
			<a class="back" href={resolve('')} data-sveltekit-reload>← Tessellate</a>
			<button
				class="icon"
				onclick={toggleThumbnails}
				aria-pressed={showThumbnails}
				aria-label="Page thumbnails"
				title="Page thumbnails">{@render icon('pages')}</button
			>
		</div>

		<nav class="toolbar-middle" aria-label="Pages">
			<button
				class="icon"
				onclick={previousPage}
				disabled={pageNumber <= 1}
				aria-label="Previous page"
				title="Previous page">{@render icon('previous')}</button
			>
			<form class="page-jump" onsubmit={onPageInput}>
				<input
					bind:value={pageInput}
					onfocus={(event) => event.currentTarget.select()}
					inputmode="numeric"
					aria-label="Page number"
				/>
				<span class="page-count">of {pageCount || '–'}</span>
			</form>
			<button
				class="icon"
				onclick={nextPage}
				disabled={pageCount === 0 || pageNumber >= pageCount}
				aria-label="Next page"
				title="Next page">{@render icon('next')}</button
			>
		</nav>

		<div class="toolbar-right">
			<div class="zoom">
				<button class="icon" onclick={zoomOut} aria-label="Zoom out" title="Zoom out"
					>{@render icon('minus')}</button
				>
				<span class="zoom-value" aria-live="polite">{zoomPercent}%</span>
				<button class="icon" onclick={zoomIn} aria-label="Zoom in" title="Zoom in"
					>{@render icon('plus')}</button
				>
				<button
					class="icon"
					onclick={toggleFit}
					aria-label={fit === 'page' ? 'Fit the page width' : 'Fit the whole page'}
					title={fit === 'page' ? 'Fit the page width' : 'Fit the whole page'}
					>{@render icon(fit === 'page' ? 'fit-width' : 'fit-page')}</button
				>
			</div>

			<div class="find">
				<label class="search-field">
					{@render icon('search')}
					<input
						bind:this={searchBox}
						bind:value={searchText}
						oninput={() => search()}
						onkeydown={onSearchKey}
						type="search"
						placeholder="Search"
						aria-label="Search the booklet"
					/>
				</label>
				{#if searchText}
					<span class="find-count" aria-live="polite">{searchResult}</span>
					<button
						class="icon"
						onclick={() => search(true, true)}
						aria-label="Previous match"
						title="Previous match">{@render icon('up')}</button
					>
					<button
						class="icon"
						onclick={() => search(false, true)}
						aria-label="Next match"
						title="Next match">{@render icon('down')}</button
					>
				{/if}
			</div>

			<button
				class="icon full-screen"
				onclick={toggleFullScreen}
				aria-label="Full screen"
				title="Full screen">{@render icon('full-screen')}</button
			>
		</div>
	</header>

	<div class="body" class:with-thumbnails={showThumbnails}>
		{#if showThumbnails}
			<ol class="thumbnails" bind:this={thumbnailStrip} aria-label="Pages">
				{#each pageNumbers as number (number)}
					<li>
						<button
							class:current={pageNumber === number}
							onclick={() => onThumbnailClick(number)}
							aria-label="Page {number}"
							aria-current={pageNumber === number ? 'page' : undefined}
						>
							{#if thumbnailUrls[number - 1]}
								<img src={thumbnailUrls[number - 1]} alt="" />
							{:else}
								<span class="thumbnail-placeholder"></span>
							{/if}
							<span class="thumbnail-number">{number}</span>
						</button>
					</li>
				{/each}
			</ol>
		{/if}

		<!-- pdf.js requires this box to be absolutely positioned. -->
		<div class="scroll-box" bind:this={scrollBox}>
			<div class="pdfViewer" bind:this={pageColumn}></div>
		</div>

		{#if loading}
			<div class="status">
				<p>Opening the booklet</p>
				<div class="progress"><div style="width: {loadedPercent}%"></div></div>
			</div>
		{/if}
		{#if failed}
			<div class="status">
				<p>The booklet couldn't be opened. Try reloading the page.</p>
			</div>
		{/if}
	</div>
</div>

<style>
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

	.booklet {
		--ink: #1a1a1a;
		--paper: #ffffff;
		--pink: #ff8694;
		--blush: #ffe0e2;
		--aqua: #c1efed;
		--line: 1.5px;
		--control: 2.25rem;
		/* The room round a fitted page: pageMargin() in the script. */
		--page-margin: 24px;

		position: fixed;
		inset: 0;
		display: flex;
		flex-direction: column;
		color: var(--ink);
		font-family: 'Neue Konstant Grotesk', system-ui, sans-serif;
		font-size: 0.95rem;
		line-height: 1;
		-webkit-font-smoothing: antialiased;
	}

	/* --- Toolbar: three columns, so the page controls sit in the middle. --- */

	.toolbar {
		display: grid;
		grid-template-columns: 1fr auto 1fr;
		align-items: center;
		gap: 1rem;
		padding: 0.6rem 1rem;
		background: var(--paper);
		border-bottom: var(--line) solid var(--ink);
		position: relative;
		z-index: 3;
	}
	.toolbar-left,
	.toolbar-middle,
	.toolbar-right,
	.zoom,
	.find {
		display: flex;
		align-items: center;
	}
	.toolbar-left {
		gap: 1rem;
	}
	.toolbar-middle {
		gap: 0.5rem;
	}
	.toolbar-right {
		justify-self: end;
		gap: 1rem;
	}
	.zoom,
	.find {
		gap: 0.25rem;
	}

	.back {
		color: var(--ink);
		text-decoration: none;
		white-space: nowrap;
		padding: 0.4rem 0;
	}
	.back:hover {
		text-decoration: underline;
		text-underline-offset: 0.2em;
	}

	button,
	input {
		font: inherit;
		color: var(--ink);
		background: var(--paper);
		border: var(--line) solid var(--ink);
		border-radius: 0;
		height: var(--control);
		margin: 0;
	}
	button {
		cursor: pointer;
	}
	button.icon {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		width: var(--control);
		padding: 0;
	}
	button:hover:not(:disabled),
	button[aria-pressed='true'] {
		background: var(--blush);
	}
	button:disabled {
		cursor: default;
		border-color: #c8c8c8;
		color: #b0b0b0;
	}
	svg {
		display: block;
		fill: none;
		stroke: currentColor;
		stroke-width: 1.5;
		stroke-linecap: square;
	}

	button:focus-visible,
	input:focus-visible,
	a:focus-visible {
		outline: 2px solid var(--pink);
		outline-offset: 2px;
	}

	.page-jump {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		margin: 0;
	}
	.page-jump input {
		width: 2.75rem;
		padding: 0;
		text-align: center;
		font-variant-numeric: tabular-nums;
	}
	.page-count {
		white-space: nowrap;
		min-width: 2.5rem;
	}

	.zoom-value {
		min-width: 3.5rem;
		text-align: center;
		font-variant-numeric: tabular-nums;
	}

	.search-field {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		height: var(--control);
		padding: 0 0.6rem;
		border: var(--line) solid var(--ink);
		background: var(--paper);
		cursor: text;
	}
	.search-field:focus-within {
		outline: 2px solid var(--pink);
		outline-offset: 2px;
	}
	.search-field input {
		border: none;
		height: auto;
		width: 10rem;
		padding: 0;
		outline: none;
	}
	.find-count {
		min-width: 5.5rem;
		text-align: center;
		color: #555;
		white-space: nowrap;
		font-variant-numeric: tabular-nums;
	}

	/* --- The pages. --- */

	.body {
		position: relative;
		flex: 1;
	}

	.scroll-box {
		position: absolute;
		inset: 0;
		overflow: auto;
		scrollbar-width: thin;
		scrollbar-color: var(--ink) transparent;
		/* Room for the scrollbar on both sides, so the pages stay centred. */
		scrollbar-gutter: stable both-edges;
	}
	.with-thumbnails .scroll-box {
		left: 10rem;
	}

	/* pdf.js keeps a clear border round each page for spacing; the outline
	   and the pink shadow go on the page itself, inside it. */
	/* The gap between pages is wider than the margin round a fitted page,
	   so the page before never peeps in at the top. */
	.scroll-box :global(.pdfViewer) {
		/* pdf.js puts a 9px clear border round each page; with it, the
		   first page starts the same distance down as a fitted page. */
		padding: calc(var(--page-margin) - 9px) 0;
	}
	.scroll-box :global(.pdfViewer .page) {
		margin: 0 auto 1.5rem;
	}
	.scroll-box :global(.pdfViewer .page .canvasWrapper) {
		box-shadow:
			0 0 0 var(--line) var(--ink),
			0 6px 0 var(--line) var(--pink);
	}

	/* --- Thumbnails. --- */

	.thumbnails {
		position: absolute;
		top: 0;
		bottom: 0;
		left: 0;
		z-index: 2;
		width: 10rem;
		margin: 0;
		padding: 1rem 0 0;
		list-style: none;
		overflow-y: auto;
		background: var(--paper);
		border-right: var(--line) solid var(--ink);
		scrollbar-width: thin;
	}
	.thumbnails li {
		display: flex;
		justify-content: center;
		margin-bottom: 1rem;
	}
	.thumbnails button {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.4rem;
		height: auto;
		padding: 0;
		border: none;
		background: none;
	}
	.thumbnails button:hover:not(:disabled) {
		background: none;
	}
	.thumbnails img,
	.thumbnail-placeholder {
		display: block;
		width: 112px;
		aspect-ratio: 885 / 1351;
		box-shadow: 0 0 0 1px var(--ink);
	}
	.thumbnail-placeholder {
		background: var(--aqua);
	}
	.thumbnails button:hover img {
		box-shadow:
			0 0 0 1px var(--ink),
			0 4px 0 1px var(--blush);
	}
	.thumbnails button.current img,
	.thumbnails button.current .thumbnail-placeholder {
		box-shadow:
			0 0 0 var(--line) var(--ink),
			0 4px 0 var(--line) var(--pink);
	}
	.thumbnail-number {
		font-size: 0.85rem;
		padding: 0.2rem 0.5rem;
	}
	.current .thumbnail-number {
		background: var(--ink);
		color: var(--paper);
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
	}
	.progress {
		width: min(16rem, 60vw);
		height: var(--line);
		background: rgb(26 26 26 / 0.15);
	}
	.progress div {
		height: 100%;
		background: var(--ink);
		transition: width 0.2s;
	}

	/* --- In between: the search field narrows, then the zoom figure goes,
	   so the right-hand side never pushes the page controls off centre. --- */

	@media (max-width: 1240px) {
		.search-field input {
			width: 6.5rem;
		}
		.find-count {
			min-width: 4.5rem;
		}
	}
	@media (max-width: 1060px) {
		.zoom-value {
			display: none;
		}
		.search-field input {
			width: 4.5rem;
		}
	}

	/* --- Phones: two rows, pages above search. Zooming is by pinching, and
	   iPhones don't let a page go full screen, so those buttons go. --- */

	@media (max-width: 880px) {
		.booklet {
			--page-margin: 12px;
		}
		.toolbar {
			grid-template-columns: auto 1fr;
			row-gap: 0.6rem;
			column-gap: 0.75rem;
			padding: 0.5rem 0.75rem;
		}
		.toolbar-left {
			gap: 0.75rem;
		}
		.toolbar-middle {
			justify-self: end;
		}
		.toolbar-right {
			grid-column: 1 / -1;
			justify-self: stretch;
		}
		.toolbar .zoom,
		.toolbar .full-screen {
			display: none;
		}
		.find {
			flex: 1;
		}
		.search-field {
			flex: 1;
		}
		.search-field input {
			width: 100%;
			min-width: 0;
		}
		.find-count {
			min-width: 0;
			padding: 0 0.25rem;
		}
		.with-thumbnails .scroll-box {
			left: 0;
		}
		.thumbnails {
			box-shadow: 6px 0 0 rgb(26 26 26 / 0.12);
		}
	}
</style>
