// Serves the page mockups (docs/mockups) and the scene code they import
// (src/lib/scene) from one port, so nothing loads cross-origin and three.js is
// bundled before the first page asks for it. Run `pnpm mockups`, then open
// http://localhost:5190/docs/mockups/v7/index.html.
import { defineConfig } from 'vite';

export default defineConfig({
	root: '.',
	appType: 'mpa',
	server: { port: 5190, strictPort: true },
	optimizeDeps: {
		entries: ['docs/mockups/v7/*.html', 'src/lib/scene/page-world.ts'],
		include: [
			'three',
			'three/addons/utils/BufferGeometryUtils.js',
			'three/addons/loaders/GLTFLoader.js'
		]
	}
});
