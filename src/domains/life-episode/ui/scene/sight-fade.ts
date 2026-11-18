import { Vector3, type Material, type WebGLProgramParametersWithUniforms, type WebGLRenderer } from "three";

/**
 * One shared sight corridor between the camera and the subject (the player while exploring, the
 * speaker while talking). Static scenery inside the corridor dissolves with a screen-door pattern,
 * so the camera never has to push into the player to see past a building.
 *
 * Materials are patched once, when the city is baked. Nothing is cloned or recompiled while playing.
 */
export const sightUniforms = {
  sightEye: { value: new Vector3() },
  sightTarget: { value: new Vector3() },
  sightEnabled: { value: 0 },
};

const KEY = "sight-fade-v2";

export function withSightFade<M extends Material>(material: M): M {
  if (material.userData.sightFade) return material;
  const previous = material.onBeforeCompile.bind(material);
  material.onBeforeCompile = (shader: WebGLProgramParametersWithUniforms, renderer: WebGLRenderer) => {
    previous(shader, renderer);
    Object.assign(shader.uniforms, sightUniforms);
    shader.vertexShader = `varying vec3 vSightWorld;\n${shader.vertexShader}`.replace("#include <worldpos_vertex>", `#include <worldpos_vertex>
      vec4 sightPosition = vec4(transformed, 1.0);
      #ifdef USE_INSTANCING
        sightPosition = instanceMatrix * sightPosition;
      #endif
      vSightWorld = (modelMatrix * sightPosition).xyz;`);
    shader.fragmentShader = `varying vec3 vSightWorld; uniform vec3 sightEye; uniform vec3 sightTarget; uniform float sightEnabled;\n${shader.fragmentShader}`.replace("#include <clipping_planes_fragment>", `#include <clipping_planes_fragment>
      if (sightEnabled > 0.5 && vSightWorld.y > 0.15) {
        vec3 sight = sightTarget - sightEye;
        float along = dot(vSightWorld - sightEye, sight) / max(dot(sight, sight), 0.01);
        if (along > 0.02 && along < 0.94) {
          float radius = mix(1.6, 0.9, along);
          float separation = length(vSightWorld - (sightEye + sight * along));
          float opacity = mix(0.1, 1.0, smoothstep(radius * 0.65, radius, separation));
          float screenDoor = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
          if (screenDoor > opacity) discard;
        }
      }`);
  };
  const previousKey = material.customProgramCacheKey.bind(material);
  material.customProgramCacheKey = () => `${previousKey()}:${KEY}`;
  material.userData.sightFade = true;
  return material;
}
