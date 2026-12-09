import { CELL } from '../../iso.ts';
import { cubeGrowGlsl } from './cube-grow.ts';

export const toonVertexShader = /* glsl */ `
#include <common>
#include <color_pars_vertex>
#include <shadowmap_pars_vertex>
${cubeGrowGlsl}

varying vec3 vWorld;
varying vec3 vWN;
varying vec2 vFaceUv;
#ifdef EDGE_MASK
	// Which edges of this cube's three visible faces get a line (see page-world/edge-masks.ts).
	attribute float aEdges;
	flat varying float vEdges;
	varying vec3 vCell;
	varying vec3 vCellN;
#endif

void main() {
	#ifdef EDGE_MASK
		vEdges = aEdges;
		vCell = position / ${CELL.toFixed(1)} + 0.5;
		vCellN = normal;
	#endif
	#include <color_vertex>
	#include <beginnormal_vertex>
	#include <defaultnormal_vertex>
	#include <begin_vertex>
	#ifdef CUBE_GROW
		// A pool's cube growing in (see cubes.ts).
		transformed *= cubeGrow();
	#endif
	#include <project_vertex>
	#include <worldpos_vertex>
	#include <shadowmap_vertex>

	vec4 wp = vec4( transformed, 1.0 );
	vec3 wn = normal;
	#ifdef USE_INSTANCING
		wp = instanceMatrix * wp;
		wn = mat3( instanceMatrix ) * wn;
	#endif
	vWorld = ( modelMatrix * wp ).xyz;
	vWN = normalize( mat3( modelMatrix ) * wn );
	vFaceUv = uv;
}
`;
