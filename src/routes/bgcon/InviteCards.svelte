<script lang="ts">
	// The cards that come with the rulebook: the invites and the discount
	// card. They lie face down, tucked under the book as cards are under a
	// game board. When a card's page is opened it slides part of the way out,
	// beside the page (below it on a phone). What to do with it is printed on its
	// back, so it says so until it is first turned over.
	//
	// Clicking a card draws it: it comes out, turns over and opens large.
	// Dragging it puts it anywhere on the table; dropped back at the book's
	// edge, it is tucked in again.
	//
	// This sits inside the book's scrolling box, so the cards scroll and zoom
	// with the book.
	import { tick } from 'svelte';
	import { cubicInOut, backOut } from 'svelte/easing';
	import { asset } from '$app/paths';

	// True while the whole book fits the window. Cards are then kept inside
	// the window; zoomed in, they may be out of sight like the pages are.
	// Two pages are open on a wide window, one on a phone.
	let { fitted, twoPages }: { fitted: boolean; twoPages: boolean } = $props();

	// Tuck is how far down the page's side the card is tucked in. X and y are
	// where the middle of a card that has been taken out is. All three are
	// fractions of the page's size; x and y go past 0 and 1 off the page.
	// Ratio is the picture's height over its width.
	let cards = $state(
		[
			{
				file: 'main-invite' as const,
				name: 'CMIBGCon invite',
				description:
					'You are invited to CMIBGCon. The CMI board game club is hosting a convention for all the core board gamers on 23rd and 24th January. No wasted shelf space, only a curated library of the club’s most favourite games! Come join us for two days of heavy gaming, game jams, TTRPGs, social deduction, quizzes, meet and greet and more! Visit https://tessellate.cmi.ac.in/bgcon. Official Instagram: @cmi.bgc. Artwork by @bluescar_18.',
				ratio: 2262 / 1600,
				page: 5,
				tuck: 0.74,
				tilt: 3
			},
			{
				file: 'game-jam' as const,
				name: 'Game Jam invite',
				description:
					'CMIBGCon Game Jam. You’ve been invited to participate in the CMIBGCon Game Jam! Come join us for a session on game design by Sidhant Chand, the designer of Tycoon: India 1981, and then make your own mini game based on the given prompts!',
				ratio: 3326 / 2400,
				page: 4,
				tuck: 0.27,
				tilt: -4
			},
			{
				file: 'discount' as const,
				name: 'Discount card',
				description:
					'CMIBGCon discount card, from Rivolt Games: 10% off, starting 26th December. Pre-order on rivolt.games, get 10% off at CMIBGCon. Artwork by Sanija Jain.',
				ratio: 1028 / 755,
				page: 6,
				tuck: 0.74,
				tilt: -3
			},
			{
				file: 'cafe-invite' as const,
				name: 'Café hosted table invite',
				description:
					'Café hosted table invite. We invite you to host a table at the CMI Board Game Convention. We will provide a table dedicated to your table with your café’s banner on it and an additional 2 free 2-day passes. We would like you to: 1. Table 4 games on the 23rd of January and 4 games on the 24th of January. 2. Upload a short format video on your Instagram; we will provide the content for the post. 3. Circulate physical CMIBGCon advertisements at your café. Artwork by Sanija Jain.',
				ratio: 2494 / 1800,
				page: 7,
				tuck: 0.27,
				tilt: 4
			}
		].map((card) => ({
			...card,
			x: 0,
			y: 0,
			tucked: true,
			touched: false,
			showing: false,
			left: 0,
			top: 0,
			width: 0,
			// From its tucked place to all the way out, in pixels.
			outX: 0,
			outY: 0,
			// Drawn: all the way out, on its way to opening.
			drawn: false,
			// Going back: carried to the book's edge, to be tucked in.
			returning: false,
			order: 0
		}))
	);
	type Card = (typeof cards)[number];

	// A card's width, as a fraction of its page's.
	const cardWidth = 0.3;
	// How much of a card shows beside the book, tucked: its emblem and wording.
	const showingBeside = 0.72;
	// The leather cover sticks out this far beside the pages, in pixels.
	const coverRim = $derived(twoPages ? 11 : 7);
	// How far the pointer moves before a press counts as a drag, in pixels.
	const dragDistance = 6;

	let layer: HTMLDivElement;
	let topOrder = 0;

	// Puts every card in its place. Called whenever the pages have moved,
	// turned or changed size.
	export function placeCards() {
		for (const card of cards) placeCard(card);
	}

	function pageBox(card: Card) {
		const page = layer.parentElement!.querySelector(`.page[data-page-number="${card.page}"]`);
		return page?.getBoundingClientRect();
	}

	function placeCard(card: Card) {
		const page = pageBox(card);
		card.showing = !!page;
		if (!page) return;
		const origin = layer.getBoundingClientRect();
		card.width = page.width * cardWidth;
		if (fitted && twoPages)
			card.width = Math.min(card.width, roomBeside(card, page) / showingBeside);
		let [middleX, middleY] = [page.left + card.x * page.width, page.top + card.y * page.height];
		if (card.tucked) [middleX, middleY] = tuckedPlace(card, page);
		else if (fitted) [middleX, middleY] = keepInside(card, middleX, middleY);
		card.left = middleX - origin.left;
		card.top = middleY - origin.top;
	}

	// Where a tucked card's middle is. More than half of it shows, or as much
	// as there is room for.
	function tuckedPlace(card: Card, page: DOMRect) {
		const table = layer.parentElement!.getBoundingClientRect();
		const height = card.width * card.ratio;
		if (!twoPages) {
			const room = fitted ? table.bottom - page.bottom - coverRim - 8 : height;
			const showing = Math.min(height * 0.5, room);
			card.outX = 0;
			card.outY = height - showing + 14;
			return [page.left + page.width * 0.22, page.bottom + coverRim + showing - height / 2];
		}
		// Even pages are on the left, so their cards come out on the left.
		const onLeft = card.page % 2 === 0;
		// Small cards come out further: their wording takes up more of them.
		const showing = Math.max(card.width * showingBeside, card.width / 2 + 34);
		const side = onLeft ? -1 : 1;
		card.outX = side * (card.width - showing + 14);
		card.outY = 0;
		const edge = onLeft ? page.left - coverRim : page.right + coverRim;
		return [edge + side * (showing - card.width / 2), page.top + page.height * card.tuck];
	}

	// The room between the book and the window's edge, on the card's side.
	function roomBeside(card: Card, page: DOMRect) {
		const table = layer.parentElement!.getBoundingClientRect();
		const room = card.page % 2 === 0 ? page.left - table.left : table.right - page.right;
		return room - coverRim - 14;
	}

	// The nearest place to this one where the card is all on the table, clear of
	// the bars, with room to spare for its tilted corners and the scrollbar.
	function keepInside(card: Card, middleX: number, middleY: number) {
		const table = layer.parentElement!.getBoundingClientRect();
		const roomX = card.width * 0.54 + 4;
		const roomY = card.width * card.ratio * 0.54 + 4;
		return [
			Math.min(Math.max(middleX, table.left + roomX), table.right - roomX),
			Math.min(Math.max(middleY, table.top + roomY), table.bottom - roomY)
		];
	}

	// --- Dragging. ---

	// The card being pressed, and where the pointer is from its middle.
	let held: Card | null = $state(null);
	let dragging = $state(false);
	let pointerId = 0;
	let startX = 0;
	let startY = 0;
	let fromMiddleX = 0;
	let fromMiddleY = 0;

	function pickUp(event: PointerEvent, card: Card) {
		if (event.button !== 0 || held || card.returning) return;
		(event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
		const origin = layer.getBoundingClientRect();
		held = card;
		dragging = false;
		pointerId = event.pointerId;
		startX = event.clientX;
		startY = event.clientY;
		fromMiddleX = event.clientX - origin.left - card.left;
		fromMiddleY = event.clientY - origin.top - card.top;
		card.order = ++topOrder;
	}

	function drag(event: PointerEvent) {
		if (!held || event.pointerId !== pointerId) return;
		const moved = Math.hypot(event.clientX - startX, event.clientY - startY);
		if (!dragging && moved < dragDistance) return;
		dragging = true;
		held.touched = true;

		const page = pageBox(held);
		if (!page) return;
		if (held.tucked) uncover(held, event.currentTarget as HTMLElement);
		held.tucked = false;
		const [middleX, middleY] = keepInside(
			held,
			event.clientX - fromMiddleX,
			event.clientY - fromMiddleY
		);
		held.x = (middleX - page.left) / page.width;
		held.y = (middleY - page.top) / page.height;
		placeCard(held);
	}

	// A card dragged from under the book is on top of it at once. The part that
	// was hidden is wiped in, rather than popping up.
	function uncover(card: Card, button: HTMLElement) {
		if (stillness()) return;
		// OutX and outY are the hidden part's size, and 14 pixels to clear the book.
		const right = card.outX < 0 ? -card.outX - 14 : -40;
		const left = card.outX > 0 ? card.outX - 14 : -40;
		const hiddenTop = card.outY > 0 ? card.outY - 14 : -40;
		button.parentElement!.animate(
			[
				{ clipPath: `inset(${hiddenTop}px ${right}px -40px ${left}px)` },
				{ clipPath: 'inset(-40px)' }
			],
			{ duration: 220, easing: 'ease-out' }
		);
	}

	function putDown(event: PointerEvent) {
		if (!held || event.pointerId !== pointerId) return;
		const card = held;
		held = null;
		// A press that didn't move opens the card. This doesn't wait for the
		// click: phones leave that out for a tap soon after a drag.
		if (event.type === 'pointerup' && !dragging) openCard(card);
		if (dragging) tuckIfNear(card);
	}

	// A card let go near the place it was tucked goes back there.
	function tuckIfNear(card: Card) {
		const page = pageBox(card);
		if (!page) return;
		const [tuckedX, tuckedY] = tuckedPlace(card, page);
		const away = Math.hypot(
			page.left + card.x * page.width - tuckedX,
			page.top + card.y * page.height - tuckedY
		);
		if (away < card.width * 0.5) tuckIn(card);
	}

	// Carries a card from where it was dropped to just beside the book, then
	// lets it slide under.
	async function tuckIn(card: Card) {
		const [droppedX, droppedY] = [card.left, card.top];
		card.tucked = true;
		placeCard(card);
		if (stillness()) return;
		card.returning = true;
		card.drawn = true;
		await tick();
		const place = layer.querySelector(`[data-card="${card.file}"]`)!;
		const middle = 'translate(-50%, -50%)';
		await place.animate(
			[
				{ transform: `${middle} translate(${droppedX - card.left}px, ${droppedY - card.top}px)` },
				{ transform: `${middle} translate(${card.outX}px, ${card.outY}px)` }
			],
			{ duration: 260, easing: 'cubic-bezier(0.3, 0, 0.3, 1)' }
		).finished;
		card.returning = false;
		card.drawn = false;
	}

	// A tucked card slides out from under the book when its page opens, once
	// the page has finished turning, and back in when it closes.
	const stillness = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
	function slideOut(_: Element, card: Card) {
		return {
			delay: stillness() ? 0 : twoPages ? 850 : 700,
			duration: stillness() ? 0 : 550,
			easing: backOut,
			css: (t: number) => slidePose(card, t)
		};
	}
	function slideIn(_: Element, card: Card) {
		return {
			duration: stillness() ? 0 : 320,
			easing: cubicInOut,
			css: (t: number) => slidePose(card, t)
		};
	}
	function slidePose(card: Card, t: number) {
		if (!card.tucked) return `opacity: ${Math.min(1, t)}`;
		const inX = twoPages ? (card.page % 2 === 0 ? 1 : -1) * card.width * (1 - t) : 0;
		const inY = twoPages ? 0 : -card.width * (1 - t);
		return `transform: translate(-50%, -50%) translate(${inX}px, ${inY}px)`;
	}

	// --- Opening a card large. ---

	let opened: Card | null = $state(null);
	let dialog: HTMLDialogElement;
	let largeCard: HTMLDivElement | undefined = $state();
	let closing = $state(false);
	let openedAt = 0;

	// Clicks from the keyboard, which have detail 0. Presses are handled as
	// the pointer is let go, in putDown.
	function clickCard(event: MouseEvent, card: Card) {
		if (event.detail === 0) openCard(card);
	}

	async function openCard(card: Card) {
		if (opened || card.drawn) return;
		const faceDown = !card.touched;
		// First out from under the book...
		if (card.tucked && !stillness()) {
			card.drawn = true;
			await new Promise((done) => setTimeout(done, 240));
		}
		// ...then up, turning over if it was face down.
		card.touched = true;
		opened = card;
		openedAt = performance.now();
		await tick();
		dialog.showModal();
		flyOut(card, faceDown);
	}

	// The click that ends the opening press can land on the large card, so
	// clicks just after opening don't close it.
	function clickDialog() {
		if (performance.now() - openedAt > 350) closeCard();
	}

	async function closeCard() {
		if (!opened || closing) return;
		closing = true;
		await flyBack(opened)?.finished;
		closing = false;
		// Back at the book, a tucked card slides in under it again.
		opened.drawn = false;
		dialog.close();
	}

	// Where the large card is when it matches the small one on the table.
	function onTable(card: Card) {
		const origin = layer.getBoundingClientRect();
		const outX = card.drawn ? card.outX : 0;
		const outY = card.drawn ? card.outY : 0;
		const moveX = origin.left + card.left + outX - window.innerWidth / 2;
		const moveY = origin.top + card.top + outY - window.innerHeight / 2;
		const scale = card.width / largeCard!.offsetWidth;
		return `translate(${moveX}px, ${moveY}px) rotate(${card.tilt}deg) scale(${scale})`;
	}
	const inTheMiddle = 'translate(0, 0) rotate(0deg) scale(1)';

	function flyOut(card: Card, turnOver: boolean) {
		if (!largeCard || stillness()) return;
		largeCard.animate(
			[
				{ transform: `${onTable(card)} rotateY(${turnOver ? -180 : 0}deg)` },
				{ transform: `${inTheMiddle} rotateY(0deg)` }
			],
			{ duration: turnOver ? 750 : 420, easing: 'cubic-bezier(0.3, 0.7, 0.2, 1)' }
		);
	}

	// Back to the table: off gently, and down gently.
	function flyBack(card: Card) {
		if (!largeCard || stillness()) return;
		return largeCard.animate([{ transform: inTheMiddle }, { transform: onTable(card) }], {
			duration: 460,
			easing: 'cubic-bezier(0.45, 0, 0.2, 1)',
			fill: 'forwards'
		});
	}
</script>

<!-- The back of every card: the booklet's leather and emblem, and on the ones
     on the table, what to do with them. -->
{#snippet cardBack(wording = '')}
	<div class="face back">
		<svg viewBox="0 0 60 84" aria-hidden="true">
			<path class="line" d="M4 4h52v76H4z" />
			<path class="line" d="M20 24.7h20l10 17.3-10 17.3H20L10 42z" />
			<path class="ribbon" d="M26 24.7h8v17l-4-3.6-4 3.6z" />
		</svg>
		<span class="wording" class:one-line={!twoPages} aria-hidden="true">{wording}</span>
	</div>
{/snippet}

<div class="invite-cards" bind:this={layer}>
	{#each cards as card (card.file)}
		{#if card.showing}
			<div
				class="place"
				data-card={card.file}
				class:drawn={card.drawn}
				class:tucked={card.tucked}
				in:slideOut={card}
				out:slideIn={card}
				style:left="{card.left}px"
				style:top="{card.top}px"
				style:width="{card.width}px"
				style:--card-width="{card.width}px"
				style:--out-x="{card.outX}px"
				style:--out-y="{card.outY}px"
				style:z-index={card.tucked && !card.returning ? 0 : card.order + 2}
			>
				<button
					class="card"
					class:face-up={card.touched}
					class:lifted={held === card && dragging}
					class:away={opened === card}
					style:--tilt="{card.tilt}deg"
					style:aspect-ratio={1 / card.ratio}
					aria-label="{card.name}: open"
					onpointerdown={(event) => pickUp(event, card)}
					onpointermove={drag}
					onpointerup={putDown}
					onpointercancel={putDown}
					onclick={(event) => clickCard(event, card)}
				>
					<div class="faces">
						{@render cardBack('click or\u00a0move')}
						<img
							class="face"
							src={asset(`bgcon/cards/${card.file}-small.webp`)}
							alt=""
							draggable="false"
						/>
					</div>
				</button>
			</div>
		{/if}
	{/each}
</div>

<!-- Keys pressed here stay here, so the arrows don't turn the page behind. -->
<dialog
	bind:this={dialog}
	class:closing
	aria-label={opened?.name}
	onclick={clickDialog}
	onkeydown={(event) => event.stopPropagation()}
	oncancel={(event) => {
		event.preventDefault();
		closeCard();
	}}
	onclose={() => (opened = null)}
>
	{#if opened}
		<!-- The small picture shows until the large one has loaded. -->
		<div class="large" bind:this={largeCard} style:--ratio={opened.ratio}>
			{@render cardBack()}
			<img
				class="face"
				style:background-image="url({asset(`bgcon/cards/${opened.file}-small.webp`)})"
				src={asset(`bgcon/cards/${opened.file}.webp`)}
				alt={opened.description}
			/>
		</div>
		<button class="close" aria-label="Close the card" title="Close">
			<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
				<path d="m3 3 10 10M13 3 3 13" />
			</svg>
		</button>
	{/if}
</dialog>

<style>
	/* A point at the book's top left corner; the cards are placed from it. It
	   has no z-index, so each card can be under the book or over it. */
	.invite-cards {
		position: absolute;
		top: 0;
		left: 0;
		width: 0;
		height: 0;
	}
	.place {
		position: absolute;
		transform: translate(-50%, -50%);
		transition: transform 0.38s cubic-bezier(0.4, 0, 0.2, 1);
	}
	/* A tucked card comes out a little under the pointer, and all the way
	   when it is drawn. */
	@media (hover: hover) {
		.place.tucked:hover {
			transform: translate(-50%, -50%)
				translate(calc(var(--out-x) * 0.35), calc(var(--out-y) * 0.35));
		}
	}
	.place.tucked.drawn {
		transition: transform 0.22s cubic-bezier(0.3, 0.7, 0.3, 1);
		transform: translate(-50%, -50%) translate(var(--out-x), var(--out-y));
	}

	.card {
		display: block;
		width: 100%;
		margin: 0;
		padding: 0;
		border: none;
		border-radius: calc(var(--card-width) * 0.03);
		background: none;
		cursor: grab;
		/* A finger on a card drags it, and does nothing else. */
		touch-action: none;
		user-select: none;
		-webkit-user-select: none;
		-webkit-touch-callout: none;
		transform: rotate(var(--tilt));
		perspective: 900px;
		transition: transform 0.25s cubic-bezier(0.2, 0.8, 0.3, 1.2);
	}
	.card.lifted {
		cursor: grabbing;
		transform: rotate(0deg) scale(1.08);
	}
	.card.away {
		opacity: 0;
	}
	.card:focus-visible {
		outline: 2px solid var(--gold);
		outline-offset: 8px;
	}

	/* The two sides of a card. It lies back up until it is first touched. */
	.faces {
		position: relative;
		height: 100%;
		transform: rotateY(180deg);
		transform-style: preserve-3d;
		transition: transform 0.5s cubic-bezier(0.3, 0.7, 0.3, 1);
		pointer-events: none;
	}
	.face-up .faces {
		transform: none;
	}
	.face {
		position: absolute;
		inset: 0;
		display: block;
		width: 100%;
		height: 100%;
		border-radius: calc(var(--card-width) * 0.03);
		backface-visibility: hidden;
		/* The white edge of a printed card, then its shadow. */
		box-shadow:
			0 0 0 calc(var(--card-width) * 0.03) #fffdf6,
			0 0 0 calc(var(--card-width) * 0.03 + 1px) rgb(60 35 10 / 0.35),
			0 5px 10px 3px rgb(20 8 2 / 0.4);
	}
	.lifted .face {
		box-shadow:
			0 0 0 calc(var(--card-width) * 0.03) #fffdf6,
			0 0 0 calc(var(--card-width) * 0.03 + 1px) rgb(60 35 10 / 0.25),
			0 24px 40px 6px rgb(20 8 2 / 0.5);
	}
	.back {
		background: url('./art/leather.webp') 50% 50% / 400px;
		transform: rotateY(180deg);
	}
	.back svg {
		width: 100%;
		height: 100%;
	}
	.line {
		fill: none;
		stroke: var(--gold);
		stroke-width: 1.2;
	}
	.ribbon {
		fill: var(--gold);
	}

	/* Under the emblem, in the part of the card that shows. */
	.wording {
		position: absolute;
		bottom: 8%;
		left: 50%;
		/* Two lines: 'click', then 'or move'. */
		width: 4.2em;
		color: var(--parchment);
		font-family: var(--lettering);
		font-size: max(0.8rem, calc(var(--card-width) * 0.088));
		line-height: 1.1;
		text-align: center;
		transform: translateX(-50%);
		transition: opacity 0.2s;
	}
	.wording.one-line {
		width: max-content;
	}
	.drawn .wording {
		opacity: 0;
	}

	/* --- The large card. --- */

	dialog {
		width: 100%;
		max-width: none;
		height: 100%;
		max-height: none;
		margin: 0;
		padding: 0;
		border: none;
		background: rgb(20 9 6 / 0.8);
		overflow: hidden;
		cursor: zoom-out;
		transition: background-color 0.4s;
		animation: darken 0.3s;
	}
	/* The table lightens again as the card goes back to it. */
	dialog.closing {
		background: transparent;
	}
	dialog.closing .close {
		visibility: hidden;
	}
	@keyframes darken {
		from {
			background: transparent;
		}
	}
	dialog[open] {
		perspective: 1800px;
		display: grid;
		place-items: center;
	}
	dialog::backdrop {
		background: none;
	}
	.large {
		--card-width: min(100vw - 2.5rem, (100dvh - 4rem) / var(--ratio));
		width: var(--card-width);
		aspect-ratio: 1 / var(--ratio);
		position: relative;
		transform-style: preserve-3d;
	}
	.large .face {
		background-size: cover;
		/* The same white edge as on the table, so it doesn't change on landing. */
		box-shadow:
			0 0 0 calc(var(--card-width) * 0.03) #fffdf6,
			0 20px 60px 0.6rem rgb(0 0 0 / 0.6);
	}
	.close {
		position: absolute;
		top: 1.25rem;
		right: 1.25rem;
		display: grid;
		place-items: center;
		width: 2.5rem;
		height: 2.5rem;
		padding: 0;
		border: none;
		border-radius: 50%;
		background: var(--night);
		color: var(--gold);
		cursor: pointer;
	}
	.close:hover {
		color: var(--parchment);
	}
	.close:focus-visible {
		outline: 2px solid var(--gold);
		outline-offset: 3px;
	}
	.close svg {
		fill: none;
		stroke: currentColor;
		stroke-width: 1.5;
		stroke-linecap: round;
	}

	@media (max-width: 880px) {
		.close {
			top: 0.75rem;
			right: 0.75rem;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.place,
		.card,
		.faces,
		.wording {
			transition: none;
		}
	}
</style>
