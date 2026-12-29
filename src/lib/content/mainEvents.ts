// The main events on the home page, in the order it lists them. To reorder, move
// a block; to add or remove an event, add or delete one.
//
// The names and Register buttons lead to the event's `page` (events.ts). Register
// shows once it has a `registerUrl` (eventPages.ts).

export type MainEvent = {
	/** The event's slug in events.ts. */
	slug: string;
	title: string;
};

export const mainEvents: MainEvent[] = [
	{
		slug: 'stems',
		title: 'STEMS'
	},
	{
		slug: 'integration-bee',
		title: 'CMI Integration Bee'
	},
	{
		slug: 'chess',
		title: 'CMI Chess Tournament'
	},
	{
		slug: 'board-games',
		title: 'CMIBGC: Board Game Con'
	},
	{
		slug: 'fermithon',
		title: 'Fermithon'
	},
	{
		slug: 'cube-open',
		title: 'CMI Cube Open'
	},
	{
		slug: 'poker',
		title: 'CMI Poker Tournament'
	},
	{
		slug: 'quiz',
		title: 'The CMI Quiz'
	},
	{
		slug: 'concerts',
		title: 'Classical Concert'
	}
];

const half = Math.ceil(mainEvents.length / 2);
export const mainEventsFirst = mainEvents.slice(0, half);
export const mainEventsSecond = mainEvents.slice(half);
