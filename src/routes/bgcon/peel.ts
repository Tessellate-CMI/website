// Draws a peeling page on the graphics card. The two sides of the page are
// textures, sent once; after that a frame is a handful of numbers saying where
// the crease is, and the shader works out every pixel from its distance to it.
//
// Flat, the page is drawn pixel for pixel as pdf.js drew it, so nothing blurs
// or sharpens as the paper takes the real page's place.

const vertexShader = `
attribute vec2 corner;
void main() { gl_Position = vec4(corner, 0.0, 1.0); }
`;

// Places are in screen pixels from the page's top left corner, y down.
const fragmentShader = `
precision highp float;
uniform sampler2D front;
uniform sampler2D back;
uniform float canvasHeight;
uniform vec2 origin;    // The page's corner on the canvas.
uniform vec2 size;      // The page.
uniform float sharpness; // Screen pixels to a CSS pixel.
uniform bool single;    // One page at a time, on a phone.
uniform vec2 middle;    // A point on the crease.
uniform vec2 across;    // Square to the crease, towards where the corner was.
uniform float pulled;   // How far the corner has come.
uniform float depth;    // How deep the shadows are.
uniform float solid;    // The folded part's opacity.

// How far outside the page a place is (below 0: inside).
float outsidePage(vec2 p) {
	vec2 past = max(-p, p - size);
	return length(max(past, 0.0)) + min(max(past.x, past.y), 0.0);
}
// How much of a pixel is inside an edge this far off.
float inside(float distance) { return clamp(0.5 - distance, 0.0, 1.0); }

vec3 tint(vec3 under, vec3 colour, float amount) { return mix(under, colour, amount); }
vec4 lay(vec4 under, vec3 colour, float alpha) {
	return vec4(colour * alpha, alpha) + under * (1.0 - alpha);
}
// The shadow at the spine, as in PageTurner's drawPage.
vec3 spine(vec3 paper, float fromSpine) {
	if (single) return paper;
	float t = fromSpine / (0.09 * size.x);
	float dark = t < 0.35 ? mix(0.45, 0.12, t / 0.35) : mix(0.12, 0.0, min(1.0, (t - 0.35) / 0.65));
	return tint(paper, vec3(40.0, 20.0, 5.0) / 255.0, dark);
}

void main() {
	vec2 p = vec2(gl_FragCoord.x, canvasHeight - gl_FragCoord.y) - origin;
	float beyond = dot(p - middle, across);
	float page = inside(outsidePage(p));
	vec4 colour = vec4(0.0);

	// The part still lying down, darker as it rises to the crease.
	vec3 lying = spine(texture2D(front, p / size).rgb, p.x);
	float rising = clamp(1.0 + beyond / (0.12 * size.x), 0.0, 1.0);
	lying = tint(lying, vec3(50.0, 25.0, 5.0) / 255.0, 0.22 * depth * rising);
	colour = lay(colour, lying, page * inside(beyond));

	// The shadow on the page it has uncovered.
	if (beyond > 0.0 && pulled > 0.0) {
		float t = beyond / min(0.3 * size.x, pulled);
		float dark = t < 0.3 ? mix(0.5, 0.2, t / 0.3) : mix(0.2, 0.0, min(1.0, (t - 0.3) / 0.7));
		colour = lay(colour, vec3(30.0, 12.0, 0.0) / 255.0, dark * depth * page);
	}

	// The folded part: the page mirrored in the crease, with a shadow all round.
	vec2 q = p - 2.0 * beyond * across;
	float outsideFold = max(outsidePage(q), beyond);
	float near = clamp(1.0 - outsideFold / (22.0 * sharpness), 0.0, 1.0);
	float shadow = 1.0 - pow(1.0 - 0.055 * depth, 9.0 * near);
	colour = lay(colour, vec3(20.0, 8.0, 0.0) / 255.0, shadow * solid);

	vec3 fold;
	if (single) {
		// Bare parchment, with the front showing faintly through it.
		fold = tint(texture2D(front, q / size).rgb, vec3(227.0, 205.0, 156.0) / 255.0, 0.88);
	} else {
		fold = spine(texture2D(back, vec2(1.0 - q.x / size.x, q.y / size.y)).rgb, q.x);
	}
	// Light on the bend: dark in the crease, then a soft highlight.
	if (pulled > 0.0) {
		vec4 brown = vec4(vec3(60.0, 30.0, 5.0) / 255.0, 1.0);
		vec4 cream = vec4(vec3(255.0, 246.0, 220.0) / 255.0, 1.0);
		float t = clamp(-beyond / min(0.45 * size.x, pulled / 2.0), 0.0, 1.0);
		vec4 light =
			t < 0.14 ? mix(brown * 0.38, brown * 0.12, t / 0.14) :
			t < 0.32 ? mix(brown * 0.12, cream * 0.3, (t - 0.14) / 0.18) :
			t < 0.7 ? mix(cream * 0.3, vec4(0.0), (t - 0.32) / 0.38) :
			mix(vec4(0.0), brown * 0.08, (t - 0.7) / 0.3);
		light *= depth;
		fold = light.rgb + fold * (1.0 - light.a);
	}
	gl_FragColor = lay(colour, fold, inside(outsideFold) * solid);
}
`;

export type Crease = {
	/** In screen pixels from the page's top left corner. */
	middle: { x: number; y: number };
	across: { x: number; y: number };
	pulled: number;
	/** From 0 to 1. */
	depth: number;
	solid: number;
};

export type Peel = NonNullable<ReturnType<typeof createPeel>>;

/** The peeling page, on a canvas of its own; null where there is no WebGL. */
export function createPeel(parchment: [number, number, number]) {
	const canvas = document.createElement('canvas');
	const gl = canvas.getContext('webgl', { antialias: false });
	if (!gl) return null;

	const program = gl.createProgram();
	for (const [type, source] of [
		[gl.VERTEX_SHADER, vertexShader],
		[gl.FRAGMENT_SHADER, fragmentShader]
	] as const) {
		const shader = gl.createShader(type)!;
		gl.shaderSource(shader, source);
		gl.compileShader(shader);
		gl.attachShader(program, shader);
	}
	gl.linkProgram(program);
	if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
	gl.useProgram(program);
	const at = (name: string) => gl.getUniformLocation(program, name);
	const places = {
		canvasHeight: at('canvasHeight'),
		origin: at('origin'),
		size: at('size'),
		sharpness: at('sharpness'),
		single: at('single'),
		middle: at('middle'),
		across: at('across'),
		pulled: at('pulled'),
		depth: at('depth'),
		solid: at('solid')
	};
	gl.uniform1i(at('front'), 0);
	gl.uniform1i(at('back'), 1);

	// One triangle that covers the canvas.
	gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
	gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
	const corner = gl.getAttribLocation(program, 'corner');
	gl.enableVertexAttribArray(corner);
	gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0);

	function newTexture() {
		const texture = gl!.createTexture();
		gl!.bindTexture(gl!.TEXTURE_2D, texture);
		for (const side of [gl!.TEXTURE_WRAP_S, gl!.TEXTURE_WRAP_T])
			gl!.texParameteri(gl!.TEXTURE_2D, side, gl!.CLAMP_TO_EDGE);
		gl!.texParameteri(gl!.TEXTURE_2D, gl!.TEXTURE_MIN_FILTER, gl!.LINEAR);
		return texture;
	}
	const blank = newTexture();
	gl.texImage2D(
		gl.TEXTURE_2D,
		0,
		gl.RGB,
		1,
		1,
		0,
		gl.RGB,
		gl.UNSIGNED_BYTE,
		new Uint8Array(parchment)
	);

	const sent: { picture: HTMLCanvasElement; texture: WebGLTexture }[] = [];
	/** Sends a page's picture to the card, unless it is there already. */
	function send(page: number, picture: HTMLCanvasElement) {
		if (sent[page]?.picture === picture) return;
		if (sent[page]) gl!.deleteTexture(sent[page].texture);
		const texture = newTexture();
		gl!.texImage2D(gl!.TEXTURE_2D, 0, gl!.RGB, gl!.RGB, gl!.UNSIGNED_BYTE, picture);
		sent[page] = { picture, texture };
	}

	/** Gets ready to turn a page. Sizes are in screen pixels. */
	function start(options: {
		width: number;
		height: number;
		origin: { x: number; y: number };
		page: { width: number; height: number };
		sharpness: number;
		single: boolean;
		front: number | null;
		back: number | null;
	}) {
		const { width, height, origin, page } = options;
		if (canvas.width !== width) canvas.width = width;
		if (canvas.height !== height) canvas.height = height;
		gl!.viewport(0, 0, width, height);
		gl!.uniform1f(places.canvasHeight, height);
		gl!.uniform2f(places.origin, origin.x, origin.y);
		gl!.uniform2f(places.size, page.width, page.height);
		gl!.uniform1f(places.sharpness, options.sharpness);
		gl!.uniform1i(places.single, options.single ? 1 : 0);
		[options.front, options.back].forEach((side, unit) => {
			gl!.activeTexture(gl!.TEXTURE0 + unit);
			gl!.bindTexture(gl!.TEXTURE_2D, (side !== null && sent[side]?.texture) || blank);
		});
	}

	function draw({ middle, across, pulled, depth, solid }: Crease) {
		gl!.uniform2f(places.middle, middle.x, middle.y);
		gl!.uniform2f(places.across, across.x, across.y);
		gl!.uniform1f(places.pulled, pulled);
		gl!.uniform1f(places.depth, depth);
		gl!.uniform1f(places.solid, solid);
		gl!.drawArrays(gl!.TRIANGLES, 0, 3);
	}

	function destroy() {
		gl!.getExtension('WEBGL_lose_context')?.loseContext();
	}

	return { canvas, send, start, draw, destroy, isLost: () => gl.isContextLost() };
}
