<script lang="ts">
	// BGCon's rulebook, shown with pdf.js (the library under Firefox's PDF
	// viewer) and our own controls. There is no download or print button,
	// and nothing links to the PDF file itself.
	//
	// It is read like the real thing, a spread at a time (the cover alone,
	// then pages 2 and 3, 4 and 5, ...), lying open in its leather cover. All
	// of the look comes from the booklet: its lettering, its leather and
	// gold, and the hexagon of its emblem, as a board's grid behind it. Along
	// the top are the sections, to jump to. A phone shows one page at a time
	// and turns it with a finger; a double tap zooms in to read.
	//
	// art/rulebook-text.woff2 is Modern Antiqua (Google Fonts, OFL), taken
	// from the PDF, so it has only the letters the booklet uses.
	//
	// pdf.js is large, so it is loaded only here, once the page is open.
	// The booklet is static/bgcon/booklet.pdf. It has to be in git: the server
	// builds the site from there. Its pictures are scaled down to 150 dpi, or it
	// is slow to open; do the same to a new one (Ghostscript's pdfwrite).
	//
	// Pages turn like paper: see PageTurner.svelte. The invites and the
	// discount card are tucked under the book: see InviteCards.svelte.
	//
	// This page is outside the fest site's 3D world, like STEMS. Links out of
	// it reload the page, so this page's stylesheet doesn't stay behind.
	import { onMount } from 'svelte';
	import { asset, resolve } from '$app/paths';
	import InviteCards from './InviteCards.svelte';
	import PageTurner, { type Spread } from './PageTurner.svelte';
	import type { PDFViewer, EventBus } from 'pdfjs-dist/web/pdf_viewer.mjs';

	const bookletUrl = asset('bgcon/booklet.pdf');

	// Narrower than this, one page at a time; wider, two.
	const phoneWidth = 880;

	// The sections, and the page each is on.
	const sections = [
		{ name: 'Cover', page: 1 },
		{ name: 'Introduction', page: 2 },
		{ name: 'Components', page: 3 },
		{ name: 'Tournaments', page: 4 },
		{ name: 'Game Jam', page: 4 },
		{ name: 'Experiences', page: 5 },
		{ name: 'Game Store', page: 6 },
		{ name: 'Café Tables', page: 7 },
		{ name: 'Tickets', page: 8 }
	];

	// The room kept clear round the book, in CSS pixels. At the sides of a
	// wide window it is for the turning arrows and the tucked cards; below,
	// for the bookmark and the news of the passes, or on a phone the cards.
	const wideRoom = { top: 14, bottom: 112, side: 130 };
	const phoneRoom = { top: 12, bottom: 72, side: 14 };
	let room = wideRoom;
	// How far the leather cover shows round the pages, in pixels.
	const wideRim = { x: 11, y: 9 };
	const phoneRim = { x: 7, y: 7 };
	let rim = wideRim;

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
	let inviteCards: InviteCards;
	let pageTurner: PageTurner;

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
	// True while a page is turning.
	let turning = $state(false);
	// True until it has come to rest; nothing heavy is done meanwhile.
	let paperMoving = false;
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

	function inView(section: { page: number }) {
		return section.page >= leftPage && section.page <= lastPageInView;
	}
	let sectionsInView = $derived(
		sections
			.filter(inView)
			.map((section) => section.name)
			.join(', ')
	);

	// The PDF and the download of it, and its page size at 100% in CSS
	// pixels. Every page of the booklet is the same size.
	let pdfDocument: import('pdfjs-dist').PDFDocumentProxy | null = null;
	let loadingTask: import('pdfjs-dist').PDFDocumentLoadingTask | null = null;
	let pageWidth = 0;
	let pageHeight = 0;
	// The size on screen of every page but the cover's.
	let ordinaryPage = { width: 0, height: 0 };
	let coverPage = { width: 0, height: 0 };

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
			// Everything is fetched at once, the booklet too.
			const [pdfjs, worker, booklet] = await Promise.all([
				import('pdfjs-dist'),
				import('pdfjs-dist/build/pdf.worker.min.mjs?url'),
				fetchBooklet(signal),
				import('pdfjs-dist/web/pdf_viewer.css')
			]);
			if (signal.aborted) return;
			pdfjs.GlobalWorkerOptions.workerSrc = worker.default;
			loadingTask = pdfjs.getDocument({ data: booklet });

			// The viewer part of pdf.js finds the library through this global.
			(globalThis as unknown as { pdfjsLib: typeof pdfjs }).pdfjsLib = pdfjs;
			const viewerLib = await import('pdfjs-dist/web/pdf_viewer.mjs');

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

			// pdf.js draws pages only between turns: drawing one takes long enough
			// to make the paper stutter.
			const queue = viewer.renderingQueue!;
			const drawNextPage = queue.renderHighestPriority.bind(queue);
			queue.renderHighestPriority = (visiblePages) => {
				if (!paperMoving) drawNextPage(visiblePages);
			};

			eventBus.on('pagesinit', () => {
				viewer!.scrollMode = scrollOneAtATime;
				chooseLayout();
				fitBook();
			});
			// Until now pdf.js took every page to be the cover's size.
			eventBus.on('pagesloaded', centreBook);
			eventBus.on('pagechanging', (event: { pageNumber: number }) => {
				pageNumber = event.pageNumber;
				// A spread may be a page wider or narrower than the last one
				// (the cover stands alone), so it is centred again.
				centreBook();
			});
			eventBus.on('scalechanging', (event: { scale: number }) => {
				zoomPercent = Math.round(event.scale * 100);
				measureBook();
				placeCardsSoon();
			});
			// Sent once the pages in view have changed.
			eventBus.on('updateviewarea', placeCardsSoon);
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
			takePictures();
			signal.addEventListener('abort', () => pictureRound++);

			listenForPinches(pdfjs.TouchManager, signal);
			listenForSwipes(signal);
			listenForDoubleTaps(signal);
			scrollBox.addEventListener('wheel', zoomOnCtrlWheel, { passive: false, signal });
			keepFitWhenResized(signal);
		} catch (error) {
			// Leaving the page stops the download.
			if (signal.aborted) return;
			console.error(error);
			failed = true;
			loading = false;
		}
	}

	// Downloads the PDF, keeping count of how much has come.
	async function fetchBooklet(signal: AbortSignal) {
		const response = await fetch(bookletUrl, { signal });
		if (!response.ok) throw new Error(`The booklet: ${response.status}`);
		const size = Number(response.headers.get('content-length'));
		const pieces: BlobPart[] = [];
		let loaded = 0;
		const reader = response.body!.getReader();
		for (;;) {
			const { done, value } = await reader.read();
			if (done) break;
			pieces.push(value);
			loaded += value.length;
			if (size) loadedPercent = Math.min(100, Math.round((100 * loaded) / size));
		}
		return new Blob(pieces).arrayBuffer();
	}

	// Two pages side by side on a wide screen, one on a phone.
	function chooseLayout() {
		if (!viewer) return;
		twoPages = window.innerWidth >= phoneWidth;
		room = twoPages ? wideRoom : phoneRoom;
		rim = twoPages ? wideRim : phoneRim;
		viewer.spreadMode = twoPages ? spreadsFromPageTwo : singlePages;
	}

	// Zooms so a whole spread (or, on a phone, a whole page) fits between
	// the bars. The cover is fitted as half a spread, so the book keeps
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

	// Tells the stylesheet the size of a page. The cover's page is not quite
	// the size of the others: it is stretched to cover the leather board the
	// others lie on.
	function measureBook() {
		const page = pageSizeOnScreen(2);
		const cover = pageSizeOnScreen(1);
		if (!page || !cover) return;
		ordinaryPage = page;
		coverPage = cover;
		// Open at two pages, the cover is only one half of the board.
		const boardWidth = page.width + (twoPages ? 1 : 2) * rim.x;
		const boardHeight = page.height + 2 * rim.y;
		pageColumn.style.setProperty('--page-width', `${page.width}px`);
		pageColumn.style.setProperty(
			'--cover-stretch',
			`${boardWidth / cover.width}, ${boardHeight / cover.height}`
		);
	}

	// The size a page has once laid out. pdf.js rounds it to whole pixels, so
	// the size it reports is up to 3 pixels out; an empty copy is measured.
	function pageSizeOnScreen(number: number) {
		const copy = viewer?.getPageView(number - 1)?.div?.cloneNode(false) as HTMLElement | undefined;
		if (!copy) return null;
		copy.style.position = 'absolute';
		copy.style.visibility = 'hidden';
		copy.removeAttribute('data-page-number');
		// eslint-disable-next-line svelte/no-dom-manipulating -- pdf.js's column, not Svelte's
		pageColumn.append(copy);
		const { width, height } = copy.getBoundingClientRect();
		copy.remove();
		return { width, height };
	}

	// Puts the book in the middle of the room between the bars (or just under
	// the top bar, once it is zoomed taller than that).
	function centreBook() {
		const spread = pageColumn.firstElementChild as HTMLElement | null;
		if (!spread) return;
		measureBook();
		const spare = scrollBox.offsetHeight - room.top - room.bottom - spread.offsetHeight;
		pageColumn.style.paddingTop = `${room.top + Math.round(Math.max(0, spare / 2))}px`;
		pageColumn.style.paddingBottom = `${room.bottom}px`;
		if (fitted) scrollBox.scrollTo(0, 0);
		settleOnPixels(spread);
		placeCardsSoon();
	}

	// Centred, the book may lie a fraction of a screen pixel off: its pages blur,
	// and jump a pixel as the turning paper takes their place. This moves it to
	// the nearest whole one.
	function settleOnPixels(spread: HTMLElement) {
		pageColumn.style.left = pageColumn.style.top = '0';
		const page = spread.matches('.page') ? spread : (spread.querySelector('.page') ?? spread);
		// Measured from the scrolling box, which may still be sliding in.
		const box = scrollBox.getBoundingClientRect();
		const { left, top } = page.getBoundingClientRect();
		const sharpness = window.devicePixelRatio;
		const offBy = (place: number) => Math.round(place * sharpness) / sharpness - place;
		pageColumn.style.left = `${offBy(left - box.left + scrollBox.offsetLeft)}px`;
		pageColumn.style.top = `${offBy(top - box.top + scrollBox.offsetTop)}px`;
	}

	// Puts the loose cards back on their pages, once pdf.js has finished
	// moving the pages about.
	let cardsWaiting = 0;
	function placeCardsSoon() {
		cancelAnimationFrame(cardsWaiting);
		cardsWaiting = requestAnimationFrame(() => inviteCards?.placeCards());
	}

	// When the window changes size, the layout is chosen again and a fitted
	// book is fitted again (a hand-picked zoom stays).
	function keepFitWhenResized(signal: AbortSignal) {
		let resting: ReturnType<typeof setTimeout>;
		const observer = new ResizeObserver(() => {
			chooseLayout();
			if (fitted) fitBook();
			else centreBook();
			// The pages are a new size, so their pictures are too.
			clearTimeout(resting);
			resting = setTimeout(takePictures, 300);
		});
		observer.observe(scrollBox);
		signal.addEventListener('abort', () => {
			observer.disconnect();
			clearTimeout(resting);
		});
	}

	// These count in whole spreads. pdf.js's own nextPage() goes from page 4
	// to page 5 when zoomed in, which is the same spread.
	function previousPage() {
		turnTo(Math.max(1, leftPage - (twoPages ? 2 : 1)));
	}
	function nextPage() {
		if (lastPageInView < pageCount) turnTo(lastPageInView + 1);
	}

	// The page to go back to if a held page is let go early.
	let pageBefore = 1;

	// Goes to a page, turning the paper if the whole book is in view. If a
	// finger holds the page, it turns as the finger moves.
	function turnTo(page: number, held = false) {
		if (!viewer || (page >= leftPage && page <= lastPageInView)) return;
		const from = openSpread();
		pageBefore = leftPage;
		const forward = page > leftPage;
		const stillness = matchMedia('(prefers-reduced-motion: reduce)').matches;
		const paperTurns = fitted && !stillness && pageTurner.canTurn();
		// Before pdf.js hears of the new page, or it starts drawing it at once and
		// the paper stutters as it lifts.
		paperMoving = paperTurns;
		viewer.currentPageNumber = page;
		centreBook();
		if (!paperTurns) return;

		const book = pageColumn.firstElementChild!;
		const { width, height } = ordinaryPage;
		const box = book.getBoundingClientRect();
		const middleX = box.left + box.width / 2;
		pageTurner.turn({
			from,
			to: openSpread(),
			forward,
			phone: !twoPages,
			held,
			rim,
			place: {
				// On a phone, the page's left edge.
				spineX: twoPages ? middleX : middleX - width / 2,
				top: box.top + (box.height - height) / 2,
				width,
				height
			}
		});
	}
	function paperLanded(turned: boolean) {
		paperMoving = false;
		if (!turned && viewer) viewer.currentPageNumber = pageBefore;
		viewer?.update();
	}

	function openSpread(): Spread {
		if (!twoPages || leftPage === 1) return { left: null, right: leftPage };
		return { left: leftPage, right: lastPageInView > leftPage ? lastPageInView : null };
	}

	// A picture of every page, for the turning paper: the very pixels pdf.js puts
	// on screen, or the page would blur as it lifts and sharpen as it lands. They
	// are drawn one by one once the book is open, and again when its size
	// changes; a page turned before its picture is ready turns as plain
	// parchment.
	const pictures: HTMLCanvasElement[] = [];
	// Each round of drawing has a number, so a new one stops the one before.
	let pictureRound = 0;
	async function takePictures() {
		const round = ++pictureRound;
		const waitUntil = async (ready: () => boolean) => {
			while (!ready() && round === pictureRound) {
				await new Promise((done) => setTimeout(done, 100));
			}
			return round === pictureRound;
		};
		// The page being looked at comes first.
		if (!(await waitUntil(() => isDrawn(pageNumber)))) return;
		// Then those nearest it, which are turned to first.
		const nearest = Array.from({ length: pageCount }, (_, i) => i + 1).sort(
			(a, b) => Math.abs(a - pageNumber) - Math.abs(b - pageNumber)
		);
		for (const number of nearest) {
			// Only a book that fits the window has its pages turned.
			if (!(await waitUntil(() => !paperMoving && fitted))) return;
			const page = await pdfDocument!.getPage(number);
			if (round !== pictureRound) return;
			// pdf.js cuts a page to whole pixels, then draws it to fill them.
			const shown = number === 1 ? coverPage : ordinaryPage;
			const canvas = document.createElement('canvas');
			canvas.width = Math.round(shown.width * window.devicePixelRatio);
			canvas.height = Math.round(shown.height * window.devicePixelRatio);
			if (pictures[number]?.width === canvas.width && pictures[number].height === canvas.height)
				continue;
			await page.render({
				canvas,
				viewport: viewer!.getPageView(number - 1).viewport,
				transform: [canvas.width / shown.width, 0, 0, canvas.height / shown.height, 0, 0]
			}).promise;
			if (!(await waitUntil(() => !paperMoving))) return;
			pictures[number] = canvas;
			pageTurner.getReady(number);
		}
	}
	function isDrawn(page: number) {
		// 3 is "finished" in pdf.js's RenderingStates.
		return viewer?.getPageView(page - 1)?.renderingState === 3;
	}

	function goToSection(section: { page: number }) {
		turnTo(section.page);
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

	// One finger moved sideways turns the page, which follows the finger, as
	// long as the page is not zoomed in (then it moves round the page instead).
	// Let go part of the way, the page goes over if it was flicked or pulled
	// far enough. A finger that starts on a card is dragging the card.
	function listenForSwipes(signal: AbortSignal) {
		let startX = 0;
		let startY = 0;
		let startTime = 0;
		// -1 while pulling the page left, to the next; 1 for right; 0 for neither.
		let direction = 0;
		// Stops listening to the finger that is down.
		let finger = new AbortController();

		scrollBox.addEventListener('touchstart', touch, { passive: true, signal });

		function touch(event: TouchEvent) {
			// A second finger is a pinch: it lets go of the page.
			finger.abort();
			if (direction) release(false);
			const touched = event.target as Element;
			if (!fitted || event.touches.length > 1 || touched.closest('.invite-cards')) return;
			startX = event.touches[0].clientX;
			startY = event.touches[0].clientY;
			// The rest is heard from what was touched, not from the scrolling box:
			// pdf.js takes the old page away as it turns, and a finger's events keep
			// going to where it first came down.
			finger = new AbortController();
			const untilLifted = { passive: true, signal: finger.signal };
			touched.addEventListener('touchmove', (event) => move(event as TouchEvent), untilLifted);
			touched.addEventListener('touchend', (event) => lift(event as TouchEvent), untilLifted);
			touched.addEventListener('touchcancel', () => direction && release(false), untilLifted);
		}

		function move(event: TouchEvent) {
			const movedX = event.touches[0].clientX - startX;
			const movedY = event.touches[0].clientY - startY;
			if (direction) {
				// The page's corner goes two page widths in all.
				pageTurner.follow((movedX * direction) / (2 * ordinaryPage.width));
				return;
			}
			if (Math.hypot(movedX, movedY) < 12) return;
			const page = movedX < 0 ? lastPageInView + 1 : leftPage - 1;
			if (Math.abs(movedX) < Math.abs(movedY) || page < 1 || page > pageCount) {
				finger.abort();
				return;
			}
			direction = Math.sign(movedX);
			// The page is picked up here, so it doesn't jump to the finger.
			startX = event.touches[0].clientX;
			startTime = event.timeStamp;
			turnTo(page, true);
		}

		function lift(event: TouchEvent) {
			finger.abort();
			if (!direction) return;
			const pulled = (event.changedTouches[0].clientX - startX) * direction;
			// In pixels per millisecond.
			const speed = pulled / (event.timeStamp - startTime);
			const flicked = pulled > 15 && speed > 0.22;
			release(flicked || pulled > ordinaryPage.width * 0.3);
		}

		function release(goOver: boolean) {
			direction = 0;
			pageTurner.letGo(goOver);
		}
	}

	// Two quick taps in one place zoom in there, enough to read a column on
	// a phone; two more go back to the whole page.
	function listenForDoubleTaps(signal: AbortSignal) {
		let lastTime = 0;
		let lastX = 0;
		let lastY = 0;
		scrollBox.addEventListener(
			'click',
			(event) => {
				if ((event as PointerEvent).pointerType !== 'touch') return;
				if ((event.target as Element).closest('a, .invite-cards')) return;
				const near = Math.hypot(event.clientX - lastX, event.clientY - lastY) < 30;
				const quick = event.timeStamp - lastTime < 350;
				lastTime = event.timeStamp;
				lastX = event.clientX;
				lastY = event.clientY;
				if (!near || !quick) return;
				lastTime = 0;
				if (!fitted) {
					fitBook();
					return;
				}
				fitted = false;
				viewer?.updateScale({ scaleFactor: 2, origin: [event.clientX, event.clientY] });
			},
			{ signal }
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
	<!-- Starts the download before any of the page's code has run. -->
	<link rel="preload" as="fetch" crossorigin="anonymous" href={bookletUrl} />
</svelte:head>

<!-- The bar's icons: 16 by 16, drawn in lines. -->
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
		{:else if name === 'full-screen'}
			<path d="M1 5V1h4M11 1h4v4M15 11v4h-4M5 15H1v-4" />
		{:else if name === 'search'}
			<path d="M10.5 10.5 15 15" /><circle cx="6.5" cy="6.5" r="5" />
		{/if}
	</svg>
{/snippet}

<div class="table">
	<!-- pdf.js requires this box to be absolutely positioned. -->
	<div
		class="scroll-box"
		class:two-pages={twoPages}
		class:fitted
		class:turning
		bind:this={scrollBox}
	>
		<div class="pdfViewer" bind:this={pageColumn}></div>
		<InviteCards bind:this={inviteCards} {fitted} {twoPages} />
	</div>
	<PageTurner
		onlanded={paperLanded}
		bind:this={pageTurner}
		bind:turning
		picture={(page) => pictures[page]}
		{isDrawn}
	/>

	<h1 class="sr-only">CMIBGCon '27: Rules of Play</h1>

	<!-- Along the top: the way back, the sections, the tools. -->
	<header class="top" class:searching>
		<a class="back" href={resolve('')} data-sveltekit-reload>
			{@render icon('back')}<span>Tessellate</span>
		</a>

		<nav class="sections" aria-label="Sections">
			{#if !loading && !failed}
				{#each sections as section (section.name)}
					<button
						class:in-view={inView(section)}
						aria-current={inView(section) ? 'page' : undefined}
						onclick={() => goToSection(section)}>{section.name}</button
					>
				{/each}
			{/if}
		</nav>

		<!-- On narrow windows, instead of the sections. -->
		<nav class="pages" aria-label="Pages">
			{#if !loading && !failed}
				<button onclick={previousPage} disabled={leftPage <= 1} aria-label="Previous page"
					>{@render icon('previous')}</button
				>
				<span class="pages-in-view" aria-live="polite">
					<span class="section-names">{sectionsInView}</span>
					<span class="of">{pagesInView} of {pageCount}</span>
				</span>
				<button onclick={nextPage} disabled={lastPageInView >= pageCount} aria-label="Next page"
					>{@render icon('next')}</button
				>
			{/if}
		</nav>

		<div class="tools">
			{#if searching}
				<div class="search" role="search">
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
				<button onclick={openSearch} aria-label="Search the rules" title="Search"
					>{@render icon('search')}</button
				>
			{/if}

			<div class="zoom">
				<button onclick={zoomOut} aria-label="Zoom out" title="Zoom out"
					>{@render icon('minus')}</button
				>
				<!-- The amount is also the way back to the whole book. -->
				<button
					class="zoom-value"
					onclick={zoomToFit}
					disabled={fitted}
					aria-label="Fit the book to the window"
					title="Fit the book to the window">{fitted ? 'Fit' : `${zoomPercent}%`}</button
				>
				<button onclick={zoomIn} aria-label="Zoom in" title="Zoom in">{@render icon('plus')}</button
				>
			</div>

			<button
				class="full-screen"
				onclick={toggleFullScreen}
				aria-label="Full screen"
				title="Full screen">{@render icon('full-screen')}</button
			>
		</div>
	</header>

	{#if !loading && !failed}
		<!-- In the margins: the big arrows that turn the page. -->
		<button
			class="turn turn-back"
			onclick={previousPage}
			disabled={leftPage <= 1}
			aria-label="Previous page"
		>
			<svg viewBox="0 0 24 48" aria-hidden="true"><path d="M18 8 6 24l12 16" /></svg>
		</button>
		<button
			class="turn turn-on"
			onclick={nextPage}
			disabled={lastPageInView >= pageCount}
			aria-label="Next page"
		>
			<svg viewBox="0 0 24 48" aria-hidden="true"><path d="m6 8 12 16L6 40" /></svg>
		</button>
	{/if}

	<!-- Under the book, while the whole of it is in view. On a phone there is
	     room for it only where no card lies: under the cover and the last page. -->
	{#if !loading && !failed && fitted}
		<p class="passes" class:cards-below={leftPage > 1 && lastPageInView < pageCount}>
			{#if lastPageInView < pageCount}
				Passes are now live!
				<strong>Go to the last page to book your passes</strong>
			{:else}
				<strong>Passes are now live!</strong>
			{/if}
		</p>
	{/if}

	<!-- Opening: a gold line filling as the book loads. -->
	{#if loading}
		<div class="status">
			<p>Opening the rulebook</p>
			<div class="progress"><span style:transform="scaleX({loadedPercent / 100})"></span></div>
		</div>
	{/if}
	{#if failed}
		<div class="status">
			<p>The rulebook couldn't be opened. Try reloading the page.</p>
		</div>
	{/if}
</div>

<style>
	@font-face {
		font-family: 'BGCon Rulebook';
		src: url('./art/rulebook-text.woff2') format('woff2');
		font-display: swap;
	}

	:global(html),
	:global(body) {
		margin: 0;
		height: 100%;
		overflow: hidden;
		background: #21130f;
	}

	/* Printing shows nothing: the rulebook is for reading here. */
	@media print {
		:global(body) {
			display: none;
		}
	}

	.table {
		--night: #21130f;
		--gold: #dcb765;
		--parchment: #f6e8c8;
		--lettering: 'BGCon Rulebook', 'Palatino Linotype', Palatino, Georgia, serif;
		--top: 3.5rem;

		/* The book's leather, used here and by PageTurner's copy of it. */
		--board-edge: inset 0 0 0 1px rgb(255 210 150 / 0.18), inset 0 0 6px 1px rgb(20 5 0 / 0.6);
		--book-shadow: 0 3px 5px rgb(0 0 0 / 0.4), 0 36px 40px -4px rgb(0 0 0 / 0.5);
		--bookmark: linear-gradient(#8a6a2c, var(--gold) 60%);
		--endpaper:
			url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 60 60'%3E%3Cpath d='M20 12.7h20L50 30 40 47.3H20L10 30z' fill='none' stroke='%23dcb765' stroke-width='1.2'/%3E%3Cpath d='M26 12.7h8v17l-4-3.6-4 3.6z' fill='%23dcb765'/%3E%3C/svg%3E")
				50% 48% / 38% no-repeat,
			linear-gradient(to right, rgb(20 6 0 / 0.75), rgb(20 6 0 / 0.4) 9%);

		position: fixed;
		inset: 0;
		/* clip, because a hidden box can still be scrolled by the browser (to
		   show a focused button, say), which pushes the book off centre. */
		overflow: hidden;
		overflow: clip;
		color: var(--parchment);
		font-family: var(--lettering);
		/* A board's hexagons, brightest behind the book, on dark leather brown. */
		background:
			radial-gradient(ellipse at 50% 50%, transparent 20%, var(--night) 85%),
			url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='168' height='97' viewBox='0 0 168 97'%3E%3Cpath d='M0 48.5h28l28-48.5h56l28 48.5h28M28 48.5 56 97h56l28-48.5' fill='none' stroke='%23dcb765' stroke-opacity='.2'/%3E%3C/svg%3E")
				50% 50%,
			#38201a;
	}

	.sr-only {
		position: absolute;
		width: 1px;
		height: 1px;
		overflow: hidden;
		clip-path: inset(50%);
		white-space: nowrap;
	}

	/* --- The book. --- */

	.scroll-box {
		position: absolute;
		inset: var(--top) 0 0;
		overflow: auto;
		scrollbar-width: thin;
		scrollbar-color: var(--gold) transparent;
		/* Room for the scrollbar on both sides, so the book stays centred. */
		scrollbar-gutter: stable both-edges;
		animation: arrive 0.7s cubic-bezier(0.2, 0.8, 0.3, 1) backwards;
	}
	@keyframes arrive {
		from {
			opacity: 0;
			transform: translateY(30px);
		}
	}
	/* The whole book is in view: nothing to scroll to, and cards on their way
	   in or out are not cut off at the box's edge. */
	.scroll-box.fitted {
		overflow: visible;
	}
	/* The book lies over the cards tucked under it. Only the pages themselves
	   take clicks, so the cards showing beside them can too. */
	.scroll-box :global(.pdfViewer) {
		position: relative;
		z-index: 1;
		pointer-events: none;
	}
	.scroll-box :global(.pdfViewer .page) {
		pointer-events: auto;
	}
	/* While a page turns, PageTurner's copy of the book shows instead. */
	.scroll-box.turning :global(.pdfViewer) {
		visibility: hidden;
	}

	/* A spread: two pages meeting at the spine. */
	.scroll-box :global(.pdfViewer .spread) {
		position: relative;
		z-index: 0;
		display: flex;
		justify-content: center;
		width: fit-content;
		margin: 0 auto;
	}
	/* The leather cover they lie in, showing round the edges. */
	.scroll-box :global(.pdfViewer .spread:not(:has([data-page-number='1']))::before) {
		content: '';
		position: absolute;
		inset: -9px -11px;
		z-index: -1;
		border-radius: 5px;
		background: url('./art/leather.webp') 0 0 / 550px;
		box-shadow: var(--board-edge), var(--book-shadow);
	}
	/* The bookmark, as in the emblem, hanging from the spine. */
	.scroll-box :global(.pdfViewer .spread:not(:has([data-page-number='1']))::after) {
		content: '';
		position: absolute;
		top: 100%;
		left: calc(50% - 9px);
		z-index: -2;
		width: 18px;
		height: 36px;
		background: var(--bookmark);
		clip-path: polygon(0 0, 100% 0, 100% 100%, 50% 76%, 0 100%);
	}
	/* Until pdf.js has drawn a page, it shows as plain parchment, not white. */
	.scroll-box :global(.pdfViewer .spread .page),
	.scroll-box :global(.pdfViewer .page) {
		margin: 0 auto;
		background-color: #dcc595;
	}
	/* The cover has no leather round it: it is the leather. */
	.scroll-box :global(.pdfViewer .page[data-page-number='1']) {
		box-shadow: var(--book-shadow);
	}
	/* A single page has the leather round it, without the spread's bookmark. */
	.scroll-box:not(.two-pages) :global(.pdfViewer > .page:not([data-page-number='1'])::before) {
		content: '';
		position: absolute;
		inset: -7px;
		z-index: -1;
		border-radius: 5px;
		background: url('./art/leather.webp') 0 0 / 550px;
		box-shadow: var(--board-edge), var(--book-shadow);
	}
	.scroll-box :global(.pdfViewer .page[data-page-number='1']) {
		transform: scale(var(--cover-stretch, 1));
	}
	.scroll-box:not(.two-pages) :global(.pdfViewer .page[data-page-number='1']) {
		border-radius: 5px;
		overflow: hidden;
	}
	.scroll-box.two-pages :global(.pdfViewer .page[data-page-number='1']) {
		border-radius: 0 5px 5px 0;
		overflow: hidden;
	}
	/* The last page lies on the left, and the inside of the back cover shows
	   on the right. */
	.scroll-box :global(.pdfViewer .spread:not(:has([data-page-number='1'])) .page:only-child) {
		margin-right: var(--page-width);
	}
	.scroll-box
		:global(.pdfViewer .spread:not(:has([data-page-number='1'])) .page:only-child::before) {
		content: '';
		position: absolute;
		top: 0;
		left: 100%;
		width: 100%;
		height: 100%;
		background: var(--endpaper);
	}
	/* The spine: each page darkens towards the fold. (pdf.js uses the same
	   ::after for a loading picture and hides it once a page is drawn, so
	   what it sets is set back.) */
	.scroll-box :global(.pdfViewer .spread .page:not([data-page-number='1'])::after) {
		content: '';
		position: absolute;
		top: 0;
		right: 0;
		bottom: 0;
		left: auto;
		z-index: 1;
		display: block;
		width: 9%;
		height: auto;
		background: linear-gradient(to left, rgb(40 20 5 / 0.45), rgb(40 20 5 / 0.12) 35%, transparent);
		pointer-events: none;
	}
	.scroll-box :global(.pdfViewer .spread .page:nth-child(2)::after) {
		right: auto;
		left: 0;
		transform: scaleX(-1);
	}

	/* --- Along the top: lettering and line icons, with nothing round them. --- */

	button,
	.back {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		margin: 0;
		padding: 0;
		border: none;
		background: none;
		color: inherit;
		font: inherit;
		cursor: pointer;
		transition: color 0.15s;
	}
	button:disabled {
		opacity: 0.35;
		cursor: default;
	}
	/* Not on touch screens, where the last button tapped would stay lit. */
	@media (hover: hover) {
		button:hover:not(:disabled),
		.back:hover {
			color: var(--gold);
		}
	}
	button:focus-visible,
	a:focus-visible,
	input:focus-visible {
		outline: 2px solid var(--gold);
		outline-offset: 2px;
	}
	svg {
		display: block;
		fill: none;
		stroke: currentColor;
		stroke-width: 1.5;
		stroke-linecap: round;
		stroke-linejoin: round;
	}

	.top {
		position: absolute;
		inset: 0 0 auto;
		/* Over any card, however many times one has been picked up. */
		z-index: 1000;
		display: grid;
		grid-template-columns: 1fr minmax(0, auto) 1fr;
		align-items: center;
		height: var(--top);
		padding: 0 1.25rem;
		box-sizing: border-box;
	}
	.back {
		justify-self: start;
		gap: 0.6rem;
		height: 2.75rem;
		font-size: 1.05rem;
		text-decoration: none;
	}

	.sections {
		display: flex;
		gap: 1.25rem;
	}
	.sections button {
		position: relative;
		height: 2.75rem;
		color: rgb(246 232 200 / 0.72);
		font-size: 1rem;
		white-space: nowrap;
	}
	.sections .in-view {
		color: var(--gold);
	}
	/* The open sections are underlined in gold. */
	.sections .in-view::after {
		content: '';
		position: absolute;
		right: 0;
		bottom: 0.5rem;
		left: 0;
		height: 1.5px;
		background: currentColor;
	}

	.pages {
		display: none;
		align-items: center;
	}
	.pages button {
		width: 2.75rem;
		height: 2.75rem;
	}
	.pages-in-view {
		min-width: 11rem;
		text-align: center;
		line-height: 1.25;
		white-space: nowrap;
	}
	.section-names {
		display: block;
		overflow: hidden;
		color: var(--gold);
		font-size: 1.05rem;
		text-overflow: ellipsis;
	}
	.of {
		font-size: 0.85rem;
		color: rgb(246 232 200 / 0.75);
	}

	.tools,
	.zoom,
	.search {
		display: flex;
		align-items: center;
	}
	.tools {
		justify-self: end;
	}
	.tools button {
		width: 2.5rem;
		height: 2.75rem;
	}
	.tools .zoom-value {
		width: 3.25rem;
	}
	.searching .zoom,
	.searching .full-screen {
		display: none;
	}
	.search input {
		width: 10rem;
		min-width: 0;
		height: 2rem;
		margin: 0;
		padding: 0;
		border: none;
		border-bottom: 1.5px solid var(--gold);
		border-radius: 0;
		outline: none;
		background: none;
		color: inherit;
		font: inherit;
		/* Any smaller and an iPhone zooms the page when it is tapped. */
		font-size: 1rem;
	}
	.search input::placeholder {
		color: rgb(246 232 200 / 0.65);
	}
	.search input::-webkit-search-cancel-button {
		display: none;
	}
	.search-count {
		min-width: 4.25rem;
		text-align: right;
		font-size: 0.9rem;
		white-space: nowrap;
	}

	/* --- Turning the page: an arrow down each side. --- */

	.turn {
		position: absolute;
		top: calc(50% + var(--top) / 2);
		z-index: 1;
		width: 4rem;
		height: 10rem;
		margin-top: -5rem;
		color: var(--gold);
	}
	.turn svg {
		width: 1.75rem;
		height: 3.5rem;
		transition: transform 0.2s;
	}
	.turn-back {
		left: 0.5rem;
	}
	.turn-on {
		right: 0.5rem;
	}
	.turn:disabled {
		visibility: hidden;
	}
	@media (hover: hover) {
		.turn:hover {
			color: var(--parchment);
		}
		.turn-back:hover svg {
			transform: translateX(-4px);
		}
		.turn-on:hover svg {
			transform: translateX(4px);
		}
	}

	.passes {
		position: absolute;
		right: 0;
		bottom: 0.8rem;
		left: 0;
		margin: 0;
		font-size: 1.2rem;
		line-height: 1.25;
		text-align: center;
		pointer-events: none;
	}
	.passes strong {
		display: block;
		color: var(--gold);
		font-size: 2rem;
		line-height: 1.1;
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
		padding: 0 2rem;
		text-align: center;
		pointer-events: none;
	}
	.status p {
		margin: 0;
		color: var(--gold);
		font-size: 1.25rem;
	}
	.progress {
		width: min(160px, 40vw);
		height: 1.5px;
		background: rgb(220 183 101 / 0.25);
	}
	.progress span {
		display: block;
		height: 100%;
		background: var(--gold);
		transform-origin: left;
		transition: transform 0.4s ease-out;
	}

	/* --- Narrower windows, and an open search: the open section and its
	   pages, instead of the whole list. --- */

	.searching .sections {
		display: none;
	}
	.searching .pages {
		display: flex;
	}
	/* 1400px at the usual text size. In em, so that larger text, set in the
	   browser, gets the short bar on wider windows too. */
	@media (max-width: 87.5em) {
		.sections {
			display: none;
		}
		.pages {
			display: flex;
		}
		.pages-in-view {
			width: 19rem;
		}
		/* Small enough for three sections' names side by side. */
		.section-names {
			font-size: 0.92rem;
		}
	}

	/* --- Phones: one page at a time, turned by swiping or from the foot of
	   the screen, in reach of a thumb. Zooming is by pinching or a double
	   tap, and iPhones don't let a page go full screen, so those buttons go,
	   and so do the arrows in the margins. An open search takes the whole
	   top. --- */

	@media (max-width: 880px) {
		.table {
			--top: 3.25rem;
		}
		.scroll-box {
			bottom: 4rem;
			/* No double-tap zoom of the browser's own. */
			touch-action: pan-x pan-y;
		}
		/* Nothing to scroll: a finger turns the page. */
		.scroll-box.fitted {
			touch-action: none;
		}
		.top {
			grid-template-columns: auto 1fr;
			padding: 0 0.5rem 0 1rem;
		}
		.pages {
			position: fixed;
			inset: auto 0 0;
			justify-content: space-between;
			height: 4rem;
		}
		.pages button {
			width: 4.5rem;
			height: 100%;
			color: var(--gold);
		}
		.section-names {
			font-size: 1.05rem;
		}
		.passes {
			bottom: 4.2rem;
			font-size: 1rem;
		}
		/* As big as fits on one line. */
		.passes strong {
			font-size: min(4.9vw, 1.9rem);
		}
		.passes.cards-below {
			display: none;
		}
		.tools .zoom,
		.tools .full-screen,
		.turn,
		.searching .back {
			display: none;
		}
		.searching .tools {
			grid-column: 1 / -1;
			justify-self: stretch;
		}
		.search {
			flex: 1;
			min-width: 0;
		}
		.search input {
			flex: 1;
			width: auto;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.scroll-box {
			animation: none;
		}
	}
</style>
