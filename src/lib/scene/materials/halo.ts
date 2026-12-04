import * as THREE from 'three';
import { palette } from '../iso.ts';
import { clock } from './uniforms.ts';

/**
 * The halo around the logo: an open tube of light that is strongest at the
 * base and fades out towards the top, made of thin rising rings rather than a
 * solid surface. `height` is the tube's height in its own units.
 */
export function haloMaterial(height: number): THREE.ShaderMaterial {
	const material = new THREE.ShaderMaterial({
		uniforms: {
			uHeight: { value: height },
			uColor: { value: new THREE.Color(palette.white) },
			uTime: { value: 0 }
		},
		vertexShader: /* glsl */ `
			uniform float uHeight;
			varying float vUp;
			varying float vAround;
			void main() {
				vUp = position.z / uHeight + 0.5;
				vAround = atan( position.y, position.x );
				gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
			}
		`,
		fragmentShader: /* glsl */ `
			uniform vec3 uColor;
			uniform float uTime;
			varying float vUp;
			varying float vAround;
			void main() {
				float fade = pow( 1.0 - vUp, 1.7 );
				// Rings that drift upwards, and fine vertical streaks.
				float ring = 1.0 - smoothstep( 0.08, 0.16, abs( fract( vUp * 9.0 - uTime * 0.22 ) - 0.5 ) );
				float streak = 1.0 - smoothstep( 0.1, 0.2, abs( fract( vAround * 28.0 / 6.2832 ) - 0.5 ) );
				float alpha = fade * ( 0.14 + 0.6 * ring + 0.22 * streak );
				gl_FragColor = vec4( uColor, alpha );
				#include <colorspace_fragment>
			}
		`,
		transparent: true,
		depthWrite: false,
		side: THREE.DoubleSide
	});
	material.uniforms.uTime = clock;
	return material;
}
