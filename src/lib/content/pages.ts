// The words on every page of the site, in one place. Edit the text here and
// the pages pick it up; nothing else needs to change.
//
// How it is laid out:
// - Each page opens with a `number` (the label above it, "02 · About") and a
//   `lede` (the line under its name).
// - Then its `sections`, top to bottom. In a section:
//     id      leave it as it is: the page uses it to know which exhibit stands
//             beside the section. A new section with a new id shows without one.
//     head    the word or two built in 3D lettering on the floor beside it.
//             Capitals, and short: it is big.
//     title   the same heading as plain text, for screen readers and search.
//     body    the paragraphs, one string each.
//     link    optional, one link at the end: { label, href }. Add
//             `button: true` to make it a pink button.
//     links   optional, a list of links (label and address).
//   To add a section, copy one and change its id. To drop one, delete it.
// - Links to other pages use the site's addresses: '/', '/about', '/events',
//   '/gallery', '/merch', '/visit'.
// - The events themselves are in events.ts (their names, descriptions, and
//   which are new). The Events page lists them by category, with each
//   category's heading and intro from here.
//
// Wording is from the 2027 pitch deck. Nothing that is not in the deck (prices,
// names, an email address) is shown until it is confirmed: add it here when it
// is. The team on the About page was given by the organisers in December 2026.
// The dates (23 to 26 January 2027) and the timetable were confirmed by the
// organisers in December 2026; they are in schedule.ts.

import type { FestEvent } from './events';

export type Link = {
	label: string;
	href: string;
	button?: boolean;
	/** A page outside the world (loaded afresh), like STEMS. */
	outside?: boolean;
};

export type Section = {
	id: string;
	head: string;
	title: string;
	body?: string[];
	link?: Link;
	links?: Link[];
};

export type Category = FestEvent['category'];

export const pages = {
	home: {
		// Beside the clock in the scene.
		clock: {
			label: '23–26 January 2027 · Chennai Mathematical Institute',
			lede: 'Join us for Four days of talks, contests, games, sport and music at CMI!'
		},
		sections: [
			{
				// The first half of the main events (mainEvents.ts).
				id: 'main-event-1',
				head: 'MAIN EVENTS',
				title: 'Main events'
			},
			{
				// The second half, with no heading of its own.
				id: 'main-event-2',
				head: '',
				title: ''
			},
			{
				id: 'whats-on',
				head: 'WHAT’S ON',
				title: 'What’s on',
				body: [
					'Take part in nineteen events across four days, including talks on cutting-edge research, fun timed contests, a two-day board game convention, GeoGuessr, CMI versus IMSc sports competitions, a classical concert, short films and a DJ night!'
				],
				link: { label: 'All Events →', href: '/events', button: true }
			},
			{
				id: 'cmi',
				head: 'CMI',
				title: 'Come to CMI',
				body: [
					'The Chennai Mathematical Institute campus in Siruseri, on the IT corridor south of the city.'
				],
				link: { label: 'How to get here →', href: '/visit' }
			}
		] satisfies Section[]
	},

	about: {
		number: '02',
		lede: 'The annual fest of Chennai Mathematical Institute. Put together by the slightly eccentric, nerdy, and curious crowd at CMI.',
		sections: [
			{
				id: 'made-by-us',
				head: 'MADE BY US',
				title: 'A fest built by the students of CMI',
				body: [
					'Tessellate is CMI’s annual fest, and has been running for more than thirteen years (previously known as Fiesta). Our community comes together for a four-day marathon of events, and past editions have drawn more than 600 people.'
				]
			},
			{
				id: 'cmi',
				head: 'CMI',
				title: 'Where it happens',
				body: [
					'Chennai Mathematical Institute (CMI) is one of India’s premier research institutes for the mathematical and natural sciences. Every year it admits some of the country’s most gifted students into its programmes in mathematics, physics, computer science and data science.',
					'Our graduates go on to shape research, academia and industry, particularly in tech, quantitative finance and data-driven fields, at institutions and firms around the world.'
				],
				link: { label: 'How to get here →', href: '/visit' }
			},
			{
				id: 'stems',
				head: 'STEMS',
				title: 'STEMS',
				body: [
					'An India-wide, now offline contest in Mathematics, Computer Science, and Physics for high school and undergrad students. ~10 people from each subject are invited to a 5-day camp at CMI. Many alumni of the Camp have further participated in IMO, IOI, IPhO and IOAA.'
				],
				link: { label: 'STEMS 2027 →', href: '/stems', button: true, outside: true }
			},
			{
				id: 'team',
				head: 'THE TEAM',
				title: 'The team',
				body: [
					'This year Tessellate also has a dedicated design team, working on its design and identity.'
				],
				link: { label: 'Want to help? Get in touch →', href: '/visit' }
			}
		] satisfies Section[],
		// The team, listed under "The team", a group at a time. A person's
		// `role` is optional; `site`, optional, links their name.
		team: [
			{
				title: 'Organising committee',
				people: [
					{ name: 'Rhyin Mandal', email: 'rhyinm.ug2025@cmi.ac.in' },
					{ name: 'Dhruv Patil', email: 'dhruvmp.mcs2025@cmi.ac.in' },
					{ name: 'Chiraayu Sneha Nanda', email: 'chiraayusn.ug2025@cmi.ac.in' }
				]
			},
			{
				title: 'Design team',
				people: [
					{ name: 'Lilian', email: 'lilian@lunalgia.me', site: 'https://lunalgia.me' },
					{ name: 'Darshan', email: 'darshank.ug2025@cmi.ac.in' },
					{ name: 'Shameek Dalal', email: 'shameekd.ug2026@cmi.ac.in' }
				]
			},
			{
				title: 'Heads',
				people: [
					{ name: 'Rhyin Mandal', role: 'Tessellate', email: 'rhyinm.ug2025@cmi.ac.in' },
					{ name: 'Dhruv Patil', role: 'Sponsorship', email: 'dhruvmp.mcs2025@cmi.ac.in' },
					{
						name: 'Chiraayu Sneha Nanda',
						role: 'Board Game Convention',
						email: 'chiraayusn.ug2025@cmi.ac.in'
					},
					{ name: 'Arnav Nanal', role: 'Chess', email: 'arnavnh.ug2026@cmi.ac.in' },
					{ name: 'Sania Rawat', role: 'Poker', email: 'saniar.mds2025@cmi.ac.in' },
					{ name: 'Piyush Kumar Jha', role: 'Integration Bee', email: 'piyushj.ug2024@cmi.ac.in' },
					{
						name: 'Mandar Prashant Ajinthekar',
						role: 'Merchandising',
						email: 'mandarpa.ug2024@cmi.ac.in'
					},
					{ name: 'Animikha Datta Dhar', role: 'GeoGuessr', email: 'animikha.ug2024@cmi.ac.in' },
					{ name: 'Arjun Maneesh Agarwal', role: 'Quiz', email: 'arjuna.ug2024@cmi.ac.in' },
					{ name: 'John Tom Elavathingal', role: 'Quiz', email: 'john@cmi.ac.in' }
				]
			}
		] as {
			title: string;
			people: { name: string; role?: string; email?: string; site?: string }[];
		}[]
	},

	events: {
		number: '03',
		lede: 'Nineteen events over 23–26 January (and a few extras), from the Integration Bee to the DJ night.',
		// Before the categories: the timetable from schedule.ts, a column a day.
		// {dates} becomes the fest's dates.
		schedule: {
			head: 'SCHEDULE',
			title: 'Schedule',
			intro: '{dates}, at CMI. Times are IST.'
		},
		// One section per category, in this order. The events are in events.ts.
		categories: [
			{
				category: 'Signature',
				head: 'SIGNATURE',
				title: 'Signature events',
				intro: 'The events Tessellate is known for.'
			},
			{
				category: 'Contests',
				head: 'CONTESTS',
				title: 'Contests',
				intro:
					'Hard, interesting problems and a lot of (fun-spirited) competition against the clock!'
			},
			{
				category: 'Gaming',
				head: 'GAMING',
				title: 'Gaming',
				intro: 'A lot of on-screen and on-the-table gaming.'
			},
			{
				category: 'Sports',
				head: 'SPORTS',
				title: 'Sports'
			},
			{
				category: 'Stage',
				head: 'STAGE',
				title: 'On stage',
				intro:
					'Talks, a classical concert, short films, dance and music, and a CMI special DJ night to wrap it all up.'
			}
		] satisfies { category: Category; head: string; title: string; intro?: string }[],
		// Under the last category.
		outro: 'And many smaller events besides.'
	},

	gallery: {
		number: '04',
		lede: 'Moments from past editions of Tessellate.',
		// Every photo in src/lib/assets/gallery, in file-name order. Each needs
		// a caption here, under its file name without the extension; the
		// caption is also its description for screen readers. A photo with no
		// caption is left out.
		photos: {
			head: 'PHOTOS',
			title: 'Photos from past editions',
			captions: {
				'01-origami-cranes': 'A thousand origami cranes',
				'02-poker-night': 'Poker night',
				'03-blood-on-the-clocktower': 'Blood on the Clocktower',
				'04-classical-concert': 'Classical concert',
				'05-cmi-vs-imsc-football': 'CMI vs IMSc football',
				'06-chess-tournament': 'CMI chess tournament',
				'07-block-printing': 'Block printing workshop',
				'08-board-game-evening': 'Board game evening',
				'09-dj-night': 'DJ night',
				'10-cubing-open': 'CMI Cubing Open',
				'11-fifa-tournament': 'FIFA tournament',
				'12-geoguessr-tournament': 'GeoGuessr tournament',
				'13-antithesis-talk': 'Intelekshual toks at Antithesis',
				'14-henna-stalls': 'Henna stalls',
				'15-cryptid-board-game': 'Cryptid with the board game club',
				'16-poker-night-it-is': 'Poker night it is!',
				'17-tetris-tournament': 'Tetris tournament',
				'18-putting-up-the-net': 'Putting up the net',
				'19-stems-lectures': 'Lectures at STEMS',
				'20-until-next-time': 'Until next time!',
				'21-tessellate-is-a-wrap': 'Tessellate is a wrap!'
			} as Record<string, string>,
			// The last tile of the photos, pointing to the rest on Instagram.
			more: {
				label: 'More photos on Instagram',
				handle: '@tessellate_cmi',
				href: 'https://www.instagram.com/tessellate_cmi/'
			}
		},
		// Instagram posts or reels shown on the page, by their address (photo
		// posts work too), and a link to the account under them.
		reels: {
			head: 'INSTAGRAM',
			title: 'On Instagram',
			intro: 'Video edits from Tessellate 2023, and many more photos and reels on our Instagram.',
			link: {
				label: 'Follow @tessellate_cmi →',
				href: 'https://www.instagram.com/tessellate_cmi/',
				button: true
			},
			posts: [
				'https://www.instagram.com/reel/CoNk11vAAlJ/',
				'https://www.instagram.com/reel/Coe9Bv3gq5d/',
				'https://www.instagram.com/reel/CpSJiLngTPe/'
			]
		},
		sections: [
			{
				id: 'watch',
				head: 'FOLLOW',
				title: 'Watch and follow',
				body: ['STEMS lectures and Integration Bee live streams are on our YouTube channel.'],
				links: [
					{ label: 'YouTube: @TessellateCMI', href: 'https://www.youtube.com/@TessellateCMI' },
					{ label: 'Instagram: @tessellate_cmi', href: 'https://www.instagram.com/tessellate_cmi/' }
				]
			}
		] satisfies Section[]
	},

	merch: {
		number: '05',
		lede: 'Every year we come up with quirky maths designs for our T-shirts, often with a joke you have to work out. These are from past years.',
		// One per tee, in the order of the photos in src/lib/assets/merch.
		tees: [
			{ title: 'Tessellate 2025', caption: 'Official event tee · White' },
			{ title: 'Tessellate 2024', caption: 'Official event tee · Black' },
			{ title: 'You complete me', caption: 'Graphic tee · Pink' },
			{ title: 'Grass is greener', caption: 'Graphic tee · Navy' },
			{ title: 'Well ordered', caption: 'Graphic tee · Cream' },
			{ title: 'Halting problem', caption: 'Graphic tee · Royal blue' },
			{ title: 'Planar on a T-shirt', caption: 'Graphic tee · Maroon' },
			{ title: 'Old McDonald had a form', caption: 'Graphic tee · Royal blue' }
		]
	},

	visit: {
		number: '06',
		lede: 'Chennai Mathematical Institute, Siruseri.',
		sections: [
			{
				id: 'getting-here',
				head: 'GETTING HERE',
				title: 'Getting here',
				body: [
					'Tessellate happens on the campus of the Chennai Mathematical Institute, in SIPCOT IT Park, Siruseri, on the IT corridor south of Chennai.',
					'H1, SIPCOT IT Park, Siruseri, Kelambakkam 603103.'
				],
				link: {
					label: 'How to get to CMI →',
					href: 'https://www.cmi.ac.in/contact/how-to-get-to-cmi.php',
					button: true
				}
			},
			{
				// Its words are `stalls` below.
				id: 'stalls',
				head: 'GET INVOLVED',
				title: 'Stalls and sponsorship'
			},
			{
				id: 'follow',
				head: 'FOLLOW',
				title: 'Follow along',
				links: [
					{
						label: 'Instagram: @tessellate_cmi',
						href: 'https://www.instagram.com/tessellate_cmi/'
					},
					{ label: 'YouTube: @TessellateCMI', href: 'https://www.youtube.com/@TessellateCMI' }
				]
			}
		] satisfies Section[],
		// Stalls and sponsorship: the sentence, ended by who to write to, e.g.
		// contact: { label: 'name@example.com', href: 'mailto:name@example.com' }.
		// With no contact the section is left out of the built site (the dev
		// server shows it with a placeholder, so you can see where it goes).
		stalls: {
			text: 'Want to open a stall or interested in sponsoring us? Please reach out to',
			contact: { label: 'tessellate@cmi.ac.in', href: 'mailto:tessellate@cmi.ac.in' } as Link | null
		}
	}
};

// At the foot of every page.
export const footer = {
	headline: 'See you at CMI.',
	address: ['Chennai Mathematical Institute', 'H1, SIPCOT IT Park, Siruseri', 'Kelambakkam 603103'],
	// The fest's email address, once confirmed: it then shows in the footer and
	// on the Visit page. Empty, neither shows it.
	email: '',
	links: [
		{ label: 'Instagram', href: 'https://www.instagram.com/tessellate_cmi/' },
		{ label: 'YouTube', href: 'https://www.youtube.com/@TessellateCMI' }
	],
	when: ['23–26 January', '2027'],
	copyright: '© 2027 Tessellate · Chennai Mathematical Institute'
};
