// The words on the events' own pages (/integration-bee, /quiz, /chess): one
// white board each, under the event's name in 3D.
//
// The days and times come from schedule.ts. Only what is not in the timetable
// (the online prelims) is written here.

export type EventPage = {
	/** The event's slug in schedule.ts and events.ts. */
	slug: string;
	title: string;
	/** The name in 3D across the two walls: capitals and digits only, and short. */
	leftWall: string;
	rightWall: string;
	/** On phones, which have room for the right-hand wall only. */
	phoneWall: string;
	body: string[];
	/** Dates before the fest, listed above the timetable's. */
	earlierDates?: string[];
	/** The registration form. While it is empty, the page says registrations open soon. */
	registerUrl: string;
};

export const eventPages = {
	integrationBee: {
		slug: 'integration-bee',
		title: 'CMI Integration Bee',
		leftWall: 'INT',
		rightWall: 'BEE',
		phoneWall: 'INT BEE',
		body: [
			'The CMI Integration Bee is Tessellate’s flagship calculus competition, billed as one of the toughest integration bees in the country.',
			'It starts with prelims held online. Those who qualify come to CMI for the Board round, and the best of them go on to the Finals the next day.'
		],
		earlierDates: ['Online prelims: Fri 8 Jan'],
		registerUrl: ''
	},
	quiz: {
		slug: 'quiz',
		title: 'Tessellate Open Quiz',
		leftWall: 'OPEN',
		rightWall: 'QUIZ',
		phoneWall: 'QUIZ',
		body: [
			'The Tessellate Open Quiz returns with Anurag Pathak of Mindforge Knowledge Solutions as our quizmaster! The questions are jointly curated by Anurag and Naman Jain, founder of Mindforge and a question setter for Kaun Banega Crorepati.',
			'Expect questions spanning science and technology, music, entertainment, literature and arts (MELA), sports, current affairs, brands and business, and geography. In keeping with the occasion, the quiz will also feature a special India-centric round to mark Republic Day.',
			'Team up with fellow quizzers or go lone wolf for an evening of clever connections, unexpected discoveries, and plenty of “I should’ve got that!” moments.'
		],
		registerUrl: ''
	},
	chess: {
		slug: 'chess',
		title: 'Inter-College Team Chess960 Tournament',
		leftWall: 'CHESS',
		rightWall: '960',
		phoneWall: 'CHESS 960',
		body: [
			'Celebrate Republic Day with strategy, skill and a little randomness, at the first Tessellate Inter-College Team Chess960 Tournament.',
			'It brings together the competitive spirit of team chess and the unpredictability of Chess960, also known as Fischer Random or Freestyle Chess.',
			'The tournament is open to all college students, from beginners to masters. Form a team of 4, 5 or 6 players and get ready to clash at the chessboard!'
		],
		registerUrl: ''
	}
} satisfies Record<string, EventPage>;
