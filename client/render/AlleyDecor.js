// 골목 디테일: Poly Haven 'Hidden Alley' (CC0) 실사 모델을 맵 벽면·건물·골목에 붙인다.
//  - 롤러 셔터 문·창 : 담장·건물 1층 (벽 속으로 15cm 묻어서 튀어나오지 않게)
//  - 비상 계단·배수관·실외기 : 담장 너머 골목 건물 정면 (담장보다 높은 곳)
//  - 덮개 씌운 차·분전함 : 맵 안 소품. 충돌 상자는 shared/maps (mat 'prop') 에 같은 크기로 있다
// 모델이 없으면 아무것도 하지 않는다 (절차적 맵 그대로).
import * as THREE from 'three';
import { ASSETS } from './assets.js';

/** gltf 안의 한 부품(이름) 또는 전체를 복제하고, 원점을 '뒷면 아래 가운데'로 맞춘 그룹 */
const PIECE_CACHE = new Map();
/** flip: 원본 앞면이 -z 인 모델(롤러 셔터)은 뒤집어서 앞면을 +z 로 */
function piece(key, nodeName = null, flip = false) {
  const g = ASSETS.gltf[key];
  if (!g) return null;
  const ck = `${key}:${nodeName}:${flip}`;
  if (!PIECE_CACHE.has(ck)) {
    let src;
    if (nodeName) {
      const n = g.scene.getObjectByName(nodeName);
      if (!n) return null;
      src = n.clone(true);
      src.position.set(0, 0, 0);
    } else src = g.scene.clone(true);
    if (flip) { const f = new THREE.Group(); src.rotation.y += Math.PI; f.add(src); src = f; }
    const bb = new THREE.Box3().setFromObject(src);
    const c = bb.getCenter(new THREE.Vector3());
    src.position.sub(new THREE.Vector3(c.x, bb.min.y, bb.min.z));
    const wrap = new THREE.Group();
    wrap.add(src);
    wrap.traverse((o) => {
      if (!o.isMesh) return;
      o.castShadow = true; o.receiveShadow = true;
      // 환경맵이 하늘뿐이라 금속이 하늘색으로 번쩍인다 → 금속성·반사를 줄여 녹슨 철 느낌으로
      for (const m of [].concat(o.material)) {
        if (m.userData.tamed) continue;
        m.userData.tamed = true;
        m.metalness = Math.min(m.metalness, 0.55);
        m.envMapIntensity = 0.45;
        if (/rollershutter/.test(m.name)) m.color.multiplyScalar(0.72); // 햇빛 아래 하얗게 뜨지 않게
      }
    });
    wrap.userData.size = bb.getSize(new THREE.Vector3());
    PIECE_CACHE.set(ck, wrap);
  }
  return PIECE_CACHE.get(ck).clone(true);
}

/**
 * 벽에 붙이기: (x,y,z) = 벽면 위 한 점, n = 벽면이 바라보는 방향(바깥, 맵 쪽). 모델의 앞(+z)이 n 을 향한다.
 * sink: 벽 속으로 묻는 깊이(m)
 */
function onWall(group, obj, x, y, z, nx, nz, sink = 0) {
  if (!obj) return;
  obj.rotation.y = Math.atan2(nx, nz);
  obj.position.set(x - nx * sink, y, z - nz * sink);
  group.add(obj);
}

/** 원점 대칭 짝까지 두 개 (맵이 (x,z) → (-x,-z) 대칭) */
function sym(group, make, x, y, z, nx, nz, sink) {
  onWall(group, make(), x, y, z, nx, nz, sink);
  onWall(group, make(), -x, y, -z, -nx, -nz, sink);
}

const door = (graffiti) => piece('shutterDoor', graffiti ? 'rollershutter_door_graffiti' : 'rollershutter_door', true);
const shutter = (graffiti) => piece('shutterWin', graffiti ? 'rollershutter_window_01_graffiti' : 'rollershutter_window_01', true);

/** 웨어하우스 맵 안쪽: 담장·건물 1층 셔터, 차·분전함 */
function warehouseDecor(group) {
  // 북쪽 담장 안쪽 면 z=30 (맵 쪽 = -z). 남쪽은 대칭으로 자동
  const N = (x, make, y = 0) => sym(group, make, x, y, 30, 0, -1, 0.15);
  N(-35.5, () => door(false));
  N(-21.5, () => shutter(true), 0.9);
  N(-13.2, () => door(true));
  N(6.5, () => shutter(false), 0.9);
  N(12.5, () => door(false));
  N(19.5, () => shutter(true), 0.9);
  N(34.3, () => door(true));
  // 서쪽 담장 안쪽 면 x=-38 (맵 쪽 = +x). 동쪽은 대칭
  const W = (z, make, y = 0) => sym(group, make, -38, y, z, 1, 0, 0.15);
  W(-21, () => shutter(false), 0.9);
  W(-14, () => door(false));
  W(21, () => door(true));
  W(26.5, () => shutter(true), 0.9);
  // 맵 안 건물 1층
  sym(group, () => shutter(false), -25, 0, 10, 0, -1, 0.15);   // 창고 블록 남쪽 면
  sym(group, () => shutter(true), -25, 0, 12.4, 0, 1, 0.15);   // 북쪽 면
  sym(group, () => door(false), -3, 0, 10, 0, -1, 0.15);
  sym(group, () => door(true), -3, 0, 12.4, 0, 1, 0.15);
  sym(group, () => shutter(false), 12, 0, 18.8, 0, -1, 0.15);
  sym(group, () => door(false), -32.3, 0, 15, 1, 0, 0.15);
  // 소품 (충돌 상자는 shared/maps/warehouse.js 의 'prop')
  const car = () => piece('car');
  sym(group, car, -34.2, 0, -24.19, 0, 1, 0);                   // 뒷면이 z=-24.19 → 길이 4.38 이 z 로
  const ub = () => piece('ubox');
  sym(group, ub, -16.5, 0, 30, 0, -1, 0);
  sym(group, ub, -38, 0, -17.5, 1, 0, 0);
  sym(group, ub, -11.2, 0, 2, -1, 0, 0);                       // 컨테이너 서쪽 면
}

/** 담장 너머 골목 건물 정면: 비상 계단, 배수관, 실외기 */
export function alleyFrontDecor(fronts, wallH) {
  const group = new THREE.Group();
  if (!ASSETS.gltf.fireEscape && !ASSETS.gltf.aircon) return group;
  const place = (obj, f, x, y, z) => {
    if (!obj) return;
    obj.position.set(x, y, z);
    obj.applyMatrix4(f.m);
    group.add(obj);
  };
  fronts.forEach((f, i) => {
    // 실외기
    for (const e of f.extras) {
      if (e.kind !== 'aircon') continue;
      place(piece('aircon', e.rusted ? 'exterior_aircon_unit_rusted' : 'exterior_aircon_unit'), f, e.x, e.y, 0.02);
    }
    // 비상 계단: 4층 이상, 넓은 건물 셋 중 하나
    if (f.h > 12 && f.w > 9 && i % 3 === 0) {
      const fe = piece('fireEscape');
      place(fe, f, -f.w * 0.12, wallH + 0.4, 0.0);
    }
    // 배수관: 건물 오른쪽 모서리, 담장 위부터 옥상까지
    if (i % 2 === 0) {
      const sec = piece('gutter', 'modular_metal_gutter_section');
      if (sec) {
        sec.scale.y = Math.max(1, f.h - wallH);
        place(sec, f, f.w / 2 - 0.3, wallH, 0.02);
        place(piece('gutter', 'modular_metal_gutter_funnel'), f, f.w / 2 - 0.3, f.h - 0.4, 0.0);
      }
    }
  });
  return group;
}

/** 맵 전용 장식 (맵 id 별) */
export function mapDecor(map) {
  const group = new THREE.Group();
  if (map.id === 'warehouse' && ASSETS.gltf.shutterDoor) warehouseDecor(group);
  return group;
}
