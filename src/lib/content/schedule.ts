// When the fest is, and what happens when. Times are in IST (India
// Standard Time), as 24-hour "HH:MM"; dates are "YYYY-MM-DD".
//
// The timetable is from the organisers' calendar (December 2026). Each slot
// is one of the events in events.ts (by its slug) and goes by that event's
// name there; `part` tells its sessions apart (Part 1 and Part 2, say), and
// `title` stands in for the name where a slot needs its own (the two
// concerts). The Events page shows each event's times by its name. To add a
// slot, copy a line; the order here does not matter.

import { events } from './events';

/** The fest's first and last day. */
export const fest = { from: '2027-01-23', to: '2027-01-26' };

export type Slot = {
	date: string;
	from: string;
	to: string;
	/** The event's slug in events.ts. */
	event: string;
	/** Which of the event's sessions this is, if it has more than one. */
	part?: string;
	/** A name of its own, instead of the event's. */
	title?: string;
};

export const schedule: Slot[] = [
	{ date: '2027-01-23', from: '09:00', to: '21:00', event: 'board-games' },
	{ date: '2027-01-23', from: '10:00', to: '13:00', event: 'fermithon' },
	{ date: '2027-01-23', from: '14:30', to: '17:30', event: 'integration-bee', part: 'Board round' },
	{
		date: '2027-01-23',
		from: '18:30',
		to: '21:00',
		event: 'concerts',
		title: 'Commercial Concert'
	},

	{ date: '2027-01-24', from: '09:30', to: '12:30', event: 'cube-open', part: 'Part 1' },
	{ date: '2027-01-24', from: '09:00', to: '21:00', event: 'board-games' },
	{ date: '2027-01-24', from: '09:30', to: '12:30', event: 'integration-bee', part: 'Finals' },
	{ date: '2027-01-24', from: '13:30', to: '16:30', event: 'cube-open', part: 'Part 2' },
	{ date: '2027-01-24', from: '19:30', to: '21:30', event: 'geoguessr' },

	{ date: '2027-01-25', from: '17:00', to: '22:00', event: 'poker' },

	{ date: '2027-01-26', from: '06:00', to: '08:00', event: 'concerts', title: 'Classical Concert' },
	{ date: '2027-01-26', from: '09:30', to: '12:30', event: 'chess', part: 'Part 1' },
	{ date: '2027-01-26', from: '13:30', to: '18:00', event: 'chess', part: 'Part 2' },
	{ date: '2027-01-26', from: '19:00', to: '21:00', event: 'quiz' }
];

/** A slot's name: its own, or its event's (events.ts). */
export function slotName(slot: Slot) {
	return slot.title ?? events.find((e) => e.slug === slot.event)?.title ?? slot.event;
}

// --- Formatting -------------------------------------------------------------------

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = [
	'January',
	'February',
	'March',
	'April',
	'May',
	'June',
	'July',
	'August',
	'September',
	'October',
	'November',
	'December'
];

/** The parts of a "YYYY-MM-DD" date, read as a calendar day (no time zone). */
function partsOf(date: string) {
	const [y, m, d] = date.split('-').map(Number);
	return { y, m, d, weekday: new Date(Date.UTC(y, m - 1, d)).getUTCDay() };
}

/** "Sat 23 Jan". */
export function dayLabel(date: string) {
	const { m, d, weekday } = partsOf(date);
	return `${WEEKDAYS[weekday]} ${d} ${MONTHS[m - 1].slice(0, 3)}`;
}

/** "23–26 January 2027" (or across months, "30 January – 2 February 2027"). */
export function festDates() {
	const a = partsOf(fest.from);
	const b = partsOf(fest.to);
	if (a.m === b.m) return `${a.d}–${b.d} ${MONTHS[b.m - 1]} ${b.y}`;
	return `${a.d} ${MONTHS[a.m - 1]} – ${b.d} ${MONTHS[b.m - 1]} ${b.y}`;
}

/** "9:30 am – 12:30 pm", "6–9 pm", "10 am – 1 pm". */
export function timeRange(from: string, to: string) {
	const clock = (t: string) => {
		const [h, min] = t.split(':').map(Number);
		const hour = h % 12 || 12;
		return { text: min ? `${hour}:${String(min).padStart(2, '0')}` : `${hour}`, pm: h >= 12 };
	};
	const a = clock(from);
	const b = clock(to);
	const half = (pm: boolean) => (pm ? 'pm' : 'am');
	if (a.pm === b.pm) return `${a.text}–${b.text} ${half(b.pm)}`;
	return `${a.text} ${half(a.pm)} – ${b.text} ${half(b.pm)}`;
}

/** Every day from the first slot or the fest's first day to the last, with its slots in order. */
export function days() {
	const dates = [...schedule.map((s) => s.date), fest.from, fest.to].sort();
	const first = partsOf(dates[0]);
	const last = dates[dates.length - 1];
	const out: { date: string; slots: Slot[] }[] = [];
	for (let n = 0; ; n++) {
		const t = new Date(Date.UTC(first.y, first.m - 1, first.d + n));
		const date = t.toISOString().slice(0, 10);
		out.push({
			date,
			slots: schedule
				.filter((s) => s.date === date)
				.sort((p, q) => p.from.localeCompare(q.from) || p.to.localeCompare(q.to))
		});
		if (date >= last) break;
	}
	return out;
}

/** "Finals: Sun 24 Jan, 9:30 am – 12:30 pm". */
export function slotLabel(slot: Slot) {
	const session = slot.part ?? slot.title;
	const when = `${dayLabel(slot.date)}, ${timeRange(slot.from, slot.to)}`;
	return session ? `${session}: ${when}` : when;
}

/** An event's slots, in order. */
export function slotsOf(event: string) {
	return schedule
		.filter((s) => s.event === event)
		.sort((p, q) => p.date.localeCompare(q.date) || p.from.localeCompare(q.from));
}
