import type { Picture } from '@sveltejs/enhanced-img';

export type MerchItem = {
	name: string;
	/** Leave out until prices are set. */
	price?: string;
	description: string;
	// File name inside src/lib/assets/merch/, e.g. "tee-black.jpg". Optional.
	image?: string;
};

// Showcase only: there is no cart or checkout. PLACEHOLDER items: the 2027
// designs are not final, so there are no pictures or prices yet.
export const merch: MerchItem[] = [
	{
		name: 'Fest T-shirt',
		description: 'This year’s quirky maths design, usually with a joke you have to work out.'
	},
	{ name: 'Hoodie', description: 'The same idea, for the Chennai winter (all two weeks of it).' },
	{ name: 'Tote Bag', description: 'For carrying cubes, chess clocks and board games.' }
];

const merchImages = import.meta.glob<Picture>('/src/lib/assets/merch/*.{avif,jpg,jpeg,png,webp}', {
	eager: true,
	import: 'default',
	query: { enhanced: true }
});

export function merchImage(file?: string): Picture | undefined {
	return file ? merchImages[`/src/lib/assets/merch/${file}`] : undefined;
}
