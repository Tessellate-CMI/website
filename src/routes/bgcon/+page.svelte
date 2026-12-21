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

	// The two boxes pdf.js draws into: the scrolling box and the page column.
	let scrollBox: HTMLDivElement;
	let pageColumn: HTMLDivElement;
	let searchBox: HTMLInputElement;

	let viewer: PDFViewer | null = null;
	let eventBus: EventBus | null = null;

	// What the toolbar shows.
	let loading = $state(true);
	let failed = $state(false);
	let pageCount = $state(0);
	let pageNumber = $state(1);
	let pageInput = $state('1');
	let zoomPercent = $state(100);
	let searchText = $state('');
	let searchResult = $state('');
	let showThumbnails = $state(false);
	let thumbnailsDrawn = false;
	let thumbnailUrls: string[] = $state([]);
	let pageNumbers = $derived([...Array(pageCount).keys()].map((index) => index + 1));

	// The PDF itself, kept for drawing thumbnails, and the download of it.
	let pdfDocument: import('pdfjs-dist').PDFDocumentProxy | null = null;
	let loadingTask: import('pdfjs-dist').PDFDocumentLoadingTask | null = null;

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
				// Phones show the page's full width; wider screens fit it sensibly.
				viewer!.currentScaleValue = window.innerWidth < 700 ? 'page-width' : 'auto';
			});
			eventBus.on('pagechanging', (event: { pageNumber: number }) => {
				pageNumber = event.pageNumber;
				pageInput = String(event.pageNumber);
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
			pdfDocument = await loadingTask.promise;
			if (signal.aborted) return;
			viewer.setDocument(pdfDocument);
			linkService.setDocument(pdfDocument);
			pageCount = pdfDocument.numPages;
			loading = false;

			listenForPinches(pdfjs.TouchManager, signal);
			scrollBox.addEventListener('wheel', zoomOnCtrlWheel, { passive: false, signal });
		} catch (error) {
			console.error(error);
			failed = true;
			loading = false;
		}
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
		viewer.updateScale({
			scaleFactor: Math.exp(-event.deltaY / 300),
			origin: [event.clientX, event.clientY],
			drawingDelay: 300
		});
	}

	function zoomIn() {
		viewer?.increaseScale();
	}
	function zoomOut() {
		viewer?.decreaseScale();
	}
	function fitWidth() {
		if (viewer) viewer.currentScaleValue = 'page-width';
	}
	function fitPage() {
		if (viewer) viewer.currentScaleValue = 'page-fit';
	}

	function goToPage(number: number) {
		if (!viewer || number < 1 || number > pageCount) return;
		viewer.currentPageNumber = number;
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
		if (Number.isInteger(number)) goToPage(number);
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
			const width = 120 * window.devicePixelRatio;
			const viewport = page.getViewport({ scale: width / page.getViewport({ scale: 1 }).width });
			const canvas = document.createElement('canvas');
			canvas.width = Math.round(viewport.width);
			canvas.height = Math.round(viewport.height);
			await page.render({ canvas, viewport }).promise;
			urls.push(canvas.toDataURL('image/webp', 0.8));
			thumbnailUrls = [...urls];
		}
	}

	function onThumbnailClick(number: number) {
		goToPage(number);
		// On a phone the strip covers the page, so it gets out of the way.
		if (window.innerWidth < 700) showThumbnails = false;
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

<div class="booklet">
	<header class="toolbar">
		<a class="back" href={resolve('')} data-sveltekit-reload>← Tessellate</a>

		<button
			class="icon"
			onclick={toggleThumbnails}
			aria-pressed={showThumbnails}
			title="Pages"
			aria-label="Show page thumbnails">▦</button
		>

		<div class="group pages">
			<button
				class="icon"
				onclick={previousPage}
				disabled={pageNumber <= 1}
				aria-label="Previous page">‹</button
			>
			<form onsubmit={onPageInput}>
				<input
					class="page-input"
					bind:value={pageInput}
					inputmode="numeric"
					aria-label="Page number"
				/>
				<span class="muted">/ {pageCount || '–'}</span>
			</form>
			<button
				class="icon"
				onclick={nextPage}
				disabled={pageNumber >= pageCount}
				aria-label="Next page">›</button
			>
		</div>

		<div class="group zoom wide-only">
			<button class="icon" onclick={zoomOut} aria-label="Zoom out">−</button>
			<span class="zoom-value">{zoomPercent}%</span>
			<button class="icon" onclick={zoomIn} aria-label="Zoom in">+</button>
			<button class="text wide-only" onclick={fitWidth}>Fit width</button>
			<button class="text wide-only" onclick={fitPage}>Fit page</button>
		</div>

		<div class="group find">
			<input
				bind:this={searchBox}
				bind:value={searchText}
				oninput={() => search()}
				onkeydown={onSearchKey}
				type="search"
				placeholder="Search"
				aria-label="Search the booklet"
			/>
			{#if searchResult}<span class="muted find-count">{searchResult}</span>{/if}
		</div>

		<button
			class="icon wide-only"
			onclick={toggleFullScreen}
			aria-label="Full screen"
			title="Full screen"
		>
			<!-- Four corners pointing out. -->
			<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
				<path
					d="M1 5V1h4M11 1h4v4M15 11v4h-4M5 15H1v-4"
					fill="none"
					stroke="currentColor"
					stroke-width="1.5"
				/>
			</svg>
		</button>
	</header>

	<div class="body" class:with-thumbnails={showThumbnails}>
		{#if showThumbnails}
			<ol class="thumbnails" aria-label="Pages">
				{#each pageNumbers as number (number)}
					<li>
						<button
							class:current={pageNumber === number}
							onclick={() => onThumbnailClick(number)}
							aria-label="Page {number}"
						>
							{#if thumbnailUrls[number - 1]}
								<img src={thumbnailUrls[number - 1]} alt="" />
							{:else}
								<span class="thumbnail-placeholder"></span>
							{/if}
							<span>{number}</span>
						</button>
					</li>
				{/each}
			</ol>
		{/if}

		<!-- pdf.js requires this box to be absolutely positioned. -->
		<div class="scroll-box" bind:this={scrollBox}>
			<div class="pdfViewer" bind:this={pageColumn}></div>
		</div>

		{#if loading}<p class="status">Opening the booklet…</p>{/if}
		{#if failed}<p class="status">The booklet couldn't be opened. Try reloading the page.</p>{/if}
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
		--toolbar-height: 3.25rem;

		position: fixed;
		inset: 0;
		display: flex;
		flex-direction: column;
		color: var(--ink);
		font-family: 'Neue Konstant Grotesk', system-ui, sans-serif;
		-webkit-font-smoothing: antialiased;
	}

	.toolbar {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		min-height: var(--toolbar-height);
		padding: 0.4rem 0.75rem;
		background: var(--paper);
		border-bottom: 1.5px solid var(--ink);
		flex-wrap: wrap;
	}

	.back {
		color: var(--ink);
		text-decoration: none;
		margin-right: 0.5rem;
		white-space: nowrap;
	}
	.back:hover {
		text-decoration: underline;
	}

	.group {
		display: flex;
		align-items: center;
		gap: 0.25rem;
	}
	.pages form {
		display: flex;
		align-items: center;
		gap: 0.3rem;
	}
	.zoom {
		margin-left: auto;
	}
	.find {
		gap: 0.5rem;
	}

	button {
		font: inherit;
		color: var(--ink);
		background: var(--paper);
		border: 1.5px solid var(--ink);
		border-radius: 0;
		cursor: pointer;
		height: 2.1rem;
	}
	button:hover:not(:disabled),
	button[aria-pressed='true'] {
		background: var(--blush);
	}
	button:disabled {
		opacity: 0.35;
		cursor: default;
	}
	button.icon {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		width: 2.1rem;
		font-size: 1.15rem;
		line-height: 1;
	}
	button.text {
		padding: 0 0.7rem;
	}

	input {
		font: inherit;
		color: var(--ink);
		background: var(--paper);
		border: 1.5px solid var(--ink);
		border-radius: 0;
		height: 2.1rem;
		padding: 0 0.5rem;
	}
	.page-input {
		width: 3rem;
		text-align: center;
	}
	.find input {
		width: 12rem;
	}
	.zoom-value {
		min-width: 3.4rem;
		text-align: center;
		font-variant-numeric: tabular-nums;
	}
	.muted {
		color: #555;
		white-space: nowrap;
	}

	button:focus-visible,
	input:focus-visible,
	a:focus-visible {
		outline: 2px solid var(--pink);
		outline-offset: 2px;
	}

	.body {
		position: relative;
		flex: 1;
	}

	.scroll-box {
		position: absolute;
		inset: 0;
		overflow: auto;
	}
	.with-thumbnails .scroll-box {
		left: 10rem;
	}

	/* A shadow under each page rather than pdf.js's default border. */
	.scroll-box :global(.pdfViewer .page) {
		border: none;
		margin: 1rem auto;
		box-shadow:
			0 0 0 1.5px var(--ink),
			6px 6px 0 var(--pink);
	}

	.thumbnails {
		position: absolute;
		top: 0;
		bottom: 0;
		left: 0;
		z-index: 2;
		width: 10rem;
		margin: 0;
		padding: 0.75rem 0;
		list-style: none;
		overflow-y: auto;
		background: var(--paper);
		border-right: 1.5px solid var(--ink);
	}
	.thumbnails li {
		display: flex;
		justify-content: center;
		margin-bottom: 0.75rem;
	}
	.thumbnails button {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.25rem;
		height: auto;
		padding: 0.3rem;
		border-color: transparent;
	}
	.thumbnails button.current {
		border-color: var(--ink);
		background: var(--blush);
	}
	.thumbnails img,
	.thumbnail-placeholder {
		display: block;
		width: 120px;
		box-shadow: 0 0 0 1px var(--ink);
	}
	.thumbnail-placeholder {
		aspect-ratio: 885 / 1351;
		background: var(--aqua);
	}

	.status {
		position: absolute;
		top: 40%;
		left: 0;
		right: 0;
		text-align: center;
		margin: 0;
	}

	/* Phones: two rows, pages above search. Zooming is by pinching, and
	   iPhones don't let a page go full screen, so those buttons go. */
	@media (max-width: 700px) {
		.toolbar .wide-only {
			display: none;
		}
		.back {
			margin-right: auto;
		}
		.find {
			order: 10;
			flex-basis: 100%;
		}
		.find input {
			flex: 1;
			width: auto;
		}
		.with-thumbnails .scroll-box {
			left: 0;
		}
		.thumbnails {
			box-shadow: 6px 0 0 rgb(0 0 0 / 0.1);
		}
	}
</style>
