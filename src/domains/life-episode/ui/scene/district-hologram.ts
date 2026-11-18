import { AdditiveBlending, Color, ShaderMaterial, UniformsLib, UniformsUtils } from "three";

/** Light fills only the missing masonry. Fresnel emission is a surface rim, never wire geometry. */
export function hologramMaterial(accent: string) {
  return new ShaderMaterial({
    uniforms: UniformsUtils.merge([UniformsLib.fog, { accent: { value: new Color(accent) }, time: { value: 0 } }]), transparent: true, depthWrite: false, blending: AdditiveBlending, fog: true,
    vertexShader: `#include <common>
      #include <fog_pars_vertex>
      varying vec3 viewNormal; varying vec3 viewDirection; varying float worldHeight;
      void main(){
        mat4 instance = mat4(1.);
        #ifdef USE_INSTANCING
          instance = instanceMatrix;
        #endif
        vec4 local = instance * vec4(position,1.);
        vec4 mvPosition = modelViewMatrix * local;
        mat3 im = mat3(instance);
        vec3 adjusted = normal / vec3(dot(im[0],im[0]),dot(im[1],im[1]),dot(im[2],im[2]));
        viewNormal = normalize(normalMatrix * im * adjusted);
        viewDirection = -mvPosition.xyz; worldHeight = (modelMatrix * local).y;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: `#include <common>
      #include <fog_pars_fragment>
      uniform vec3 accent; uniform float time;
      varying vec3 viewNormal; varying vec3 viewDirection; varying float worldHeight;
      void main(){
        float rim = pow(1. - abs(dot(normalize(viewNormal),normalize(viewDirection))),2.2);
        float scan = exp(-pow((fract(worldHeight*.15-time*.055)-.5)*28.,2.));
        gl_FragColor = vec4(accent*(1.1+rim*1.2+scan*.5),.1+rim*.22+scan*.12);
        #include <fog_fragment>
        #include <colorspace_fragment>
      }`,
  });
}
