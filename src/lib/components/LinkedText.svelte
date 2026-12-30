<script lang="ts">
	// Text with links in it, each written [words](address).
	let { text }: { text: string } = $props();

	// Splits the text at its links. Every third piece from the first is plain
	// text; the two after it are a link's words and address.
	function pieces(text: string) {
		const parts = text.split(/\[(.+?)\]\((.+?)\)/);
		const out: { text: string; href?: string }[] = [];
		for (let i = 0; i < parts.length; i += 3) {
			out.push({ text: parts[i] });
			if (parts[i + 1]) out.push({ text: parts[i + 1], href: parts[i + 2] });
		}
		return out;
	}
</script>

{#each pieces(text) as piece, n (n)}{#if piece.href}<a
			href={piece.href}
			target="_blank"
			rel="external noopener">{piece.text}</a
		>{:else}{piece.text}{/if}{/each}
