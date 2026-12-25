// What the Events page lists, in the order it lists it. To reorder, move a
// block; to add or remove an event, add or delete one.
//
// The descriptions are dummy text for now, four or five words each.

export type MainEvent = {
	/** The row's id: the same slug as in schedule.ts, so that its links land here. */
	slug: string;
	title: string;
	description: string;
	/** The event's own page, outside the world, linked under its description. */
	link?: { href: string; label: string };
};

export const mainEvents: MainEvent[] = [
	{
		slug: 'stems',
		title: 'STEMS',
		description: 'An elite contest and a transformative camp'
	},
	{
		slug: 'integration-bee',
		title: 'CMI Integration Bee',
		description: 'Race through fiendish integrals'
	},
	{
		slug: 'chess',
		title: 'CMI Chess Tournament',
		description: 'Over-the-board battles'
	},
	{
		slug: 'board-games',
		title: 'CMIBGC: Board Game Con',
		description: 'Board games all day',
		link: { href: '/bgcon', label: 'See the rulebook' }
	},
	{
		slug: 'fermithon',
		title: 'Fermithon',
		description: 'Estimate the seemingly impossible'
	},
	{
		slug: 'cube-open',
		title: 'CMI Cube Open',
		description: 'Speedcubing against the clock'
	},
	{
		slug: 'poker',
		title: 'CMI Poker Tournament',
		description: 'Cards and bluffs'
	},
	{
		slug: 'quiz',
		title: 'The CMI Quiz',
		description: 'Trivia from seasoned quiz-heads'
	},
	{
		slug: 'concerts',
		title: 'Concerts',
		description: 'Live music, classical and commercial'
	}
];

const half = Math.ceil(mainEvents.length / 2);
export const mainEventsFirst = mainEvents.slice(0, half);
export const mainEventsSecond = mainEvents.slice(half);
