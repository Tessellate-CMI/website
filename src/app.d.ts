// See https://svelte.dev/docs/kit/types#app.d.ts
// for information about these interfaces
declare global {
	namespace App {
		// interface Error {}
		// interface Locals {}
		// interface PageData {}
		interface PageState {
			/** Phones: the open menu's history entry, so the back gesture closes it. */
			menu?: boolean;
		}
		// interface Platform {}
	}
	interface Window {
		/** Instagram's embed.js (InstagramEmbed.svelte), once loaded. */
		instgrm?: { Embeds: { process(): void } };
	}
}

export {};
