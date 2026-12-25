<script lang="ts" module>
	// The pages lying open: on a spread, left and right of the spine. The
	// cover has nothing on its left, and the last page nothing on its right.
	export type Spread = { left: number | null; right: number | null };
</script>

<script lang="ts">
	// Turns a page of the rulebook. The page is taken by its bottom corner and
	// peeled across: it folds along a slanted crease, which moves over the page
	// until the whole of it lies on the other side. The cover is a stiff board,
	// so it swings open instead.
	//
	// pdf.js swaps pages in one go. So while a page turns, the real book is
	// hidden and this draws a copy of it over the top: the book lying still,
	// and the turning page on a canvas above it, drawn by the graphics card (see
	// peel.ts). Once pdf.js has drawn the new pages, the copy goes away.
	//
	// A narrow window shows one page. There the turned page goes off to the
	// left, fading as it goes, and its back is bare.
	//
	// The copy must look exactly like the real book in +page.svelte, or it
	// jumps as one takes the other's place: change them together.
	import { onMount, tick } from 'svelte';
	import { createPeel, type Peel } from './peel.ts';

	let {
		picture,
		isDrawn,
		onlanded,
		turning = $bindable(false)
	}: {
		// A ready-made picture of a page, if there is one yet. It has the very
		// pixels pdf.js puts on screen, so it must be drawn at its own size.
		picture: (page: number) => HTMLCanvasElement | undefined;
		// Whether pdf.js has drawn a page.
		isDrawn: (page: number) => boolean;
		// Called when the paper has come to rest: true if the page was turned,
		// false if it was let go early and fell back.
		onlanded: (turned: boolean) => void;
		turning: boolean;
	} = $props();

	const parchment = [220, 197, 149] as [number, number, number];
	// How high the corner rises on its way over, as a fraction of the page's
	// width. More makes the crease slant more.
	const cornerRise = 0.24;
	// Room above and below the page for paper that rises past its edges.
	const roomAbove = 150;
	const roomBelow = 40;

	// The spine's place (in a narrow window, the page's left edge) and a page's
	// size, in CSS pixels in the window.
	let spineX = $state(0);
	let top = $state(0);
	let width = $state(0);
	let height = $state(0);
	// How far the leather shows round the pages.
	let rimX = $state(0);
	let rimY = $state(0);
	let onPhone = $state(false);
	let hasLeft = $state(false);
	let hasRight = $state(false);
	// The page turning is the cover.
	let isCover = $state(false);

	let stage: HTMLDivElement | undefined = $state();
	let leftCanvas: HTMLCanvasElement | undefined = $state();
	let rightCanvas: HTMLCanvasElement | undefined = $state();
	let coverLeaf: HTMLDivElement | undefined = $state();
	let coverFront: HTMLCanvasElement | undefined = $state();
	let coverBack: HTMLCanvasElement | undefined = $state();
	let coverShade: HTMLDivElement | undefined = $state();
	let openShadow: HTMLDivElement | undefined = $state();
	let bookmark: HTMLDivElement | undefined = $state();

	// The peeling page. It is made once: starting WebGL up is slow.
	let peel: Peel | null = null;
	onMount(() => {
		peel = createPeel(parchment);
		return () => peel?.destroy();
	});

	// Whether this browser can turn a page.
	export function canTurn() {
		return peel !== null && !peel.isLost();
	}
	// Gives the graphics card a page's picture ahead of its turn.
	export function getReady(page: number) {
		const image = picture(page);
		if (image && canTurn()) peel!.send(page, image);
	}

	type Turn = {
		from: Spread;
		to: Spread;
		forward: boolean;
		phone: boolean;
		// True if a finger is holding the page: it then goes where `follow` says
		// until `letGo`.
		held: boolean;
		place: { spineX: number; top: number; width: number; height: number };
		rim: { x: number; y: number };
	};
	let now: Turn;

	// Each turn has a number, so a new one stops the one before.
	let turnNumber = 0;
	// How much of the turn is done, from 0 to 1.
	let done = 0;
	let held = false;
	let ready = false;
	// False once the page has been let go too early to turn.
	let goingOver = true;

	export async function turn(options: Turn) {
		const thisTurn = ++turnNumber;
		now = options;
		done = 0;
		held = options.held;
		ready = false;
		goingOver = true;

		// Turning back is turning forward, played backwards.
		const { from, to, forward, phone } = options;
		const earlier = forward ? from : to;
		const later = forward ? to : from;
		({ spineX, top, width, height } = options.place);
		({ x: rimX, y: rimY } = options.rim);
		onPhone = phone;
		isCover = earlier.right === 1;
		hasLeft = earlier.left !== null;
		hasRight = later.right !== null;
		turning = true;
		await tick();
		if (thisTurn !== turnNumber) return;

		if (leftCanvas) drawPage(leftCanvas, earlier.left, 'left');
		if (rightCanvas) drawPage(rightCanvas, later.right, 'right');
		if (isCover) {
			drawCover();
			if (coverBack) drawPage(coverBack, later.left, 'left');
		} else {
			const back = phone ? null : later.left;
			for (const page of [earlier.right, back]) if (page !== null) getReady(page);
			peel!.start({
				width: peelBox.width,
				height: peelBox.height,
				origin: peelBox.origin,
				page: peelBox.page,
				sharpness: window.devicePixelRatio,
				single: phone,
				front: earlier.right,
				back
			});
		}
		pose();

		// The page starts to move once the drawing above is on screen.
		requestAnimationFrame(() =>
			requestAnimationFrame(() => {
				if (thisTurn !== turnNumber) return;
				ready = true;
				// A finger may have moved on, or let go, while the page was drawn.
				if (held) pose();
				else finish();
			})
		);
	}

	// Moves a held page to this much of its turn.
	export function follow(amount: number) {
		if (!held) return;
		done = Math.min(1, Math.max(0, amount));
		if (ready) requestAnimationFrame(pose);
	}

	// Lets go of a held page: it goes over, or falls back.
	export function letGo(goOver: boolean) {
		if (!held) return;
		held = false;
		goingOver = goOver;
		if (ready) finish();
	}

	// Moves the page the rest of the way by itself.
	function finish() {
		const thisTurn = turnNumber;
		const start = done;
		const end = goingOver ? 1 : 0;
		const wholeTurn = onPhone ? 700 : 850;
		const duration = wholeTurn * Math.max(0.35, Math.abs(end - start));

		// A slow frame holds the paper back rather than making it jump ahead.
		let elapsed = 0;
		let lastFrame = 0;
		function drawFrame(time: number) {
			if (thisTurn !== turnNumber) return;
			if (lastFrame) elapsed += Math.min(34, time - lastFrame);
			lastFrame = time;
			const t = Math.min(1, elapsed / duration);
			// From rest it speeds up and slows down; from a finger, only slows.
			const eased = start === 0 ? t ** 1.8 / (t ** 1.8 + (1 - t) ** 2.2) : 1 - (1 - t) ** 2;
			done = start + (end - start) * eased;
			pose();
			if (t < 1) {
				requestAnimationFrame(drawFrame);
				return;
			}
			onlanded(goingOver);
			waitForPages(thisTurn, goingOver ? now.to : now.from, performance.now() + 3000);
		}
		requestAnimationFrame(drawFrame);
	}

	// Takes the copy away once the real pages are there to be seen.
	function waitForPages(thisTurn: number, spread: Spread, giveUpAt: number) {
		if (thisTurn !== turnNumber) return;
		const pages = [spread.left, spread.right].filter((page) => page !== null);
		if (pages.every(isDrawn) || performance.now() > giveUpAt) turning = false;
		else requestAnimationFrame(() => waitForPages(thisTurn, spread, giveUpAt));
	}

	// Shows the book as it is at this moment. `over` is 0 with the page lying
	// on the right and 1 with it on the left.
	function pose() {
		if (!turning) return;
		const over = now.forward ? done : 1 - done;
		if (isCover) swingCover(over);
		else peelPage(over);
	}

	// --- The cover. ---

	function swingCover(over: number) {
		// Set on the cover alone: with depth on the whole book, Firefox redraws
		// all of it every frame, for every page.
		const depth = 'perspective(2200px)';
		coverShade!.style.opacity = String(Math.sin(Math.PI * over));
		if (onPhone) {
			// It is out of sight once it is edge on.
			coverLeaf!.style.transform = `${depth} rotateY(${-110 * over}deg)`;
			return;
		}
		coverLeaf!.style.transform = `${depth} rotateY(${-180 * over}deg)`;
		// The closed book lies in the middle of the window, so it slides across
		// as it opens.
		stage!.style.transform = `translateX(${(-(width + rimX) / 2) * (1 - over)}px)`;
		openShadow!.style.opacity = String(over);
		// The bookmark is hidden behind the closed book.
		bookmark!.style.transform = `translateY(${-45 * (1 - over)}px)`;
	}

	// --- Peeling a page. ---

	// The peeling page's canvas: room for the page on both sides of the spine,
	// as far as the window goes. Its edges are whole pixels both in CSS and on
	// screen, or it would be stretched to fit and the page would blur.
	let peelBox = $derived.by(() => {
		const sharpness = window.devicePixelRatio;
		// The fewest CSS pixels that are a whole number on screen: 4 at 1.25.
		let step = 1;
		while (step < 20 && Math.abs(step * sharpness - Math.round(step * sharpness)) > 0.001) step++;
		const down = (place: number) => Math.floor(place / step) * step;
		const up = (place: number) => Math.ceil(place / step) * step;
		const left = Math.max(0, down(spineX - width - 40));
		const above = down(top - roomAbove);
		const cssWidth = up(spineX + width + 40) - left;
		const cssHeight = up(top + height + roomBelow) - above;
		return {
			// In the window, in CSS pixels.
			left,
			top: above,
			cssWidth,
			cssHeight,
			// In screen pixels: the canvas, and the page on it.
			width: Math.round(cssWidth * sharpness),
			height: Math.round(cssHeight * sharpness),
			origin: {
				x: Math.round((spineX - left) * sharpness),
				y: Math.round((top - above) * sharpness)
			},
			page: { width: Math.round(width * sharpness), height: Math.round(height * sharpness) }
		};
	});

	function peelPage(over: number) {
		const page = peelBox.page;
		// Where the bottom corner has got to, on its way to the other side.
		const corner = {
			x: page.width * (1 - 2 * over),
			y: page.height - 4 * cornerRise * page.width * over * (1 - over)
		};
		// The crease is half way between where the corner was and where it is.
		// `across` points from the crease to where the corner was.
		const pulled = Math.hypot(page.width - corner.x, page.height - corner.y);
		peel!.draw({
			middle: { x: (page.width + corner.x) / 2, y: (page.height + corner.y) / 2 },
			across: pulled
				? { x: (page.width - corner.x) / pulled, y: (page.height - corner.y) / pulled }
				: { x: 1, y: 0 },
			pulled,
			// Shadows are deepest half way, and gone when the page lies flat.
			depth: over > 0 && over < 1 ? Math.sin(Math.PI * over) ** 0.6 : 0,
			solid: onPhone ? Math.min(1, (1 - over) / 0.35) : 1
		});
	}

	// Puts the peeling page's canvas in its place.
	function holdPeel(place: HTMLElement) {
		if (peel) place.append(peel.canvas);
	}

	// --- Drawing whole pages. ---

	// Draws a page, with the shadow at the spine if two pages are open.
	function drawPage(canvas: HTMLCanvasElement, page: number | null, side: 'left' | 'right') {
		const context = prepare(canvas, width, height);
		context.fillStyle = `rgb(${parchment.join(' ')})`;
		context.fillRect(0, 0, width, height);
		const image = page === null ? undefined : picture(page);
		if (image) context.drawImage(image, 0, 0, width, height);
		if (onPhone) return;

		const spine = side === 'left' ? width : 0;
		const inward = side === 'left' ? -0.09 * width : 0.09 * width;
		const shadow = context.createLinearGradient(spine, 0, spine + inward, 0);
		shadow.addColorStop(0, 'rgb(40 20 5 / 0.45)');
		shadow.addColorStop(0.35, 'rgb(40 20 5 / 0.12)');
		shadow.addColorStop(1, 'rgb(40 20 5 / 0)');
		context.fillStyle = shadow;
		context.fillRect(Math.min(spine, spine + inward), 0, Math.abs(inward), height);
	}

	// The cover is the size of the leather board, not of a page.
	let coverBox = $derived({
		left: onPhone ? -rimX : 0,
		width: onPhone ? width + 2 * rimX : width + rimX,
		height: height + 2 * rimY
	});
	function drawCover() {
		const context = prepare(coverFront!, coverBox.width, coverBox.height);
		context.fillStyle = '#5a2f16';
		context.fillRect(0, 0, coverBox.width, coverBox.height);
		const image = picture(1);
		if (!image) return;
		context.drawImage(image, 0, 0, coverBox.width, coverBox.height);
	}

	// Sizes a canvas for the screen's sharpness, to be drawn on in CSS pixels.
	function prepare(canvas: HTMLCanvasElement, cssWidth: number, cssHeight: number) {
		const sharpness = window.devicePixelRatio;
		canvas.width = Math.round(cssWidth * sharpness);
		canvas.height = Math.round(cssHeight * sharpness);
		const context = canvas.getContext('2d')!;
		context.scale(canvas.width / cssWidth, canvas.height / cssHeight);
		context.imageSmoothingQuality = 'high';
		return context;
	}
</script>

{#if turning}
	<div class="turner" class:phone={onPhone} aria-hidden="true">
		<div
			class="stage"
			bind:this={stage}
			style:left="{spineX}px"
			style:top="{top}px"
			style:height="{height}px"
			style:--page-width="{width}px"
			style:--rim-x="{rimX}px"
			style:--rim-y="{rimY}px"
		>
			{#if !onPhone}
				<div class="bookmark" bind:this={bookmark}></div>
			{/if}
			{#if isCover && !onPhone}
				<div class="shadow closed"></div>
				<div class="shadow" bind:this={openShadow}></div>
				<div class="half-board"><div class="board"></div></div>
			{:else}
				<div class="shadow"></div>
				<div class="board"></div>
			{/if}
			{#if !hasRight}
				<div class="endpaper"></div>
			{/if}
			{#if hasLeft}
				<canvas class="page left" bind:this={leftCanvas}></canvas>
			{/if}
			{#if hasRight}
				<canvas class="page" bind:this={rightCanvas}></canvas>
			{/if}
			{#if isCover}
				<div class="page cover-shade" bind:this={coverShade}></div>
				<div
					class="cover"
					bind:this={coverLeaf}
					style:left="{coverBox.left}px"
					style:width="{coverBox.width}px"
				>
					<canvas bind:this={coverFront}></canvas>
					{#if !onPhone}
						<div class="cover-back">
							<div class="board"></div>
							<canvas bind:this={coverBack}></canvas>
						</div>
					{/if}
				</div>
			{/if}
		</div>
		{#if !isCover}
			<div
				class="peel"
				{@attach holdPeel}
				style:left="{peelBox.left}px"
				style:top="{peelBox.top}px"
				style:width="{peelBox.cssWidth}px"
				style:height="{peelBox.cssHeight}px"
			></div>
		{/if}
	</div>
{/if}

<style>
	.turner {
		position: absolute;
		inset: 0;
		z-index: 2;
		overflow: hidden;
		pointer-events: none;
	}
	/* A line down the spine; everything is placed from it. */
	.stage {
		position: absolute;
		width: 0;
	}
	canvas {
		display: block;
		max-width: none;
	}
	.page {
		position: absolute;
		top: 0;
		left: 0;
		width: var(--page-width);
		height: 100%;
	}
	.page.left {
		left: calc(-1 * var(--page-width));
	}
	.peel {
		position: absolute;
	}
	.peel > :global(canvas) {
		display: block;
		width: 100%;
		height: 100%;
	}

	/* The leather boards, the bookmark, and the inside of the back cover, all
	   as in the real book. */
	.board,
	.shadow {
		position: absolute;
		top: calc(-1 * var(--rim-y));
		left: calc(-1 * var(--page-width) - var(--rim-x));
		width: calc(2 * var(--page-width) + 2 * var(--rim-x));
		height: calc(100% + 2 * var(--rim-y));
		border-radius: 5px;
	}
	.phone .board,
	.phone .shadow {
		left: calc(-1 * var(--rim-x));
		width: calc(var(--page-width) + 2 * var(--rim-x));
	}
	.board {
		background: url('./art/leather.webp') 0 0 / 550px;
		box-shadow: var(--board-edge);
	}
	.shadow {
		box-shadow: var(--book-shadow);
	}
	.shadow.closed {
		left: 0;
		width: calc(var(--page-width) + var(--rim-x));
	}
	/* Cuts the board at the spine: the other half is on the turning cover. */
	.half-board {
		position: absolute;
		top: calc(-1 * var(--rim-y));
		left: 0;
		width: calc(var(--page-width) + var(--rim-x));
		height: calc(100% + 2 * var(--rim-y));
		overflow: hidden;
	}
	.half-board .board {
		top: 0;
		height: 100%;
	}
	.bookmark {
		position: absolute;
		top: 100%;
		left: -9px;
		width: 18px;
		height: 36px;
		background: var(--bookmark);
		clip-path: polygon(0 0, 100% 0, 100% 100%, 50% 76%, 0 100%);
	}
	.endpaper {
		position: absolute;
		top: 0;
		left: 0;
		width: var(--page-width);
		height: 100%;
		background: var(--endpaper);
	}

	.cover {
		position: absolute;
		top: calc(-1 * var(--rim-y));
		height: calc(100% + 2 * var(--rim-y));
		transform-origin: 0 50%;
		transform-style: preserve-3d;
		will-change: transform;
	}
	.cover > canvas,
	.cover-back {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		border-radius: 0 5px 5px 0;
		backface-visibility: hidden;
	}
	.phone .cover > canvas {
		border-radius: 5px;
	}
	.cover-back {
		overflow: hidden;
		border-radius: 5px 0 0 5px;
		transform: rotateY(180deg);
	}
	.cover-back .board {
		top: 0;
		left: 0;
		height: 100%;
	}
	.cover-back canvas {
		position: absolute;
		top: var(--rim-y);
		left: var(--rim-x);
		width: var(--page-width);
		height: calc(100% - 2 * var(--rim-y));
	}
	/* The shadow the cover casts on the first page. */
	.cover-shade {
		opacity: 0;
		background: linear-gradient(to right, rgb(30 12 0 / 0.6), transparent 80%);
	}
</style>
