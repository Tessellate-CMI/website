export type FestEvent = {
	slug: string;
	title: string;
	category: 'Signature' | 'Contests' | 'Gaming' | 'Sports' | 'Stage';
	/** Leave it out if there is nothing particular to say. Links are written [words](address). */
	description?: string;
	/** Shown as small labels under the description, e.g. the games in a gaming event. */
	items?: string[];
	/** New in this edition. */
	isNew?: boolean;
	// Its times are in schedule.ts (each slot names its event's slug), and its
	// registration form in eventPages.ts.
	/** The event's own page: where its name, its Register button and the timetable lead. */
	page?: `/${string}`;
	/** The page is outside the world (loaded afresh), like STEMS. */
	outside?: boolean;
	/** Registration is open on a page that is not in eventPages.ts (the rulebook's). */
	registerOnPage?: boolean;
	/** Has a "Learn more" button in the place of Register until registration opens. */
	learnMore?: boolean;
};

// From the 2027 pitch deck. The home page's main events are picked in mainEvents.ts.
export const events: FestEvent[] = [
	{
		slug: 'integration-bee',
		title: 'CMI Integration Bee',
		category: 'Signature',
		description: 'Our signature contest, and one of the hardest integration bees in the world.',
		page: '/integration-bee'
	},
	{
		slug: 'stems',
		title: 'STEMS',
		category: 'Signature',
		description:
			'An India-wide, now offline contest in Mathematics, Computer Science, and Physics for high school and undergrad students. ~10 people from each subject are invited to a 5-day camp at CMI. Many alumni of the Camp have further participated in IMO, IOI, IPhO and IOAA.',
		page: '/stems',
		outside: true,
		learnMore: true
	},
	{
		slug: 'chess',
		title: 'CMI Chess Tournament',
		category: 'Signature',
		description:
			'As it says, a chess tournament held at CMI. CMI has hosted FIDE-rated tournaments that drew 150 to 180 players, and has several highly rated players of its own.',
		page: '/chess'
	},
	{
		slug: 'fermithon',
		title: 'Fermithon',
		category: 'Contests',
		description: 'A competition on solving bizarre estimation problems.'
	},
	{
		slug: 'cube-open',
		title: 'CMI Cube Open',
		category: 'Contests',
		description: 'A speedcubing competition at CMI, which has hosted WCA competitions in the past.',
		page: '/cube-open'
	},
	{
		slug: 'quiz',
		title: 'The CMI Quiz',
		category: 'Contests',
		description:
			'CMI has a monthly tradition of quiz nights, set by some of our seasoned quiz-heads. Past editions have also brought in well-known quizzers from around India.',
		page: '/quiz'
	},
	{
		slug: 'antithesis',
		title: 'Antithesis',
		category: 'Contests',
		description: 'Thesis presentations on comical topics. A CMI-exclusive event.'
	},
	{
		slug: 'art-jam',
		title: 'On(off)line Mathematical Art Jam',
		category: 'Contests',
		isNew: true,
		description:
			'A forum and gallery for mathematical art from all around the world: graphing calculators, complex origami, fractal programs, topological crochet and, of course, tessellations. Still in progress.'
	},
	{
		slug: 'board-games',
		title: 'CMIBGC: Board Game Convention',
		category: 'Gaming',
		isNew: true,
		description: 'A convention for heavyweight board gaming, with tournaments across institutions.',
		page: '/bgcon',
		outside: true,
		registerOnPage: true
	},
	{
		slug: 'poker',
		title: 'CMI Poker Tournament',
		category: 'Gaming',
		isNew: true,
		description:
			'After a year of regular poker nights, we are upping the ante with a full-scale inter-college tournament!',
		page: '/poker',
		learnMore: true
	},
	{
		slug: 'geoguessr',
		title: 'GeoGuessr Tournament',
		category: 'Gaming',
		isNew: true,
		description:
			'Guess where you are from a street view or a photograph. A long-standing CMI tradition, now a tournament. Registrations are on the spot.'
	},
	{
		slug: 'video-games',
		title: 'Video Gaming',
		category: 'Gaming',
		items: ['FIFA', 'Tetris', 'Counter-Strike', 'Keep Talking and Nobody Explodes']
	},
	{
		slug: 'cmi-vs-imsc',
		title: 'CMI vs IMSc',
		category: 'Sports',
		items: ['Tug of war', 'Football', 'Volleyball']
	},
	{
		slug: 'tournaments',
		title: 'Sports Tournaments',
		category: 'Sports',
		items: ['Football', 'Volleyball', 'Badminton']
	},
	{
		slug: 'talks',
		title: 'Talks and Seminars',
		category: 'Stage',
		description: 'On cutting-edge research in STEM and beyond.'
	},
	{
		slug: 'concerts',
		title: 'Classical Concert',
		category: 'Stage',
		description:
			'Join us for a thrilling classical performance by the esteemed [Ramakrishnan Murthy](https://en.wikipedia.org/wiki/Ramakrishnan_Murthy), one of the top Carnatic vocalists, particularly known for his wise sense of aesthetics. His alignment to pitch (shruthi shuddham), enunciation of words, the clarity of his gamakas and his patanthara are often appreciated by critics.'
	},
	{
		slug: 'short-films',
		title: 'Short Film Festival',
		category: 'Stage',
		isNew: true,
		description: 'An hour of short films, with both international and Indian cinema.'
	},
	{
		slug: 'arts',
		title: 'Dance, Music and Print',
		category: 'Stage',
		description: 'Indian and international dance, music and cloth printing.'
	},
	{
		slug: 'dj-night',
		title: 'DJ Night',
		category: 'Stage',
		description: 'The customary last event: a CMI special DJ night to wrap it all up.'
	}
];

/** An event, by its slug. */
export function eventBySlug(slug: string) {
	return events.find((e) => e.slug === slug);
}
