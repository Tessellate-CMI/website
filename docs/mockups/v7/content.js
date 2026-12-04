/*
 * The lab's pages take their words from the site's content files:
 * src/lib/content/pages.ts (every page's text) and events.ts (the events).
 * Edit those, not the pages. This fills a page from them before its world is
 * set up (the world reads where the text and the 3D headings are).
 */
// Served by `pnpm mockups` (Vite) the content is on the same origin, as the
// scene code is (see world.js).
const DEV = import.meta.env ? '' : 'http://localhost:5183';
const [{ pages, footer }, { events }] = await Promise.all([
	import(/* @vite-ignore */ `${DEV}/src/lib/content/pages.ts`),
	import(/* @vite-ignore */ `${DEV}/src/lib/content/events.ts`)
]);
export { pages, footer, events };

// The site's addresses, as the lab's pages.
const HREF = {
	'/': 'index.html',
	'/about': 'about.html',
	'/events': 'page.html?p=events',
	'/gallery': 'page.html?p=gallery',
	'/merch': 'page.html?p=merch',
	'/visit': 'page.html?p=visit'
};
export const href = (h) => HREF[h] ?? h;
export const esc = (s) =>
	String(s).replace(
		/[&<>"]/g,
		(c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]
	);
const external = (h) => /^https?:/.test(h);

/** A link, a pink button, or (outside the site) one that opens in a new tab. */
export function link({ label, href: h, button }, cls = 'label ul') {
	const out = external(h) ? ' target="_blank" rel="noopener"' : '';
	return `<a class="${button ? 'btn pink' : cls}" href="${esc(href(h))}"${out}>${esc(label)}</a>`;
}

/** Fill the opening's label and lede. */
export function opening(page, name) {
	const number = document.getElementById('number');
	if (number) number.textContent = `${page.number} · ${name}`;
	const lede = document.getElementById('lede');
	if (lede) lede.textContent = page.lede;
}

/**
 * A section of the page: its heading (built in 3D by world.js), its
 * paragraphs, whatever `extra` HTML the page adds (a list), its links, and,
 * when it has an exhibit, the spot the exhibit stands in.
 */
export function section(s, { extra = '', station = false } = {}) {
	const body = s.body?.length
		? `<div class="copy">${s.body.map((p) => `<p>${esc(p)}</p>`).join('')}</div>`
		: '';
	const links = s.links?.length
		? `<ul class="links">${s.links.map((l) => `<li>${link(l, 'ul')}</li>`).join('')}</ul>`
		: '';
	return (
		`<section class="s"><div class="text" data-keep>` +
		`<h2 class="h2" data-head="${esc(s.head)}">${esc(s.title)}</h2>` +
		body +
		extra +
		links +
		(s.link ? link(s.link) : '') +
		`</div>${station ? '<div class="spot" data-station></div>' : ''}</section>`
	);
}

/** The events of one category, as a list. */
export function eventList(category) {
	const items = events
		.filter((e) => e.category === category)
		.map(
			(e) =>
				`<li><span class="h3">${esc(e.title)}${e.isNew ? ' <span class="tag">New</span>' : ''}</span>` +
				`<span>${esc(e.description)}` +
				(e.items?.length
					? `<span class="label muted">${e.items.map(esc).join(' · ')}</span>`
					: '') +
				`</span></li>`
		);
	return `<ul class="event-list">${items.join('')}</ul>`;
}

/** Sections from a page's list, each with its exhibit if the page gives one. */
export function sections(list, stationsById = {}, extras = {}) {
	const stations = [];
	const html = list
		.map((s) => {
			const kind = stationsById[s.id];
			if (kind) stations.push(kind);
			return section(s, { station: !!kind, extra: extras[s.id] ?? '' });
		})
		.join('');
	return { html, stations };
}
