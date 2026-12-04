// Connects each page's world to the menu trigger, which lives in the layout
// and so stays put while pages change. Pages mount before the layout does, so
// a world that arrives first waits here for the trigger.

import type { PageWorldHandle } from '#lib/scene/page-world.ts';
import type { Trigger } from './trigger.ts';

let trigger: Trigger | null = null;
let pending: Promise<PageWorldHandle | null> | null = null;

export function connectTrigger(t: Trigger) {
	trigger = t;
	if (pending) t.attach(pending);
	return () => {
		if (trigger === t) trigger = null;
	};
}

export function attachWorld(world: Promise<PageWorldHandle | null>) {
	pending = world;
	trigger?.attach(world);
}

export function detachWorld() {
	pending = null;
	trigger?.detach();
}

/** Where the menu's drive starts, for the world's tower. */
export const menuOrigin = () => trigger?.origin() ?? { x: 0, y: innerHeight / 2 };

/** Follow a link in the page through the trigger. False when it cannot (no world). */
export const followLink = (href: string) => trigger?.go(href) ?? false;
