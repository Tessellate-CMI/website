// The loading screen's pictures, from the fest's logo itself
// (src/lib/scene/data/logo.json, the mesh the home page's logo is made of):
//
//   src/lib/assets/loader/pattern.svg  the logo tessellated: copies of it
//       interlocking on a lattice, one tile of an endless wallpaper that
//       slides along the lattice without a seam (Loader.svelte)
//   src/lib/assets/loader/logo.svg     the logo alone (only docs/mockups/loader uses it)
//
//   node tools/loader/pattern.mjs [u] [v]     (lattice steps; default -13,0,13 13,-13,0)
//
// The logo's bars are 0.1 thick on a 0.1 grid, so it is turned into unit
// voxels and drawn in isometric, back to front (x + y + z: unit cubes the same
// distance back never overlap), its hidden faces skipped and its ink drawn only
// where a face's edge is not carried on by the same strand lying flush beside it.

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const here = (p) => fileURLToPath(new URL(p, import.meta.url));
const OUT = here('../../src/lib/assets/loader/');
const logo = JSON.parse(readFileSync(here('../../src/lib/scene/data/logo.json'), 'utf8'));

/**
 * Where the copies stand: every sum of these steps. Copies this far apart
 * interlock without touching; both lie in the plane x + y + z = 0, so every
 * copy is as far back as the next, and the second is the first turned a third
 * of the way round, as the logo turns into itself, so the pattern has the
 * logo's own threefold symmetry. And it repeats on a small tile.
 */
const U = (process.argv[2] ?? '-13,0,13').split(',').map(Number);
const V = (process.argv[3] ?? '13,-13,0').split(',').map(Number);
const C = Math.cos(Math.PI / 6);

// Each strand's colour, as the home page's logo has them (geometry.ts:
// materials 0, 1, 2 are pink, white, aqua): its top, its left (+y) side, its
// right (+x) side. Pink is shade, white is light.
const TONES = [
	['#ffa1a5', '#ff8694', '#e8667a'],
	['#ffffff', '#fff1f2', '#ffe0e2'],
	['#e6fbfa', '#c1efed', '#8ed6d2']
];
const INK = '#1a1a1a';

// --- The logo as voxels ---
// A voxel is inside when a ray from its middle crosses the mesh an odd number
// of times; it takes the strand of the first face the ray meets.
function voxelize() {
	const P = logo.positions;
	const vert = (i) => [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]];
	const tris = logo.faces.map((f, k) => [...f.map(vert), logo.materials[k]]);
	const dir = [1, 0.0001234, 0.0002345];
	const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
	const cross = (a, b) => [
		a[1] * b[2] - a[2] * b[1],
		a[2] * b[0] - a[0] * b[2],
		a[0] * b[1] - a[1] * b[0]
	];
	const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
	const out = [];
	for (let i = -15; i <= 15; i++)
		for (let j = -15; j <= 15; j++)
			for (let k = -15; k <= 15; k++) {
				const o = [i / 10, j / 10, k / 10];
				let hits = 0;
				let near = Infinity;
				let strand = 0;
				for (const [a, b, c, m] of tris) {
					const e1 = sub(b, a);
					const e2 = sub(c, a);
					const h = cross(dir, e2);
					const det = dot(e1, h);
					if (Math.abs(det) < 1e-12) continue;
					const s = sub(o, a);
					const u = dot(s, h) / det;
					if (u < 0 || u > 1) continue;
					const q = cross(s, e1);
					const v = dot(dir, q) / det;
					if (v < 0 || u + v > 1) continue;
					const t = dot(e2, q) / det;
					if (t <= 0) continue;
					hits++;
					if (t < near) [near, strand] = [t, m];
				}
				// Turned so it reads as the mark does: x, z, -y.
				if (hits % 2) out.push([i, k, -j, strand]);
			}
	return out;
}
const LOGO = voxelize();

// --- Drawing ---
const sx = (x, y) => (x - y) * C;
const sy = (x, y, z) => (x + y) / 2 - z;
const f = (n) => +n.toFixed(2);
const pt = ([x, y, z]) => `${f(sx(x, y))} ${f(sy(x, y, z))}`;
const num = (n) => (n < 0 ? '-' : '') + String(+Math.abs(n).toFixed(3)).replace(/^0\./, '.');
/** A relative step from corner a to corner b. */
const step = (a, b) => {
	const xs = num(sx(b[0], b[1]) - sx(a[0], a[1]));
	const ys = num(sy(...b) - sy(...a));
	return xs + (ys.startsWith('-') || (ys.startsWith('.') && xs.includes('.')) ? '' : ' ') + ys;
};
const D = num(C);
/** Each visible face from its first corner: top, right (+x), left (+y). */
const RUN = [`l${D}.5-${D}.5-${D}-.5z`, `l-${D}.5 0-1 ${D}-.5z`, `l${D}.5 0-1-${D}-.5z`];
const FACES = [
	{
		tone: 0,
		n: [0, 0, 1],
		c: (x, y, z) => [
			[x, y, z + 1],
			[x + 1, y, z + 1],
			[x + 1, y + 1, z + 1],
			[x, y + 1, z + 1]
		],
		across: [
			[0, -1, 0],
			[1, 0, 0],
			[0, 1, 0],
			[-1, 0, 0]
		]
	},
	{
		tone: 2,
		n: [1, 0, 0],
		c: (x, y, z) => [
			[x + 1, y, z],
			[x + 1, y + 1, z],
			[x + 1, y + 1, z + 1],
			[x + 1, y, z + 1]
		],
		across: [
			[0, 0, -1],
			[0, 1, 0],
			[0, 0, 1],
			[0, -1, 0]
		]
	},
	{
		tone: 1,
		n: [0, 1, 0],
		c: (x, y, z) => [
			[x, y + 1, z],
			[x + 1, y + 1, z],
			[x + 1, y + 1, z + 1],
			[x, y + 1, z + 1]
		],
		across: [
			[0, 0, -1],
			[1, 0, 0],
			[0, 0, 1],
			[-1, 0, 0]
		]
	}
];

/**
 * Paths for the voxels (each [x, y, z, strand, copy]) that reach into `box`
 * on the page. Each depth layer is one path per face colour and one of ink
 * (with `split`, one of ink per strand, classed k0, k1, k2, so a page can show
 * or hide each strand whole).
 * Copies never touch, so a voxel's neighbours are all its own copy's.
 */
function draw(voxels, box, split = false) {
	const cells = new Map(voxels.map((v) => [`${v[0]},${v[1]},${v[2]}`, v]));
	const at = (x, y, z) => cells.get(`${x},${y},${z}`);
	const layers = new Map();
	for (const [x, y, z, s] of voxels) {
		const X = sx(x, y);
		const Y = sy(x, y, z);
		if (X + 2 * C < box.x0 || X - C > box.x1 || Y + 2 < box.y0 || Y - 1 > box.y1) continue;
		const d = x + y + z;
		if (!layers.has(d)) layers.set(d, { faces: new Map(), ink: new Map() });
		const layer = layers.get(d);
		if (!layer.ink.has(s)) layer.ink.set(s, []);
		const ink = layer.ink.get(s);
		FACES.forEach((face, n) => {
			const [nx, ny, nz] = face.n;
			if (at(x + nx, y + ny, z + nz)) return;
			const cs = face.c(x, y, z);
			const cls = `s${s}${face.tone}`;
			if (!layer.faces.has(cls)) layer.faces.set(cls, []);
			layer.faces.get(cls).push('M' + pt(cs[0]) + RUN[n]);
			// Its ink: the edges not carried on by the same strand, joined where they meet.
			const drawn = face.across.map(([ax, ay, az]) => {
				const beside = at(x + ax, y + ay, z + az);
				return !(beside && beside[3] === s && !at(x + ax + nx, y + ay + ny, z + az + nz));
			});
			if (drawn.every(Boolean)) return void ink.push('M' + pt(cs[0]) + RUN[n]);
			const first = drawn.findIndex((on, e) => !on && drawn[(e + 1) % 4]);
			if (first < 0) return;
			let run = '';
			for (let k = 1; k <= 4; k++) {
				const e = (first + k) % 4;
				if (drawn[e]) run += (run ? '' : 'M' + pt(cs[e])) + 'l' + step(cs[e], cs[(e + 1) % 4]);
				else if (run) {
					ink.push(run);
					run = '';
				}
			}
			if (run) ink.push(run);
		});
	}
	const paths = [];
	for (const d of [...layers.keys()].sort((a, b) => a - b)) {
		const { faces, ink } = layers.get(d);
		for (const [cls, parts] of faces) paths.push(`<path class="${cls}" d="${parts.join('')}"/>`);
		if (split) {
			for (const [s, parts] of ink)
				if (parts.length) paths.push(`<path class="k k${s}" d="${parts.join('')}"/>`);
		} else {
			const all = [...ink.values()].flat();
			if (all.length) paths.push(`<path class="k" d="${all.join('')}"/>`);
		}
	}
	return paths.join('');
}

const style = (inkWidth) =>
	`<style>${TONES.flatMap((tones, s) =>
		tones.map((c, i) => `.s${s}${i}{fill:${c};stroke:${c};stroke-width:.05}`)
	).join(
		''
	)}.k{fill:none;stroke:${INK};stroke-width:${inkWidth};stroke-linecap:round;stroke-linejoin:round}</style>`;

// --- The tile ---
// The pattern repeats wherever two copies' places differ by a lattice step;
// the tile is the rectangle spanned by the smallest steps straight across and
// straight down the page.
const gcd = (a, b) => (b ? gcd(b, a % b) : Math.abs(a));
const alpha = (w) => w[0] - w[1]; // across, in units of C
const beta2 = (w) => w[0] + w[1] - 2 * w[2]; // down, in half units
const gx = gcd(beta2(U), beta2(V));
const W = Math.abs((beta2(V) / gx) * alpha(U) - (beta2(U) / gx) * alpha(V)) * C;
const gy = gcd(alpha(U), alpha(V));
const H = Math.abs((alpha(V) / gy) * beta2(U) - (alpha(U) / gy) * beta2(V)) / 2;

const voxels = [];
let copies = 0;
const reach = Math.ceil(W + H);
for (let m = -reach; m <= reach; m++)
	for (let n = -reach; n <= reach; n++) {
		const o = [0, 1, 2].map((i) => m * U[i] + n * V[i]);
		const X = sx(o[0], o[1]);
		const Y = sy(...o);
		// The logo reaches about 27 across and 31 down from its middle.
		if (X < -30 || X > W + 30 || Y < -34 || Y > H + 34) continue;
		for (const [x, y, z, s] of LOGO) voxels.push([x + o[0], y + o[1], z + o[2], s]);
		copies++;
	}

mkdirSync(OUT, { recursive: true });
const pattern = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${f(W)} ${f(H)}" width="${f(W * 8)}" height="${f(H * 8)}">${style(0.18)}${draw(voxels, { x0: 0, y0: 0, x1: W, y1: H })}</svg>\n`;
writeFileSync(OUT + 'pattern.svg', pattern);

// --- The logo alone ---
const xs = LOGO.flatMap(([x, y]) => [sx(x, y) - C, sx(x, y) + 2 * C]);
const ys = LOGO.flatMap(([x, y, z]) => [sy(x, y, z) - 1, sy(x, y, z) + 2]);
const lb = { x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) };
const single = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${f(lb.x0 - 0.5)} ${f(lb.y0 - 0.5)} ${f(lb.x1 - lb.x0 + 1)} ${f(lb.y1 - lb.y0 + 1)}">${style(0.14)}${draw(LOGO, lb, true)}</svg>\n`;
writeFileSync(OUT + 'logo.svg', single);

console.log(`logo: ${LOGO.length} voxels; lattice ${U} / ${V}: ${copies} copies`);
console.log(
	`tile ${f(W)} × ${f(H)} voxels, ${(pattern.length / 1024).toFixed(0)} KiB; logo ${(single.length / 1024).toFixed(0)} KiB`
);
console.log(`one lattice step on the page: (${f(sx(U[0], U[1]))}, ${f(sy(...U))}) voxels`);
