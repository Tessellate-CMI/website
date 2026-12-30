// The words on every page, in one place. Edit them here.
//
// Where the facts are from: the current STEMS pages on the Tessellate site,
// and the STEMS 2027 sponsorship proposal (the fee, the paper's two parts and
// how it is marked). Check anything marked CONFIRM before the site goes public.

export const email = 'tessellate@cmi.ac.in';
export const examDates = '20–21 March 2027';
export const campDates = '9–13 April 2027';

export const nav = [
	{ href: '/', label: 'Home' },
	{ href: '/faq', label: 'FAQ' },
	{ href: '/speakers', label: 'Past speakers' },
	{ href: '/resources', label: 'Resources' },
	{ href: '/team', label: 'Team & contact' }
] as const;

export const home = {
	about: [
		'STEMS is a national exam in mathematics, physics and theoretical computer science, set by students at Chennai Mathematical Institute.',
		'It is open to anyone in India from Class 8 to the final year of an undergraduate degree. The questions are unconventional, and reward ideas over rote learning.'
	],
	camp: [
		'The 35–40 best scorers across the three subjects come to CMI for five days of talks and classes with leading researchers. The camp is fully funded.',
		'Past campers include medallists at the IMO and IOI.'
	],
	// CONFIRM: the numbers of questions and the 10% cutoff.
	partA: {
		text: 'Ten questions, each with a short answer. No working needed.',
		points: [
			'Answers are whole numbers',
			'Sets the cutoff for Part B',
			'Syllabus on the Resources page'
		]
	},
	partB: {
		text: 'Four to six problems where you write out a full solution.',
		points: [
			'Olympiad-style and open-ended problems',
			'Some come from current research',
			'Marked if your Part A is in the top 10%'
		]
	}
};

// The sponsors, in the order they show. `logo` is a file in static/sponsors;
// without one, the name is set as text. CONFIRM: FABRIC's site has no logo file,
// only its name in plain type, so ask them whether they have one.
export const sponsors: {
	name: string;
	role: string;
	href: string;
	logo?: { file: string; width: number; height: number };
}[] = [
	{ name: 'FABRIC', role: 'Title Partner', href: 'https://www.fabric.camp/' },
	{
		name: 'Jane Street',
		role: 'Camp and Prize Partner',
		href: 'https://www.janestreet.com/',
		logo: { file: 'jane-street.svg', width: 181, height: 49 }
	}
];

export const faq = [
	{
		id: 'exam',
		title: 'The exam',
		questions: [
			{
				q: 'Who can take STEMS?',
				a: 'Anyone studying in India from Class 8 to the final year of an undergraduate degree. Undergraduates can be studying any subject.'
			},
			{
				q: 'When and where is it?',
				a: `The tentative dates are ${examDates}. STEMS 2027 is in person, at exam centres across India. We’ll publish the list of centres soon, and it may change with registrations.`
			},
			{
				q: 'What is the paper like?',
				a: 'Each subject has its own paper in two parts. Part A has ten short-answer questions. Part B has four to six problems that need a written solution. We mark your Part B if your Part A score makes the cutoff, which is set at the top 10%.'
			},
			{
				q: 'Can I take more than one subject?',
				a: 'Yes. You can register for mathematics, physics, computer science, or any mix of them. About half of last year’s participants took more than one.'
			},
			{
				q: 'What should I study?',
				a: 'Start with the syllabus and past papers on the Resources page. The problems lean on reasoning more than on knowing a lot of theory.'
			},
			{
				q: 'Can I use books or the internet?',
				a: 'Earlier editions were online and allowed books and online sources. STEMS 2027 is in person, and we’ll publish its rules along with the list of centres.'
			}
		]
	},
	{
		id: 'registration',
		title: 'Registration',
		questions: [
			{
				q: 'How do I register?',
				a: 'Registration opens soon, on the Apply page. Follow @tessellate_cmi on Instagram to hear when it does.'
			},
			{
				q: 'What does it cost?', // CONFIRM
				a: '₹300 for each subject.'
			},
			{
				q: 'I can’t afford the fee. Can I still take part?',
				a: 'Yes. Need-based scholarships are open to anyone with a genuine need. Tick the box on the Apply page and we’ll write to you.'
			},
			{
				q: 'Which category am I in?',
				a: 'We place you by your year of study, so you don’t need to choose. School students and undergraduates write different papers.'
			}
		]
	},
	{
		id: 'camp',
		title: 'The camp',
		questions: [
			{
				q: 'What is STEMS camp?',
				a: `Five days of talks and classes at CMI, near Chennai. The tentative dates are ${campDates}.`
			},
			{
				q: 'How do I get in?',
				a: 'By your score. We invite about 35–40 of the best scorers across the three subjects.'
			},
			{
				q: 'What does the camp cost?',
				a: 'Nothing. The camp is fully funded.'
			}
		]
	}
];

// Past papers. `at` is where that year's files are: 2026 is on this site, the
// older ones are on the Tessellate CDN.
const cdn = 'https://cdn.tessellate.cmi.ac.in/stems/PastPapers';
export const subjects = ['Maths', 'Physics', 'CS'] as const;
export type Subject = (typeof subjects)[number];
export const subjectNames: Record<Subject, string> = {
	Maths: 'Mathematics',
	Physics: 'Physics',
	CS: 'Computer science'
};
export const papers: {
	year: string;
	name: string;
	at: string | null;
	sets: Record<Subject, string[]>;
}[] = [
	{
		year: '2026',
		name: '2026',
		at: null,
		sets: { Maths: ['A', 'B', 'C'], Physics: ['A', 'B'], CS: ['A', 'B'] }
	},
	{
		year: '2025-Solutions',
		name: '2025 solutions',
		at: cdn,
		sets: { Maths: ['A', 'B', 'C'], Physics: ['A', 'B'], CS: ['A', 'B'] }
	},
	{
		year: '2025',
		name: '2025',
		at: cdn,
		sets: { Maths: ['A', 'B', 'C'], Physics: ['A', 'B'], CS: ['A', 'B'] }
	},
	{
		year: '2024',
		name: '2024',
		at: cdn,
		sets: { Maths: ['A', 'B', 'C'], Physics: ['A', 'B', 'C'], CS: ['A', 'B'] }
	},
	{
		year: '2023',
		name: '2023',
		at: cdn,
		sets: { Maths: ['A', 'A(2)', 'B', 'B(2)', 'C'], Physics: ['A', 'B', 'C'], CS: ['A', 'B'] }
	},
	{
		year: '2021',
		name: '2021',
		at: cdn,
		sets: { Maths: ['A', 'B', 'C'], Physics: ['A', 'B', 'C'], CS: ['A', 'B'] }
	},
	{
		year: '2020',
		name: '2020',
		at: cdn,
		sets: { Maths: ['A', 'B'], Physics: ['A', 'B'], CS: ['A', 'B'] }
	}
];

export const syllabus = [
	{ label: 'Mathematics', file: 'Math.pdf' },
	{ label: 'Physics', file: 'Physics.pdf' },
	{ label: 'Computer science', file: 'CS.pdf' }
];

// The organisers and designers listed on the Tessellate site. CONFIRM who is
// on the STEMS team, and add the problem setters.
export const team: { title: string; people: { name: string; email: string; site?: string }[] }[] = [
	{
		title: 'Organising committee',
		people: [
			{ name: 'Rhyin Mandal', email: 'rhyinm.ug2025@cmi.ac.in' },
			{ name: 'Dhruv Patil', email: 'dhruvmp.mcs2025@cmi.ac.in' },
			{ name: 'Chiraayu Sneha Nanda', email: 'chiraayusn.ug2025@cmi.ac.in' }
		]
	},
	{
		title: 'Design',
		people: [
			{ name: 'Lilian', email: 'lilian@lunalgia.me', site: 'https://lunalgia.me' },
			{ name: 'Darshan', email: 'darshank.ug2025@cmi.ac.in' },
			{ name: 'Shameek Dalal', email: 'shameekd.ug2026@cmi.ac.in' }
		]
	},
	{ title: 'Problem setters', people: [] }
];

export const address = [
	'Chennai Mathematical Institute',
	'H1, SIPCOT IT Park, Siruseri',
	'Kelambakkam 603103'
];
export const socials = [
	{ label: 'Instagram', href: 'https://www.instagram.com/tessellate_cmi/' },
	{ label: 'YouTube', href: 'https://www.youtube.com/@TessellateCMI' },
	{ label: 'Facebook', href: 'https://www.facebook.com/CMITessellate' },
	{ label: 'Twitter', href: 'https://twitter.com/cmitessellate' },
	{ label: 'LinkedIn', href: 'https://www.linkedin.com/company/tessellate-cmi/' }
];

// The Apply page. CONFIRM the fee and the categories: these follow the 2024
// rules for mathematics, and school / undergraduate for the other two.
export const fee = 300;
export const years = [
	'Class 8',
	'Class 9',
	'Class 10',
	'Class 11',
	'Class 12',
	'Undergraduate, year 1',
	'Undergraduate, year 2',
	'Undergraduate, year 3',
	'Undergraduate, year 4 or 5'
];
export function category(subject: Subject, year: string) {
	const n = years.indexOf(year);
	if (n < 0) return '';
	if (subject === 'Maths') return n < 3 ? 'A' : n < 6 ? 'B' : 'C';
	return n < 5 ? 'A' : 'B';
}
