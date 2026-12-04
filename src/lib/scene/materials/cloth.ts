import * as THREE from 'three';
import { sun } from './uniforms.ts';

/**
 * Cloth in any colour (the merch tees), shaded the way the palette materials
 * are: one flat tone where the sun reaches, a darker one where it does not.
 * Near-black cloth is lifted a little in the light so its form still shows.
 */
export function clothMaterial(color: string): THREE.ShaderMaterial {
	return new THREE.ShaderMaterial({
		uniforms: {
			uColor: { value: new THREE.Color(color) },
			uLightDir: sun
		},
		vertexShader: /* glsl */ `
			varying vec3 vNormal;
			void main() {
				vNormal = normalize( mat3( modelMatrix ) * normal );
				gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
			}
		`,
		fragmentShader: /* glsl */ `
			uniform vec3 uColor;
			uniform vec3 uLightDir;
			varying vec3 vNormal;
			void main() {
				float light = dot( normalize( vNormal ), -uLightDir );
				vec3 lit = uColor + ( 1.0 - uColor ) * 0.008;
				gl_FragColor = vec4( light > 0.2 ? lit : uColor * 0.7, 1.0 );
				#include <colorspace_fragment>
			}
		`
	});
}
