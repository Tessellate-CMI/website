<script lang="ts">
	// The gallery's photos, each on its own billboard in the world. A photo
	// opens larger in a dialog, where the arrow keys step through them and
	// Escape closes it.
	import type { Picture } from '@sveltejs/enhanced-img';
	import { pages } from '#lib/content/pages.ts';

	// Every photo in src/lib/assets/gallery that has a caption in pages.ts,
	// in file-name order. They are resized and turned into AVIF and WebP when
	// the site is built.
	const modules = import.meta.glob<Picture>('../assets/gallery/*.{avif,jpg,jpeg,png,webp}', {
		eager: true,
		import: 'default',
		query: { enhanced: true, w: '1800;1200;800;400' }
	});
	const { captions, more } = pages.gallery.photos;
	const photos = Object.entries(modules)
		.map(([path, src]) => ({
			name: path
				.split('/')
				.pop()!
				.replace(/\.[^.]+$/, ''),
			src
		}))
		.filter((p) => captions[p.name])
		.sort((a, b) => a.name.localeCompare(b.name))
		.map((p) => ({ ...p, caption: captions[p.name] }));

	const pad = (n: number) => String(n).padStart(2, '0');

	let dialog: HTMLDialogElement;
	let open = $state(-1);
	const shown = $derived(photos[open]);

	function show(n: number) {
		open = n;
		if (!dialog.open) dialog.showModal();
	}
	const step = (d: number) => show((open + d + photos.length) % photos.length);
	function key(e: KeyboardEvent) {
		if (e.key === 'ArrowRight') step(1);
		else if (e.key === 'ArrowLeft') step(-1);
		else return;
		e.preventDefault();
	}
	// A click on the backdrop (the dialog itself, outside the photo) closes it.
	function backdrop(e: MouseEvent) {
		if (e.target === dialog) dialog.close();
	}
</script>

<ul class="photos">
	{#each photos as photo, n (photo.name)}
		<!-- Each photo is a block of its own, so it stands on its own board. -->
		<li data-keep>
			<button type="button" class="print" onclick={() => show(n)}>
				<span class="shot">
					<enhanced:img
						src={photo.src}
						alt={photo.caption}
						sizes="(min-width: 801px) 28vw, (min-width: 600px) 40vw, 42vw"
						loading="lazy"
					/>
				</span>
				<span class="label"><span class="muted">{pad(n + 1)}</span>{photo.caption}</span>
			</button>
		</li>
	{/each}
	<li data-keep>
		<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- outside the site -->
		<a class="print more" href={more.href} target="_blank" rel="noopener">
			<span class="shot"><span class="h3">{more.label} →</span></span>
			<span class="label"><span class="muted">{pad(photos.length + 1)}</span>{more.handle}</span>
		</a>
	</li>
</ul>

<dialog
	class="viewer"
	bind:this={dialog}
	onclose={() => (open = -1)}
	onkeydown={key}
	onclick={backdrop}
	aria-label="Photo"
>
	{#if shown}
		<figure>
			<enhanced:img src={shown.src} alt={shown.caption} sizes="90vw" />
			<figcaption class="label">
				<span>{shown.caption}</span>
				<span class="muted">{open + 1} / {photos.length}</span>
			</figcaption>
		</figure>
		<div class="controls">
			<button type="button" class="btn" onclick={() => step(-1)} aria-label="Previous photo"
				>←</button
			>
			<button type="button" class="btn" onclick={() => step(1)} aria-label="Next photo">→</button>
			<button type="button" class="btn pink" onclick={() => dialog.close()}>Close</button>
		</div>
	{/if}
</dialog>
