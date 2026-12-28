// The words on the events' own pages (/integration-bee, /quiz, /chess, /poker,
// /cube-open): one white board each, under the event's name in 3D.
//
// The days and times come from schedule.ts. Only what is not in the timetable
// (the online prelims) is written here.

import type { FestEvent } from './events';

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
	/** Fees, prizes and the like, listed under the paragraphs. */
	facts?: { label: string; value: string }[];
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
			'It starts with prelims held online. Those who qualify come to CMI for the semi-finals, and the best of them go on to the finals the next day.'
		],
		earlierDates: ['Online prelims: Fri 8 Jan'],
		facts: [
			{ label: 'Entry fee', value: '₹150' },
			{ label: 'Setters', value: 'Piyush Kumar Jha and Arjun Maneesh Agarwal' },
			{ label: 'Travel and stay', value: 'Reimbursed for everyone who qualifies from the prelims' },
			{ label: 'Prize fund', value: '₹50,000' },
			{ label: 'Prizes', value: '1st ₹25,000 · 2nd ₹15,000 · 3rd ₹10,000' }
		],
		registerUrl: 'https://rzp.io/rzp/Q3a7FlM'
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
		facts: [
			{ label: 'Team size', value: '1 to 3' },
			{ label: 'Entry fee', value: 'Students ₹300 · Non-students ₹450' },
			{ label: 'Prize fund', value: '₹20,000+' },
			{ label: 'Prizes', value: '1st ₹10,000 · 2nd ₹6,000 · 3rd ₹4,000 · Round winners ₹1,000' }
		],
		registerUrl: 'https://rzp.io/rzp/CMI_openQuiz'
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
		facts: [
			{ label: 'Format', value: 'Team Swiss, 5 rounds' },
			{ label: 'Time control', value: '15 minutes + 10 seconds a move' },
			{ label: 'Entry fee', value: '₹960 per team' },
			{ label: 'Prize fund', value: '₹55,000' },
			{
				label: 'Prizes',
				value:
					'1st ₹25,000 · 2nd ₹17,500 · 3rd ₹12,500 · Trophy for the top performer on each board'
			}
		],
		registerUrl: 'https://rzp.io/rzp/wmoTj4cn'
	},
	poker: {
		slug: 'poker',
		title: 'CMI Poker Tournament',
		leftWall: 'CMI',
		rightWall: 'POKER',
		phoneWall: 'POKER',
		body: [
			'The CMI Poker Tournament is a card-table showdown at Tessellate 2027, the annual fest of the Chennai Mathematical Institute. Growing out of regular campus poker nights, it mixes maths, table reads, and nerve for a full evening on campus (25th January).',
			'The last five players standing after the eliminations win fixed prizes. This is strictly not a gambling event: anyone found gambling will be asked to leave the venue immediately.'
		],
		facts: [
			{ label: 'Registration opens', value: '5 January 2027' },
			{ label: 'Entry fee', value: '₹350' },
			{ label: 'Who can play', value: 'College students only (ID will be checked)' },
			{ label: 'Prize fund', value: '₹20,000' },
			{
				label: 'Prizes',
				value: '1st ₹10,000 · 2nd ₹5,000 · 3rd ₹2,500 · 4th ₹1,500 · 5th ₹1,000'
			}
		],
		registerUrl: ''
	},
	cubeOpen: {
		slug: 'cube-open',
		title: 'CMI Cube Open',
		leftWall: 'CUBE',
		rightWall: 'OPEN',
		phoneWall: 'CUBE OPEN',
		body: [
			'A day of speedcubing at CMI, hosted by Cubelelo, with two categories: 3x3x3 and Pyraminx.'
		],
		facts: [
			{ label: 'Entry fee', value: 'One category ₹150 · Both ₹200' },
			{ label: 'Age', value: '14 and over' },
			{ label: 'Prize fund', value: '₹20,000' },
			{
				label: 'Prizes, each category',
				value: '1st ₹5,000 · 2nd ₹3,000 · 3rd ₹2,000 · Cubelelo coupons'
			}
		],
		registerUrl:
			'https://www.cubelelo.com/products/cmi-cube-open-2027-competition?variant=55215166783777'
	}
} satisfies Record<string, EventPage>;

/** Whether an event's registration is open: its page then has a way to register. */
export function registrationOpen(event: FestEvent) {
	const own = Object.values(eventPages).find((e) => e.slug === event.slug);
	return !!event.registerOnPage || !!own?.registerUrl;
}
