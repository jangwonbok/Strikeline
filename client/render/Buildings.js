// 맵 담장 바로 바깥에 붙은 3~4층 낡은 콘크리트 건물 (시안의 "건물 사이 골목" 느낌).
// 층마다 창문(어두운 구멍 + 창턱 + 인방), 층 띠, 옥상 난간, 판자로 막은 창, 실외기, 부서진 윗부분.
// 충돌과 무관한 배경이며, 재질별로 메시를 합쳐 드로우 콜을 줄인다.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { ASSETS } from './assets.js';
import { weather } from './weathering.js';

/** 실제 크기(m)에 맞춘 UV 의 상자. (x,y,z)는 상자 아래면 가운데 */
function box(w, h, d, x, y, z, tile = 3) {
  const g = new THREE.BoxGeometry(w, h, d);
  const uv = g.attributes.uv;
  const dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f++) {
    for (let v = 0; v < 4; v++) {
      const i = f * 4 + v;
      uv.setXY(i, (uv.getX(i) * dims[f][0] + x * 0.37) / tile, (uv.getY(i) * dims[f][1] + y * 0.5) / tile);
    }
  }
  g.translate(x, y + h / 2, z);
  return g;
}

const MAT_CACHE = {};
function materials() {
  if (MAT_CACHE.wall) return MAT_CACHE;
  const tex = ASSETS.tex;
  const pbr = (name, color, o = {}) => {
    const t = tex[name];
    const m = t?.map
      ? new THREE.MeshStandardMaterial({ map: t.map, normalMap: t.normalMap, roughnessMap: t.roughnessMap, color, roughness: 1 })
      : new THREE.MeshStandardMaterial({ color, roughness: 0.95 });
    m.userData.keep = true;
    return weather(m, o);
  };
  MAT_CACHE.wall = [
    pbr('concrete_wall_008', '#ead9bb', { grime: 0.5, grimeH: 2.5, streak: 0.42, macro: 0.4 }),
    pbr('concrete_wall_008', '#d9cdb8', { grime: 0.5, grimeH: 2.5, streak: 0.42, macro: 0.4 }),
    pbr('beige_wall_001', '#e6d3b0', { grime: 0.5, grimeH: 2.5, streak: 0.45, macro: 0.4 }),
  ];
  MAT_CACHE.trim = pbr('concrete_wall_008', '#c9bda6', { grime: 0.1, streak: 0.5, macro: 0.3 });
  MAT_CACHE.hole = new THREE.MeshStandardMaterial({ color: '#141312', roughness: 1 });
  MAT_CACHE.hole.userData.keep = true;
  MAT_CACHE.board = new THREE.MeshStandardMaterial({ color: '#6e5638', roughness: 0.9 });
  MAT_CACHE.board.userData.keep = true;
  const sh = tex.rusty_metal_shutter;
  MAT_CACHE.metal = sh?.map
    ? new THREE.MeshStandardMaterial({ map: sh.map, normalMap: sh.normalMap, roughnessMap: sh.roughnessMap, color: '#b9b3aa', metalness: 0.4 })
    : new THREE.MeshStandardMaterial({ color: '#7d7a74', roughness: 0.6, metalness: 0.4 });
  MAT_CACHE.metal.userData.keep = true;
  return MAT_CACHE;
}

/**
 * 건물 하나를 로컬 좌표로 만든다. 앞면은 z=0 에서 +z 를 본다. 몸체는 z -d ~ 0.
 * @param {(k:string, g:THREE.BufferGeometry)=>void} put
 */
function building(put, rng, w, floors, d, wallKey, hiddenBelow, extras = null) {
  const FH = 3.3;
  const h = floors * FH + 0.6;
  put(wallKey, box(w, h, d, 0, 0, -d / 2));
  // 옥상 난간 + 층 띠
  put('trim', box(w + 0.3, 0.35, 0.3, 0, h - 0.05, 0.0));
  for (let f = 1; f < floors; f++) put('trim', box(w + 0.1, 0.22, 0.18, 0, f * FH - 0.1, 0.05));
  // 창문 줄
  const cols = Math.max(1, Math.floor((w - 1.6) / 2.6));
  const span = (cols - 1) * 2.6;
  for (let f = 0; f < floors; f++) {
    const y0 = f * FH + 0.95;
    if (y0 + 1.6 < hiddenBelow) continue; // 담장에 가려지는 층은 생략
    for (let c = 0; c < cols; c++) {
      const x = -span / 2 + c * 2.6;
      const r = rng();
      if (r < 0.08) continue; // 벽만 있는 칸
      put('hole', box(1.25, 1.55, 0.06, x, y0, 0.0));
      put('trim', box(1.55, 0.13, 0.28, x, y0 - 0.13, 0.08)); // 창턱
      put('trim', box(1.45, 0.16, 0.12, x, y0 + 1.55, 0.03)); // 인방
      if (r > 0.82) {
        // 판자로 막은 창
        for (let k = 0; k < 3; k++) {
          const g = box(1.35, 0.2, 0.04, 0, 0, 0);
          g.rotateZ((rng() - 0.5) * 0.35);
          g.translate(x, y0 + 0.3 + k * 0.45, 0.07);
          put('board', g);
        }
      } else if (r > 0.7) {
        // 실외기: 실제 3D 모델이 있으면 자리만 알려 주고(AlleyDecor), 없으면 상자
        if (extras) extras.push({ kind: 'aircon', x: x + 0.15, y: y0 - 0.95, rusted: r > 0.76 });
        else put('metal', box(0.85, 0.6, 0.45, x + 0.15, y0 - 0.75, 0.2));
      } else if (r > 0.6) {
        for (let k = 0; k < 4; k++) put('metal', box(0.05, 1.5, 0.05, x - 0.45 + k * 0.3, y0, 0.06)); // 방범창
      }
    }
  }
  // 부서진 윗부분
  if (rng() < 0.35) {
    const bw = w * (0.3 + rng() * 0.3);
    put(wallKey, box(bw, 1.2 + rng() * 2.4, d * 0.85, (rng() < 0.5 ? -1 : 1) * (w - bw) / 2, h, -d * 0.5));
  }
  // 옥상 물탱크·기계실
  if (rng() < 0.5) put('metal', box(1.6, 1.4, 1.6, (rng() - 0.5) * w * 0.5, h + 0.3, -d * 0.5));
  return h;
}

/**
 * 맵 네 변의 담장 바로 뒤에 건물 줄을 세운다.
 * @param {object} map  bounds 가 있는 맵
 * @param {number} wallH 담장 높이 (그 아래 창문은 만들지 않음)
 * @returns {{group: THREE.Group, fronts: {side:number, x0:number, x1:number, h:number}[]}}
 */
export function alleyBuildings(map, wallH = 6, seed = 11, withExtras = false) {
  let s = seed;
  const rng = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const M = materials();
  const geos = {};
  const fronts = [];
  const b = map.bounds;
  const sides = [
    { len: b.maxX - b.minX, place: (c) => [c, b.minZ - 0.25, 0] },
    { len: b.maxX - b.minX, place: (c) => [-c, b.maxZ + 0.25, Math.PI] },
    { len: b.maxZ - b.minZ, place: (c) => [b.minX - 0.25, -c, Math.PI / 2] },
    { len: b.maxZ - b.minZ, place: (c) => [b.maxX + 0.25, c, -Math.PI / 2] },
  ];
  const cx = (b.minX + b.maxX) / 2, cz = (b.minZ + b.maxZ) / 2;
  sides.forEach((side, si) => {
    let p = -side.len / 2 - 10;
    while (p < side.len / 2 + 10) {
      const w = 7 + rng() * 8;
      const floors = 3 + (rng() < 0.45 ? 1 : 0) + (rng() < 0.15 ? 1 : 0);
      const d = 8 + rng() * 5;
      const c = p + w / 2;
      const [lx, lz, rot] = side.place(c);
      const wx = si < 2 ? cx + lx : lx;
      const wz = si < 2 ? lz : cz + lz;
      const m = new THREE.Matrix4().makeRotationY(rot).setPosition(wx, 0, wz);
      const wallKey = `wall${(rng() * 3) | 0}`;
      const put = (k, g) => { g.applyMatrix4(m); (geos[k] ||= []).push(g); };
      const extras = withExtras ? [] : null;
      const h = building(put, rng, w, floors, d, wallKey, wallH, extras);
      fronts.push({ side: si, c, w, h, m, extras: extras || [] });
      p += w + (rng() < 0.3 ? 1.2 + rng() * 2 : 0.05);
    }
  });
  const group = new THREE.Group();
  const matOf = (k) => (k.startsWith('wall') ? M.wall[Number(k.slice(4))] : M[k]);
  for (const [k, list] of Object.entries(geos)) {
    const mesh = new THREE.Mesh(mergeGeometries(list), matOf(k));
    list.forEach((g) => g.dispose());
    mesh.castShadow = k.startsWith('wall');
    mesh.receiveShadow = true;
    group.add(mesh);
  }
  return { group, fronts };
}

/**
 * 맵 안의 '건물' 충돌 상자(bldg)를 진짜 건물처럼: 면마다 창문·창턱, 위로 한 층 더(그림 전용), 옥상 난간.
 * 늘린 윗층은 5m 이상 높이라 사람이 닿거나 시야를 가리는 일이 없다.
 * @param {{min:number[], max:number[]}[]} boxes  mat === 'bldg' 인 상자들
 */
export function decorateBlocks(boxes, seed = 5) {
  let s = seed;
  const rng = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const M = materials();
  const geos = {};
  const put = (k, g) => (geos[k] ||= []).push(g);
  const tops = boxes.filter((b) => b.max[1] >= 5);
  for (const b of boxes) {
    const w = b.max[0] - b.min[0], d = b.max[2] - b.min[2];
    const cx = (b.min[0] + b.max[0]) / 2, cz = (b.min[2] + b.max[2]) / 2;
    const isTop = tops.includes(b);
    const y1 = isTop ? b.max[1] + 3.2 : b.max[1];
    if (isTop) {
      put('wall1', box(w, 3.2, d, cx, b.max[1], cz));
      put('trim', box(w + 0.25, 0.3, d + 0.25, cx, y1, cz));
      put('trim', box(w + 0.12, 0.2, d + 0.12, cx, b.max[1] - 0.1, cz));
    }
    // 네 면: [법선 x, 법선 z, 면 길이]
    for (const [nx, nz, len] of [[1, 0, d], [-1, 0, d], [0, 1, w], [0, -1, w]]) {
      if (len < 2.6) continue;
      const cols = Math.max(1, Math.floor((len - 1.2) / 2.4));
      const span = (cols - 1) * 2.4;
      const fx = cx + nx * (w / 2), fz = cz + nz * (d / 2);
      for (let y0 = b.min[1] + (b.min[1] < 0.5 ? 2.6 : 0); y0 + 2 < y1; y0 += 2.9) {
        for (let c = 0; c < cols; c++) {
          if (rng() < 0.15) continue;
          const t = -span / 2 + c * 2.4;
          const x = fx + (nz !== 0 ? t : 0), z = fz + (nx !== 0 ? t : 0);
          const wy = y0 + 0.9;
          const along = (ww, hh, dd, oy, out) => (nx !== 0
            ? box(dd, hh, ww, x + nx * out, wy + oy, z)
            : box(ww, hh, dd, x, wy + oy, z + nz * out));
          put('hole', along(1.1, 1.35, 0.06, 0, 0.0));
          put('trim', along(1.4, 0.12, 0.26, -0.12, 0.08));
          put('trim', along(1.3, 0.14, 0.1, 1.35, 0.03));
          if (rng() < 0.2) for (let k = 0; k < 3; k++) put('board', along(1.25, 0.18, 0.04, 0.25 + k * 0.42, 0.06));
        }
      }
    }
  }
  const group = new THREE.Group();
  const matOf = (k) => (k.startsWith('wall') ? M.wall[Number(k.slice(4))] : M[k]);
  for (const [k, list] of Object.entries(geos)) {
    const mesh = new THREE.Mesh(mergeGeometries(list), matOf(k));
    list.forEach((g) => g.dispose());
    mesh.castShadow = k.startsWith('wall');
    mesh.receiveShadow = true;
    group.add(mesh);
  }
  return group;
}
