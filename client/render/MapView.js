// 충돌 상자 목록으로 맵을 그린다. 실사 PBR 텍스처(Poly Haven)가 있으면 쓰고, 없으면 절차적 텍스처.
// m_crate / m_barrier / m_barrel 상자는 같은 크기의 실제 3D 모델로 그린다.
import * as THREE from 'three';
import { gridTexture, crateTexture, textTexture, containerTexture, brickTexture, asphaltTexture, sprayTexture } from './textures.js';
import { concreteMat } from './Environment.js';
import { ASSETS } from './assets.js';
import { weather } from './weathering.js';
import { decorateBlocks } from './Buildings.js';
import { mapDecor } from './AlleyDecor.js';
import { bakedBuildings } from './BakedBuildings.js';
import { mergeStatic } from './mergeStatic.js';

/** 실사 재질: [텍스처 이름, 타일(m), 색 곱, 거칠기, 노멀 세기] */
const PBR = {
  ground: ['concrete_floor_worn_001', 3, '#bfb3a0', 1, 1],
  cwall: ['concrete_wall_008', 4, '#ece2cf', 1, 1],
  cwall_low: ['concrete_wall_008', 2.5, '#e2dccc', 1, 1],
  bldg: ['concrete_wall_008', 4, '#d9cdb8', 1, 1],
  beige: ['beige_wall_001', 3, '#ffffff', 1, 1],
  iron: ['worn_corrugated_iron', 2.5, '#c9c4bb', 1, 1],
  shutter: ['rusty_metal_shutter', 3, '#ffffff', 1, 1],
  // 훈련장도 같은 실사 질감으로
  floor: ['concrete_floor_worn_001', 3, '#cfc6b6', 1, 1],
  wall: ['concrete_wall_008', 4, '#e6dccb', 1, 1],
  concrete: ['concrete_wall_008', 2.5, '#ddd5c6', 1, 1],
  metal: ['worn_corrugated_iron', 2.5, '#b9b6ae', 1, 1],
};
/** 풍화(흙때·빗물 자국·얼룩) 세기. 바닥은 큰 얼룩만 */
const WEATHER = {
  ground: { grime: 0, streak: 0, macro: 0.5 },
  floor: { grime: 0, streak: 0, macro: 0.45 },
  cwall: { grime: 0.5, grimeH: 1.4, streak: 0.38, macro: 0.4 },
  wall: { grime: 0.5, grimeH: 1.4, streak: 0.38, macro: 0.4 },
  bldg: { grime: 0.5, grimeH: 1.6, streak: 0.4, macro: 0.4 },
  cwall_low: { grime: 0.35, grimeH: 0.6, streak: 0.2, macro: 0.35 },
  concrete: { grime: 0.35, grimeH: 0.6, streak: 0.2, macro: 0.35 },
  beige: { grime: 0.45, grimeH: 1.2, streak: 0.35, macro: 0.35 },
  iron: { grime: 0.2, grimeH: 0.8, streak: 0.3, macro: 0.3 },
  metal: { grime: 0.2, grimeH: 0.8, streak: 0.3, macro: 0.3 },
};
const CONT_COLOR = { cont_b: '#2c5d8f', cont_r: '#8e3a2c', cont_g: '#3f6e4a', cont_y: '#b58a2c' };

const MATERIALS = {
  floor: () => ({ map: gridTexture('#5f6974', '#3f4750', { accent: '#e0a43a' }), roughness: 0.95 }),
  asphalt: () => ({ map: asphaltTexture(), roughness: 0.95, tile: 4 }),
  wall: () => ({ map: concreteMat(), roughness: 0.95, tile: 6 }),
  concrete: () => ({ map: concreteMat(), roughness: 0.92, tile: 3, color: '#c4c0b8' }),
  wood: () => ({ map: gridTexture('#a7814f', '#7a5a33', { noise: 18 }), roughness: 0.8 }),
  crate: () => ({ map: crateTexture(), roughness: 0.8, crate: true }),
  metal: () => ({ map: gridTexture('#5d7486', '#3d5163', { accent: '#2fd6c8' }), roughness: 0.55, metalness: 0.2 }),
  steel: () => ({ map: gridTexture('#d8a531', '#9a7420', { noise: 14 }), roughness: 0.5, metalness: 0.45, tile: 1 }),
  brick: () => ({ map: brickTexture(), roughness: 0.92, tile: 2 }),
  roof: () => ({ map: gridTexture('#4c535b', '#363c42'), roughness: 0.8, tile: 2 }),
  cont_r: () => ({ map: containerTexture('#9e3a2f'), roughness: 0.7, tile: 2.6, container: true }),
  cont_b: () => ({ map: containerTexture('#2f5f8e'), roughness: 0.7, tile: 2.6, container: true }),
  cont_g: () => ({ map: containerTexture('#3f6e4a'), roughness: 0.7, tile: 2.6, container: true }),
  cont_y: () => ({ map: containerTexture('#b58a2c'), roughness: 0.7, tile: 2.6, container: true }),
};

/** 면마다 실제 크기(m)에 맞춰 UV 를 늘려서 텍스처 비율이 유지되게 한다 */
function boxGeometry(w, h, d, tile) {
  const g = new THREE.BoxGeometry(w, h, d);
  const uv = g.attributes.uv;
  const dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]]; // +x -x +y -y +z -z
  for (let f = 0; f < 6; f++) {
    for (let v = 0; v < 4; v++) {
      const i = f * 4 + v;
      uv.setXY(i, (uv.getX(i) * dims[f][0]) / tile, (uv.getY(i) * dims[f][1]) / tile);
    }
  }
  return g;
}

/** 모델을 충돌 상자 크기에 맞춰 배치 (모델의 긴 축을 상자의 긴 축에 맞춤) */
function placeProp(gltf, b, w, h, d) {
  const src = gltf.scene.clone(true);
  const bb = new THREE.Box3().setFromObject(src);
  const sz = bb.getSize(new THREE.Vector3());
  const modelLongX = sz.x >= sz.z;
  const boxLongX = w >= d;
  const holder = new THREE.Group();
  holder.add(src);
  if (modelLongX !== boxLongX) src.rotation.y = Math.PI / 2;
  const mx = modelLongX === boxLongX ? sz.x : sz.z;
  const mz = modelLongX === boxLongX ? sz.z : sz.x;
  holder.scale.set(w / mx, h / sz.y, d / mz);
  const c = bb.getCenter(new THREE.Vector3());
  // 원점 보정: 모델 중심을 (회전한 뒤) 상자 가운데·바닥으로
  src.position.copy(new THREE.Vector3(-c.x, -bb.min.y, -c.z).applyAxisAngle(new THREE.Vector3(0, 1, 0), src.rotation.y));
  holder.position.set((b.min[0] + b.max[0]) / 2, b.min[1], (b.min[2] + b.max[2]) / 2);
  holder.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return holder;
}

export function buildMapView(map, scene) {
  const group = new THREE.Group();
  const mats = {};
  const getMat = (name) => {
    if (!mats[name]) {
      const p = PBR[name];
      const set = p && ASSETS.tex[p[0]];
      if (set?.map) {
        const m = new THREE.MeshStandardMaterial({ map: set.map, normalMap: set.normalMap, roughnessMap: set.roughnessMap, color: p[2], roughness: p[3], normalScale: new THREE.Vector2(p[4], p[4]) });
        if (WEATHER[name]) weather(m, WEATHER[name]);
        mats[name] = { mat: m, tile: p[1] };
        return mats[name];
      }
      const cs = ASSETS.tex.container_side;
      if (CONT_COLOR[name] && cs?.normalMap) {
        // 컨테이너: 색은 절차적(녹·얼룩), 골 모양은 실사 노멀맵
        mats[name] = { mat: weather(new THREE.MeshStandardMaterial({ map: containerTexture(CONT_COLOR[name]), normalMap: cs.normalMap, roughnessMap: cs.roughnessMap, roughness: 1, metalness: 0.25 }), { grime: 0.3, grimeH: 0.7, streak: 0.35, macro: 0.3 }), tile: 2.6, container: true };
        return mats[name];
      }
      const def = (MATERIALS[name] || MATERIALS[{ ground: 'asphalt', cwall: 'wall', cwall_low: 'concrete', bldg: 'wall', beige: 'concrete', iron: 'roof', shutter: 'metal' }[name]] || MATERIALS.concrete)();
      const { tile, crate, container, ...params } = def;
      mats[name] = { mat: new THREE.MeshStandardMaterial(params), tile: tile || 1, crate, container };
    }
    return mats[name];
  };

  // Blender 로 만든 건물이 있으면 그 자리 상자는 그리지 않는다
  const baked = bakedBuildings(map);
  group.add(baked.group);

  const PROP = { m_crate: 'crate', m_barrier: 'barrier', m_barrel: 'barrel' };
  for (const b of map.boxes) {
    if (baked.covered.has(b)) continue;
    const w = b.max[0] - b.min[0];
    const h = b.max[1] - b.min[1];
    const d = b.max[2] - b.min[2];
    if (b.mat === 'prop') continue; // 실사 소품 자리 (AlleyDecor 가 그림)
    if (PROP[b.mat]) {
      const g = ASSETS.gltf[PROP[b.mat]];
      if (g) { group.add(placeProp(g, b, w, h, d)); continue; }
    }
    const m = getMat(PROP[b.mat] ? (b.mat === 'm_crate' ? 'crate' : 'cwall_low') : b.mat);
    let tile = m.tile;
    if (m.crate) tile = Math.max(0.6, Math.min(w, h, d));
    const mesh = new THREE.Mesh(boxGeometry(w, h, d, tile), m.mat);
    mesh.position.set((b.min[0] + b.max[0]) / 2, (b.min[1] + b.max[1]) / 2, (b.min[2] + b.max[2]) / 2);
    mesh.castShadow = b.mat !== 'floor' && b.mat !== 'asphalt';
    mesh.receiveShadow = true;
    group.add(mesh);
  }

  // 건물 상자: 창문·윗층·난간 (그림 전용)
  const blocks = map.boxes.filter((b) => b.mat === 'bldg' && !baked.covered.has(b));
  if (blocks.length) group.add(decorateBlocks(blocks));
  group.add(mapDecor(map));

  for (const l of map.labels || []) {
    const tex = textTexture(l.text, { color: l.color || 'rgba(255,255,255,0.85)' });
    const hgt = l.size ?? 1.4;
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(hgt * tex.userData.aspect, hgt),
      new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }),
    );
    mesh.rotation.order = 'YXZ';
    mesh.rotation.x = -Math.PI / 2;
    mesh.rotation.y = l.yaw ?? 0;
    mesh.position.set(l.x, 0.01, l.z);
    group.add(mesh);
  }

  if (map.id === 'range') {
    const lineMat = new THREE.MeshBasicMaterial({ color: '#e0a43a', polygonOffset: true, polygonOffsetFactor: -2 });
    for (const z of [7, -3, -18]) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(24, 0.08), lineMat);
      m.rotation.x = -Math.PI / 2;
      m.position.set(0, 0.01, z + 0.6);
      group.add(m);
    }
  } else {
    // 바닥 차선 표시
    const lineMat = new THREE.MeshBasicMaterial({ color: '#d9b23c', transparent: true, opacity: 0.7, polygonOffset: true, polygonOffsetFactor: -2 });
    for (const z of [-15.5, 15.5]) {
      for (let x = -30; x <= 30; x += 4) {
        const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 0.15), lineMat);
        m.rotation.x = -Math.PI / 2;
        m.position.set(x, 0.012, z);
        group.add(m);
      }
    }
  }

  for (const sp of map.sprays || []) {
    const tex = sprayTexture(sp.text, sp.color);
    const hgt = sp.size ?? 1.5;
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(hgt * 2, hgt),
      new THREE.MeshStandardMaterial({ map: tex, transparent: true, depthWrite: false, roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -2 }),
    );
    mesh.position.set(sp.x, sp.y, sp.z);
    mesh.rotation.y = sp.yaw;
    group.add(mesh);
  }

  // 움직이지 않는 맵 메시를 재질별로 합쳐 드로우 콜을 줄인다
  mergeStatic(group);
  scene.add(group);
  return group;
}
