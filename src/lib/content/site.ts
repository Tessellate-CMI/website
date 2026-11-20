// Fest-wide details. Edit this file each year.
export const site = {
	name: 'Tessellate',
	tagline: 'The annual fest of the Chennai Mathematical Institute',
	dates: 'Dates to be announced',
	venue: 'Chennai Mathematical Institute',
	// PLACEHOLDER: the moment the home page clock counts down to (ISO date
	// with time zone). Replace with the real opening time once dates are set.
	countdownTo: '2027-02-12T09:00:00+05:30',
	email: '',
	instagram: {
		handle: '',
		// A post or reel URL, e.g. https://www.instagram.com/p/XXXXXXXXXXX/
		// Leave empty to hide the embed.
		embedPermalink: ''
	}
};

export const navLinks = [
	{ href: '/', label: 'Home' },
	{ href: '/about', label: 'About' },
	{ href: '/events', label: 'Events' },
	{ href: '/gallery', label: 'Gallery' },
	{ href: '/merch', label: 'Merch' }
] as const;
