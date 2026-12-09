// Compares how much a scrolling frame costs on two versions of the site, on
// this machine's real GPU: an "old" and a "new" dev server, run in turn
// (old, new, new, old, ...) so a busy moment on the machine hits both alike.
//
//   node tools/perf/frame-ab.mjs <old url> <new url> [path] [desktop|phone] [rounds]
//   node tools/perf/frame-ab.mjs http://localhost:5205 http://localhost:5204 /events phone 4
//
// Start the two servers first: the version to compare against in a git
// worktree (git worktree add ../old main; cd ../old; pnpm install; pnpm dev
// --port 5205) and this checkout (pnpm dev --port 5204).
//
// For each run it loads the page, waits for the world to settle, then
// scrolls 3 px a frame for 5 seconds and records, per frame:
//   cpu  the time spent in the page's requestAnimationFrame callbacks (ms)
//   gpu  the GPU time of the drawing those callbacks did, from WebGL timer
//        queries (EXT_disjoint_timer_query_webgl2) (ms)
// and prints the mean and median of each for both versions.
//
// "phone" is 390 x 844 at 3 device pixels per CSS pixel: a phone's
// resolution, but this machine's GPU. It shows what changed, not how fast a
// real phone is.
//
// Uses Playwright's Chromium (pnpm exec playwright install chromium), or the
// one at CHROMIUM_PATH. It must reach the real GPU: the script prints the GPU
// it got, and stops if that is SwiftShader (the CPU stand-in), whose timings
// mean nothing.

import { chromium } from '@playwright/test';

const [OLD, NEW, path = '/', device = 'desktop', rounds = '4'] = process.argv.slice(2);
if (!OLD || !NEW) {
	console.error(
		'usage: node tools/perf/frame-ab.mjs <old url> <new url> [path] [desktop|phone] [rounds]'
	);
	process.exit(1);
}

const devices = {
	// The owner's laptop screen.
	desktop: { viewport: { width: 1480, height: 898 }, deviceScaleFactor: 1.25 },
	phone: {
		viewport: { width: 390, height: 844 },
		deviceScaleFactor: 3,
		isMobile: true,
		hasTouch: true
	}
};

/** Runs in the page before its own code: wraps requestAnimationFrame and the WebGL draw calls. */
const probe = () => {
	const stats = { cpu: [], on: false };
	window.__perf = stats;

	// CPU: add up the time spent in every callback of one frame (they share its timestamp).
	let frameCpu = 0;
	let lastStamp = -1;
	const raf = window.requestAnimationFrame.bind(window);
	window.requestAnimationFrame = (callback) =>
		raf((stamp) => {
			if (stamp !== lastStamp) {
				if (lastStamp >= 0 && stats.on) stats.cpu.push(frameCpu);
				frameCpu = 0;
				lastStamp = stamp;
			}
			const start = performance.now();
			try {
				callback(stamp);
			} finally {
				frameCpu += performance.now() - start;
			}
		});

	// GPU: the first draw (or clear) in a callback starts a timer query; it
	// ends once that callback has returned (a microtask runs right after it).
	const pending = [];
	const gpuByFrame = new Map();
	const startTimer = (gl) => {
		if (gl.__query || !stats.on) return;
		gl.__timer ??= gl.getExtension('EXT_disjoint_timer_query_webgl2');
		if (!gl.__timer) return;
		const query = gl.createQuery();
		gl.beginQuery(gl.__timer.TIME_ELAPSED_EXT, query);
		gl.__query = query;
		queueMicrotask(() => {
			gl.endQuery(gl.__timer.TIME_ELAPSED_EXT);
			pending.push({ gl, query, frame: lastStamp });
			gl.__query = null;
		});
	};
	const P = WebGL2RenderingContext.prototype;
	for (const name of [
		'drawElements',
		'drawArrays',
		'drawElementsInstanced',
		'drawArraysInstanced',
		'clear'
	]) {
		const original = P[name];
		P[name] = function (...args) {
			startTimer(this);
			return original.apply(this, args);
		};
	}
	// Results arrive a few frames later.
	const collect = () => {
		for (let i = pending.length - 1; i >= 0; i--) {
			const { gl, query, frame } = pending[i];
			if (!gl.getQueryParameter(query, gl.QUERY_RESULT_AVAILABLE)) continue;
			// (A disjoint result, e.g. the GPU's clock changing, is thrown away.)
			if (!gl.getParameter(gl.__timer.GPU_DISJOINT_EXT)) {
				const ms = gl.getQueryParameter(query, gl.QUERY_RESULT) / 1e6;
				gpuByFrame.set(frame, (gpuByFrame.get(frame) ?? 0) + ms);
			}
			gl.deleteQuery(query);
			pending.splice(i, 1);
		}
		setTimeout(collect, 5);
	};
	collect();
	stats.gpuFrames = () => [...gpuByFrame.values()];
	stats.reset = () => {
		stats.cpu.length = 0;
		gpuByFrame.clear();
	};
};

const browser = await chromium.launch({
	executablePath: process.env.CHROMIUM_PATH || undefined,
	args: ['--use-angle=gl', '--enable-gpu', '--ignore-gpu-blocklist']
});

{
	const page = await browser.newPage();
	const gpu = await page.evaluate(() => {
		const gl = document.createElement('canvas').getContext('webgl2');
		const info = gl?.getExtension('WEBGL_debug_renderer_info');
		return info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : 'unknown';
	});
	console.log(`GPU: ${gpu}`);
	if (/swiftshader/i.test(gpu)) {
		console.error('No real GPU: timings would be meaningless.');
		process.exit(1);
	}
	await page.close();
}

/** One run: load the page, settle, scroll for 5 s, return each frame's cpu and gpu ms. */
async function run(base) {
	const context = await browser.newContext(devices[device]);
	await context.addInitScript(probe);
	const page = await context.newPage();
	await page.goto(base + path);
	await page.waitForFunction(() => !document.querySelector('[role=progressbar]'), null, {
		timeout: 90000
	});
	await page.waitForTimeout(4000);
	const result = await page.evaluate(async () => {
		const stats = window.__perf;
		stats.reset();
		stats.on = true;
		const end = performance.now() + 5000;
		await new Promise((done) => {
			const step = () => {
				window.scrollBy(0, 3);
				if (performance.now() < end) requestAnimationFrame(step);
				else done();
			};
			requestAnimationFrame(step);
		});
		stats.on = false;
		await new Promise((wait) => setTimeout(wait, 500));
		return { cpu: stats.cpu, gpu: stats.gpuFrames() };
	});
	await context.close();
	return result;
}

const mean = (a) => a.reduce((sum, x) => sum + x, 0) / a.length;
const median = (a) => [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)];
const summary = (r) => ({
	frames: r.cpu.length,
	cpuMean: +mean(r.cpu).toFixed(2),
	cpuMedian: +median(r.cpu).toFixed(2),
	gpuMean: +mean(r.gpu).toFixed(2),
	gpuMedian: +median(r.gpu).toFixed(2)
});

// One run of each first, not counted: the dev servers compile, shaders cache.
await run(OLD);
await run(NEW);
const results = { old: { cpu: [], gpu: [] }, new: { cpu: [], gpu: [] } };
for (let n = 0; n < Number(rounds); n++) {
	const order = n % 2 ? ['new', 'old'] : ['old', 'new'];
	for (const name of order) {
		const r = await run(name === 'old' ? OLD : NEW);
		results[name].cpu.push(...r.cpu);
		results[name].gpu.push(...r.gpu);
	}
}
console.log(JSON.stringify({ path, device, old: summary(results.old), new: summary(results.new) }));
await browser.close();
