// 낡은 느낌(풍화) 셰이더 보강: 표준 재질에 월드 좌표 기반 얼룩을 더한다.
//  - 바닥 쪽 흙때 (벽 아래 30~120cm 가 어둡고 누렇게)
//  - 위에서 흘러내린 빗물 자국 (세로로 늘어난 노이즈)
//  - 큰 얼룩 (같은 텍스처가 반복돼 보이는 것을 깨뜨림)
// 텍스처를 더 받지 않고 시안의 "오래된 콘크리트" 질감을 낸다.
import * as THREE from 'three';

const NOISE = /* glsl */`
varying vec3 vWPos;
uniform vec4 wParams;   // x 흙때 세기, y 흙때 높이(m), z 빗물자국, w 큰 얼룩
uniform float wBaseY;
float wHash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float wNoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(wHash(i), wHash(i + vec2(1, 0)), f.x), mix(wHash(i + vec2(0, 1)), wHash(i + vec2(1, 1)), f.x), f.y); }
float wFbm(vec2 p){ float v = 0.0, a = 0.5; for (int i = 0; i < 4; i++) { v += a * wNoise(p); p *= 2.07; a *= 0.5; } return v; }
`;

const APPLY = /* glsl */`
{
  float along = vWPos.x + vWPos.z;
  float macro = wFbm(vWPos.xz * 0.07 + vec2(vWPos.y * 0.03));
  float streak = wFbm(vec2(along * 1.9, vWPos.y * 0.09 + wNoise(vec2(along * 0.4, 0.0)) * 3.0));
  float ground = 1.0 - smoothstep(0.0, wParams.y, vWPos.y - wBaseY);
  ground *= 0.75 + 0.5 * wNoise(vec2(along * 1.3, 2.0));
  float dirt = ground * wParams.x + smoothstep(0.52, 0.85, streak) * wParams.z + (macro - 0.5) * wParams.w;
  vec3 tint = mix(vec3(1.0), vec3(1.04, 0.93, 0.78), clamp(ground, 0.0, 1.0) * 0.35);
  diffuseColor.rgb *= tint * clamp(1.0 - dirt, 0.35, 1.25);
}
`;

/**
 * @param {THREE.MeshStandardMaterial} mat
 * @param {{grime?:number, grimeH?:number, streak?:number, macro?:number, baseY?:number}} o
 */
export function weather(mat, o = {}) {
  const p = new THREE.Vector4(o.grime ?? 0.45, o.grimeH ?? 1.1, o.streak ?? 0.3, o.macro ?? 0.35);
  const baseY = o.baseY ?? 0;
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.wParams = { value: p };
    sh.uniforms.wBaseY = { value: baseY };
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWPos;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>\n${NOISE}`)
      .replace('#include <map_fragment>', `#include <map_fragment>\n${APPLY}`);
  };
  mat.customProgramCacheKey = () => `weather:${p.toArray().join(',')}:${baseY}`;
  return mat;
}
