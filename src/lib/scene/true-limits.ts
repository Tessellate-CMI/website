// Privacy add-ons such as CanvasBlocker report some of WebGL's limits lower
// than they are, at random, so a page cannot be recognised by them. three.js
// believes them: it keeps one slot per vertex attribute up to the reported
// limit, and an attribute past it is never switched on, so it reads 0. With
// the limit halved to 8, the terrain cubes' edge mask (their last attribute)
// read 0 and every cube lost its lines. WebGL 2 guarantees these minimums, so a
// lower figure is never true.

const WEBGL2_MINIMUM: Record<number, number> = {
	0x8869: 16, // MAX_VERTEX_ATTRIBS
	0x8872: 16, // MAX_TEXTURE_IMAGE_UNITS
	0x8b4c: 16, // MAX_VERTEX_TEXTURE_IMAGE_UNITS
	0x8b4d: 32, // MAX_COMBINED_TEXTURE_IMAGE_UNITS
	0x8dfb: 256, // MAX_VERTEX_UNIFORM_VECTORS
	0x8dfc: 15, // MAX_VARYING_VECTORS
	0x8dfd: 224, // MAX_FRAGMENT_UNIFORM_VECTORS
	0x0d33: 2048 // MAX_TEXTURE_SIZE
};

/**
 * Make the WebGL 2 context `canvas` gives three.js report no limit below WebGL
 * 2's minimum. Call before handing the canvas to a WebGLRenderer.
 */
export function trueLimits(canvas: HTMLCanvasElement) {
	const getContext = canvas.getContext.bind(canvas) as (
		type: string,
		options?: unknown
	) => RenderingContext | null;
	canvas.getContext = ((type: string, options?: unknown) => {
		const gl = getContext(type, options);
		if (gl instanceof WebGL2RenderingContext && !('trueLimits' in gl)) {
			const getParameter = gl.getParameter.bind(gl);
			Object.assign(gl, {
				trueLimits: true,
				getParameter(name: number) {
					const value = getParameter(name);
					const least = WEBGL2_MINIMUM[name];
					return least !== undefined && typeof value === 'number' ? Math.max(value, least) : value;
				}
			});
		}
		return gl;
	}) as typeof canvas.getContext;
}
