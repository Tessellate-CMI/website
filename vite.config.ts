import { enhancedImages } from '@sveltejs/enhanced-img';
import tailwindcss from '@tailwindcss/vite';
import adapter from '@sveltejs/adapter-static';
import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig } from 'vite';

// Set BASE_PATH (e.g. "/tesellate-website") when the site is served from a sub-path,
// such as a GitHub Pages project site. Leave it unset for a custom domain.
const base = (process.env.BASE_PATH ?? '') as '' | `/${string}`;

export default defineConfig({
	plugins: [
		enhancedImages(),
		tailwindcss(),
		sveltekit({
			compilerOptions: {
				// Force runes mode for the project, except for libraries and STEMS
				// (routes/stems, lib/stems), which came over as it was, in Svelte 4's
				// syntax. Can be removed in svelte 6.
				runes: ({ filename }) => {
					const parts = filename.split(/[/\\]/);
					return parts.includes('node_modules') || parts.includes('stems') ? undefined : true;
				}
			},
			adapter: adapter({ fallback: '404.html' }),
			// Absolute paths: the default (relative) works the base out from the
			// page's address, so opened as tessellate.cmi.ac.in// every link
			// became //events, another host.
			paths: { base, relative: false }
		})
	]
});
