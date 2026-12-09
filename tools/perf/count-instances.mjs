// Counts what a scrolling frame sends to the GPU: instanced draw calls, and
// the instances (cubes, props) they draw, averaged per frame. Unlike frame
// times, these counts don't depend on the machine, so they work in headless
// Chromium with no GPU too.
//
//   node tools/perf/count-instances.mjs <url> [path] [desktop|phone]
//   node tools/perf/count-instances.mjs http://localhost:5173 /events phone
//
// Run it against two versions (two dev servers) to see what a change to the
// cube pools or the culling did. Each scroll frame is drawn whole: the main
// pass, and the shadow pass whenever the shadow map is redrawn.
//
// Uses Playwright's Chromium (pnpm exec playwright install chromium), or the
// one at CHROMIUM_PATH.

import { chromium } from '@playwright/test';

const [base, path = '/', device = 'desktop'] = process.argv.slice(2);
if (!base) {
	console.error('usage: node tools/perf/count-instances.mjs <url> [path] [desktop|phone]');
	process.exit(1);
}

const browser = await chromium.launch({
	executablePath: process.env.CHROMIUM_PATH || undefined,
	args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader']
});
const context = await browser.newContext(
	device === 'phone'
		? {
				viewport: { width: 390, height: 844 },
				deviceScaleFactor: 3,
				isMobile: true,
				hasTouch: true
			}
		: { viewport: { width: 1480, height: 898 } }
);
// Before the page's own code: count every instanced draw and its instance count.
await context.addInitScript(() => {
	window.__draws = { calls: 0, instances: 0 };
	const P = WebGL2RenderingContext.prototype;
	const count = (name, countArg) => {
		const original = P[name];
		P[name] = function (...args) {
			window.__draws.calls++;
			window.__draws.instances += args[countArg];
			return original.apply(this, args);
		};
	};
	count('drawElementsInstanced', 4);
	count('drawArraysInstanced', 3);
});

const page = await context.newPage();
await page.goto(base + path);
await page.waitForFunction(() => !document.querySelector('[role=progressbar]'), null, {
	timeout: 90000
});
await page.waitForTimeout(5000);
const r = await page.evaluate(async () => {
	// Down the page a little, settled, then 3 s of slow scrolling.
	window.scrollTo(0, 1500);
	await new Promise((wait) => setTimeout(wait, 3000));
	window.__draws.calls = 0;
	window.__draws.instances = 0;
	let frames = 0;
	const end = performance.now() + 3000;
	await new Promise((done) => {
		const step = () => {
			window.scrollBy(0, 2);
			frames++;
			if (performance.now() < end) requestAnimationFrame(step);
			else done();
		};
		requestAnimationFrame(step);
	});
	return { frames, ...window.__draws };
});
console.log(
	JSON.stringify({
		url: base + path,
		device,
		frames: r.frames,
		instancedCallsPerFrame: +(r.calls / r.frames).toFixed(1),
		instancesPerFrame: Math.round(r.instances / r.frames)
	})
);
await browser.close();
