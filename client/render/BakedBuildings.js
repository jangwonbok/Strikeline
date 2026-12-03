// Blender 로 만든 맵 구조물 (tools/blender/build_alley.py → models/alley_blocks.glb + alley_ao.webp + alley_gi.webp).
// 건물 블록, 담장, 안쪽 벽, 기둥, 낮은 벽을 레드 쪽 절반만 만들고 반대편은 180° 복제.
// 충돌 상자 자리에 창문이 파인 건물·창턱·층 띠·옥상 난간·부서진 모서리·철근·배수관을 놓고,
// 구운 구석 음영(AO, 두 번째 UV)을 실사 PBR 재질에 얹는다. 맵이 원점 대칭이라 반대편은 180° 돌린 복제.
// 이 모델이 덮는 상자 번호는 GLB 의 scene extras.covers (레드 쪽) → 대칭 짝까지 계산해 MapView 가 그리지 않는다.
import * as THREE from 'three';
import { ASSETS } from './assets.js';
import { weather } from './weathering.js';

/** 재질 이름 → [텍스처, 색, 풍화] */
const LOOK = {
  wall: ['concrete_wall_008', '#e2d3b8', { grime: 0.5, grimeH: 1.6, streak: 0.4, macro: 0.4 }],
  trim: ['concrete_wall_008', '#cfc4ae', { grime: 0.15, grimeH: 0.4, streak: 0.45, macro: 0.3 }],
  metal: ['rusty_metal_shutter', '#9a8f84', null],
  concrete: ['concrete_wall_008', '#ddd5c6', { grime: 0.5, grimeH: 1.4, streak: 0.38, macro: 0.4 }],
};
/** 구운 간접광(햇빛이 벽·바닥에 튕긴 빛) 세기. 실시간 하늘빛(반구광)에 더해진다 */
export const GI_INTENSITY = 1.6;

function material(name, ao, gi) {
  const baked = { aoMap: ao, lightMap: gi, lightMapIntensity: GI_INTENSITY };
  if (name === 'void') return new THREE.MeshStandardMaterial({ color: '#141312', roughness: 1, ...baked });
  if (name === 'wood') return new THREE.MeshStandardMaterial({ color: '#6e5638', roughness: 0.9, ...baked });
  const [tex, color, w] = LOOK[name] || LOOK.wall;
  const t = ASSETS.tex[tex];
  const m = new THREE.MeshStandardMaterial({
    map: t?.map || null, normalMap: t?.normalMap || null, roughnessMap: t?.roughnessMap || null,
    color, roughness: 1, metalness: name === 'metal' ? 0.3 : 0, ...baked, aoMapIntensity: 1,
  });
  if (w) weather(m, w);
  return m;
}

const same = (a, b) => Math.abs(a - b) < 0.02;

/**
 * @returns {{ group: THREE.Group, covered: Set<object> }} covered = 그리지 않을 map.boxes 항목
 */
export function bakedBuildings(map) {
  const group = new THREE.Group();
  const covered = new Set();
  const g = ASSETS.gltf.alleyBlocks;
  if (map.id !== 'warehouse' || !g) return { group, covered };

  let idx = [];
  try { idx = JSON.parse(g.scene.userData.covers || '[]'); } catch { /* 없음 */ }
  for (const i of idx) {
    const b = map.boxes[i];
    if (!b) continue;
    covered.add(b);
    // 원점 대칭 짝: min/max 가 (-x, y, -z) 로 뒤집힌 상자
    const twin = map.boxes.find((o) => o.mat === b.mat && same(o.min[0], -b.max[0]) && same(o.max[0], -b.min[0])
      && same(o.min[2], -b.max[2]) && same(o.max[2], -b.min[2]) && same(o.min[1], b.min[1]) && same(o.max[1], b.max[1]));
    if (twin) covered.add(twin);
  }

  const ao = ASSETS.baked.alleyBlocks || null;
  const gi = ASSETS.baked.alleyGI || null;
  const mats = {};
  const src = g.scene.clone(true);
  src.traverse((o) => {
    if (!o.isMesh) return;
    const name = (o.material.name || 'wall').replace(/\.\d+$/, '');
    o.material = mats[name] ||= material(name, ao, gi);
    o.castShadow = true;
    o.receiveShadow = true;
  });
  const twin = src.clone(true);
  twin.rotation.y = Math.PI; // (x, z) → (-x, -z)
  group.add(src, twin);
  return { group, covered };
}
