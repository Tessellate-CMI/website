// The words on the events' own pages (/integration-bee, /quiz, /chess,
// /cube-open, /fermithon, /concerts): one white board each, under the event's name in 3D.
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
	/** Its paragraphs. Links are written [words](address). */
	body: string[];
	/** Fees, prizes and the like, listed under the date and time. */
	facts?: { label: string; value: string }[];
	/** Dates before the fest, listed above the timetable's. */
	earlierDates?: { label: string; value: string }[];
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
		earlierDates: [{ label: 'Online prelims', value: 'Fri 8 Jan' }],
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
	},
	fermithon: {
		slug: 'fermithon',
		title: 'Fermithon',
		leftWall: 'FERMI',
		rightWall: 'THON',
		phoneWall: 'FERMITHON',
		body: [
			'A tournament about Fermi estimates.',
			'Fermi estimation is a way of estimating an unknown quantity by reasoning from things you already know. It is named after the physicist Enrico Fermi, who was known for making good estimates from very little information, accurate to the nearest power of 10.'
		],
		facts: [
			{ label: 'Team size', value: '1 to 3' },
			{ label: 'Entry fee', value: '₹450 per team' },
			{ label: 'Age', value: '14 and over' },
			{ label: 'Prize fund', value: '₹21,000' }
		],
		registerUrl: 'https://rzp.io/rzp/CMI_fermithon'
	},
	concert: {
		slug: 'concerts',
		title: 'Classical Concert',
		leftWall: 'LIVE',
		rightWall: 'CONCERT',
		phoneWall: 'CONCERT',
		body: [
			'Join us for a thrilling classical performance by the esteemed [Ramakrishnan Murthy](https://en.wikipedia.org/wiki/Ramakrishnan_Murthy), one of the top Carnatic vocalists, particularly known for his wise sense of aesthetics. His alignment to pitch (shruthi shuddham), enunciation of words, the clarity of his gamakas and his patanthara are often appreciated by critics.'
		],
		facts: [{ label: 'Tickets', value: 'Students ₹250, with a college ID · Non-students ₹350' }],
		registerUrl: 'https://rzp.io/rzp/CMI_concert'
	}
} satisfies Record<string, EventPage>;

/** Whether an event's registration is open: its page then has a way to register. */
export function registrationOpen(event: FestEvent) {
	const own = Object.values(eventPages).find((e) => e.slug === event.slug);
	return !!event.registerOnPage || !!own?.registerUrl;
}
