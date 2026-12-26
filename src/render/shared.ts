import { ShaderMaterial, Vector3 } from 'three'

// All lengths in planetary radii. The camera stays within 21 of the origin.
export const starRadius=100
export const sun = new Vector3(-.114,.078,-1).setLength(1000)

export { seeded } from '../core/seed'

// Display-space shader palette shared by the backdrop, solids and optical effects.
export function surface(fragmentShader: string) {
  return new ShaderMaterial({
    uniforms: { sun: { value: sun } },
    vertexShader: `
      varying vec3 p;
      void main(){
        vec4 world = modelMatrix * vec4(position,1.);
        p = world.xyz;
        gl_Position = projectionMatrix * viewMatrix * world;
      }`,
    fragmentShader: 'uniform vec3 sun; varying vec3 p;\n' + fragmentShader
  })
}
