// Fest-wide details. Edit this file each year. The words on each page are in
// pages.ts, the events in events.ts.
export const site = {
	name: 'Tessellate 2027',
	// The fest's name without the year, and the site's address: what search
	// engines are told to call the site (the home page's head).
	shortName: 'Tessellate',
	url: 'https://tessellate.cmi.ac.in/',
	description: 'The annual fest of the Chennai Mathematical Institute',
	// The moment the home page's clock and day blocks count down to (ISO date
	// with time zone): the start of the fest's first day (schedule.ts).
	countdownTo: '2027-01-23T00:00:00+05:30',
	// A registration link puts a Register button in the top right corner of
	// every page. Leave it empty while registration is closed.
	register: ''
};

// The site's pages, in menu order. The menu tower lists them top to bottom.
// `outside`: a page outside the world, with its own look and no menu (STEMS);
// it is reached by loading it afresh, not by a page change in the world.
// `callout`: a word the page's row in the menu keeps turning over to. Letters
// only. (None has one now.)
export const navLinks = [
	{ href: '/', label: 'Home' },
	{ href: '/about', label: 'About' },
	{ href: '/events', label: 'Events' },
	{ href: '/stems', label: 'STEMS', outside: true },
	{ href: '/gallery', label: 'Gallery' },
	{ href: '/merch', label: 'Merch' },
	{ href: '/visit', label: 'Visit' }
] as const;
