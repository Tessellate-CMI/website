import { expect, test } from '@playwright/test';

const pages = [
	['/', 'Tessellate 2027'],
	['/about', 'About'],
	['/events', 'Events'],
	['/gallery', 'Gallery'],
	['/merch', 'Merch'],
	['/visit', 'Visit'],
	['/integration-bee', 'CMI Integration Bee'],
	['/quiz', 'Tessellate Open Quiz'],
	['/chess', 'Inter-College Team Chess960 Tournament'],
	['/cube-open', 'CMI Cube Open'],
	['/fermithon', 'Fermithon'],
	['/concerts', 'Classical Concert']
] as const;

for (const [path, name] of pages) {
	test(`${path} has its name and the footer`, async ({ page }) => {
		await page.goto(path);
		await expect(page.locator('h1')).toHaveText(name);
		await expect(page.locator('footer')).toContainText('See you at CMI.');
	});
}

test('the footer reaches every page', async ({ page }) => {
	// Each change goes through the menu tower when the world is drawn: it
	// rises, the page changes, and it sinks again. Slow without a GPU.
	test.setTimeout(150_000);
	await page.setViewportSize({ width: 1280, height: 800 });
	await page.goto('/');
	await page.waitForLoadState('networkidle');
	const settled = page.locator('html:not(.grid-up):not(.arriving)');
	for (const label of ['About', 'Events', 'Gallery', 'Merch', 'Visit']) {
		await expect(settled).toHaveCount(1, { timeout: 20_000 });
		await page.locator('footer').getByRole('link', { name: label, exact: true }).click();
		await expect(page).toHaveURL(new RegExp(`/${label.toLowerCase()}$`), { timeout: 20_000 });
		await expect(page.locator('h1')).toHaveText(label);
	}
	await expect(settled).toHaveCount(1, { timeout: 20_000 });
});

test('the events page lists every event by category', async ({ page }) => {
	await page.goto('/events');
	for (const heading of ['Signature events', 'Contests', 'Gaming', 'Sports', 'On stage'])
		await expect(page.getByRole('heading', { level: 2, name: heading })).toBeAttached();
	await expect(page.locator('.event-list li')).toHaveCount(18);
});

test('the timetable leads to the events’ own pages', async ({ page }) => {
	await page.goto('/events');
	const entry = (name: string) => page.locator('.schedule').getByRole('link', { name }).first();
	await expect(entry('CMI Chess Tournament')).toHaveAttribute('href', /\/chess$/);
	await expect(entry('Board Game Convention')).toHaveAttribute('href', /\/bgcon$/);
	// Under each, the same buttons as in the lists.
	const button = (name: string) =>
		page.locator('.schedule li li', { hasText: name }).locator('.btn');
	await expect(button('CMI Chess Tournament')).toHaveText('Register');
	await expect(button('CMI Chess Tournament')).toHaveAttribute('href', /\/chess$/);
	await expect(button('Fermithon')).toHaveAttribute('href', /\/fermithon$/);
	await expect(button('GeoGuessr Tournament')).toHaveCount(0);
	// With no page of its own: to the event in the list below.
	await expect(entry('GeoGuessr Tournament')).toHaveAttribute('href', '#geoguessr');
});

for (const [path, list] of [
	['/', '.main-events'],
	['/events', '.event-list']
])
	test(`${path} leads to the events’ own pages`, async ({ page }) => {
		await page.goto(path);
		const link = (slug: string, name: string) =>
			page.locator(`${list} #${slug}`).getByRole('link', { name });
		await expect(link('chess', 'Register')).toHaveAttribute('href', /\/chess$/);
		await expect(link('fermithon', 'Register')).toHaveAttribute('href', /\/fermithon$/);
		await expect(link('concerts', 'Register')).toHaveAttribute('href', /\/concerts$/);
		await expect(link('board-games', 'Register')).toHaveAttribute('href', /\/bgcon$/);
		// No Register before registration opens, but the name still leads there.
		await expect(link('stems', 'Register')).toHaveCount(0);
		// STEMS has "Learn more" in its place.
		await expect(link('stems', 'Learn more')).toHaveAttribute('href', /\/stems$/);
		await expect(page.locator(list).getByText('Learn more')).toHaveCount(1);
	});

test('the menu trigger opens the pages, and Escape closes it', async ({ page }) => {
	await page.setViewportSize({ width: 1280, height: 800 });
	await page.goto('/about');
	// Without WebGL there is no tower to raise, and the trigger stays hidden.
	await page.waitForSelector('html[data-world="ready"], html.no-world', { state: 'attached' });
	test.skip((await page.locator('html.no-world').count()) > 0, 'no WebGL in this browser');
	const trigger = page.getByRole('button', { name: 'Menu' });
	await trigger.click();
	const menu = page.getByRole('dialog', { name: 'Pages' });
	// One link per page in navLinks (site.ts), STEMS included.
	await expect(menu.getByRole('link')).toHaveCount(7, { timeout: 15_000 });
	await expect(menu.getByRole('link', { name: 'About' })).toHaveAttribute('aria-current', 'page');
	await page.keyboard.press('Escape');
	await expect(menu).toHaveCount(0);
	await expect(trigger).toHaveAttribute('aria-expanded', 'false', { timeout: 15_000 });
});
