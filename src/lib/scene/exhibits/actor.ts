import type { ExhibitKit, ExhibitOptions } from './types.ts';
import type { ModelParts } from './model-parts.ts';

/** Poses some of a model's parts for time t, in seconds. */
export type Actor = (t: number) => void;

export type ActorContext = {
	options: ExhibitOptions;
	kit: ExhibitKit;
	/** Seconds since the exhibit arrived in view, or -1 before that. */
	since(): number;
	/** The model makes its own entrance, rather than rising out of its base. */
	ownEntrance(): void;
};

/**
 * Looks for the parts one kind of exhibit moves, and returns what moves
 * them, or null if the model has none of them.
 */
export type ActorMaker = (parts: ModelParts, context: ActorContext) => Actor | null;
