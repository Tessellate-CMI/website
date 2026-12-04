import type * as THREE from 'three';

export type ExhibitKit = {
	/** The scene's material for a Blender material name (pink, aqua, ink...). */
	material(name: string): THREE.Material;
	/** Give a mesh the scene's ink edges and outline, and track what it allocates. */
	decorate(mesh: THREE.Mesh): void;
	/** Dispose of this with the scene. */
	track<T extends { dispose(): void }>(x: T): T;
};

export type Exhibit = {
	/** Stand this on the base: base at z = 0, centred on the origin. */
	root: THREE.Group;
	/** Resolves once the model is in, or rejects if it could not be loaded. */
	ready: Promise<void>;
	/** True once arrive() has been called. */
	readonly arrived: boolean;
	/** It has come into view at time t: start its entrance. */
	arrive(t: number): void;
	/** Pose every moving part for time t, in seconds. */
	update(t: number): void;
};

export type ExhibitOptions = {
	/** Draw one pose and keep still (reduced motion). */
	still: boolean;
	/** The die tumbles round a square of its own size instead of hopping in place. */
	dieLoop?: boolean;
	/**
	 * A print to lay on the tee's front: an image, and where it sits on the
	 * torso (u0, u1 across it, -1 to 1; v0, v1 up from the hem to the shoulder).
	 */
	print?: { url: string; box: [number, number, number, number] };
	/** Swap in a material of the caller's for a Blender material name. */
	materials?: Record<string, THREE.Material>;
	/** Something changed outside a frame (a texture came in): draw again. */
	onChange?: () => void;
	/**
	 * The tee: which end of the rail it rides in from, -1 the left (on screen)
	 * or 1 the right. Asked each frame, as the page's layout can change it.
	 */
	entry?: () => number;
};
