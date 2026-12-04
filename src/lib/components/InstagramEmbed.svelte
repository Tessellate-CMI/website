<script lang="ts">
	// Instagram posts or reels, side by side. Instagram's embed.js is large, so
	// it is only fetched once the embeds are about to scroll into view; until
	// then, or if it is blocked, each shows as a plain link to the post.
	import type { Attachment } from 'svelte/attachments';

	let { posts }: { posts: string[] } = $props();

	let script: Promise<void> | undefined;
	function load() {
		script ??= new Promise((done, fail) => {
			const el = document.createElement('script');
			el.src = 'https://www.instagram.com/embed.js';
			el.async = true;
			el.onload = () => done();
			el.onerror = () => fail(new Error('Instagram embed script failed to load'));
			document.body.append(el);
		});
		return script;
	}

	const lazy: Attachment<HTMLElement> = (node) => {
		const seen = new IntersectionObserver(
			(entries) => {
				if (!entries.some((e) => e.isIntersecting)) return;
				seen.disconnect();
				// Already on the page from an earlier visit: it only has to look
				// for the new blockquotes.
				(window.instgrm ? Promise.resolve() : load())
					.then(() => window.instgrm?.Embeds.process())
					.catch(() => {});
			},
			{ rootMargin: '600px' }
		);
		seen.observe(node);
		return () => seen.disconnect();
	};
</script>

<ul class="reels" {@attach lazy}>
	{#each posts as post, n (post)}
		<li>
			<blockquote class="instagram-media" data-instgrm-permalink={post} data-instgrm-version="14">
				<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- outside the site -->
				<a class="label ul" href={post} target="_blank" rel="noopener"
					>Watch reel {n + 1} on Instagram →</a
				>
			</blockquote>
		</li>
	{/each}
</ul>
