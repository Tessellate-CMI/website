import list from './speakers.json';

// The list on the Tessellate site, with its misspelt institute names put
// right. (Anand Louis was in it twice.)
export const speakers = list
	.filter((one, n) => list.findIndex((other) => other.name === one.name) === n)
	.map((one) => ({
		...one,
		name: one.name === 'Xavier Vinneot' ? 'Xavier Viennot' : one.name,
		university: one.university
			.replace('Institue', 'Institute')
			.replace('Institute For Mathematical Science', 'Institute of Mathematical Sciences')
			.replace('University Of', 'University of')
			.replace(/^TIFR$/, 'Tata Institute of Fundamental Research')
	}));
