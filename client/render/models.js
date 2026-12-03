// 독자 디자인 모델: 총기(옆모습 실루엣을 돌출해 만든 사실형), 병사(팀 색 + 캐릭터 4종)
// 총: 손잡이 위쪽이 원점, 총구는 -Z. sightY = 조준선 높이, foreZ = 왼손(덮개) 위치 — 뷰모델·3인칭 팔 배치에 사용
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { WEAPONS } from '../../shared/weapons.js';
import { camoTexture } from './textures.js';
import { ASSETS } from './assets.js';
import { WEAPON_MODELS } from './weaponModels.js';
import { hasSoldierModel, buildSoldierGLB } from './soldierModel.js';

const matCache = new Map();
export function mat(color, opts = {}) {
  const key = color + JSON.stringify(opts, (k, v) => (v && v.isTexture ? v.uuid : v));
  if (!matCache.has(key)) matCache.set(key, new THREE.MeshStandardMaterial({ color, roughness: 0.6, metalness: 0.15, ...opts }));
  return matCache.get(key);
}
const glow = (color, k = 0.8) => mat(color, { emissive: color, emissiveIntensity: k, roughness: 0.4 });

const geoCache = new Map();
const cached = (k, make) => { if (!geoCache.has(k)) geoCache.set(k, make()); return geoCache.get(k); };

function add(parent, geo, material, x, y, z, rx = 0, ry = 0, rz = 0) {
  const m = new THREE.Mesh(geo, material);
  m.position.set(x, y, z);
  m.rotation.set(rx, ry, rz);
  m.castShadow = true;
  parent.add(m);
  return m;
}

export function box(parent, w, h, d, x, y, z, material, rx = 0, ry = 0, rz = 0) {
  return add(parent, cached(`b${w},${h},${d}`, () => new THREE.BoxGeometry(w, h, d)), material, x, y, z, rx, ry, rz);
}
function rbox(parent, w, h, d, x, y, z, material, r = 0.015, rx = 0, ry = 0, rz = 0) {
  const rr = Math.min(r, w / 2 - 1e-4, h / 2 - 1e-4, d / 2 - 1e-4);
  return add(parent, cached(`r${w},${h},${d},${rr}`, () => new RoundedBoxGeometry(w, h, d, 2, rr)), material, x, y, z, rx, ry, rz);
}
function cyl(parent, r, len, x, y, z, material, axis = 'z', r2 = r, seg = 14) {
  const m = add(parent, cached(`c${r},${r2},${len},${seg}`, () => new THREE.CylinderGeometry(r2, r, len, seg)), material, x, y, z);
  if (axis === 'z') m.rotation.x = Math.PI / 2;
  if (axis === 'x') m.rotation.z = Math.PI / 2;
  return m;
}
function sphere(parent, r, x, y, z, material, sx = 1, sy = 1, sz = 1) {
  const m = add(parent, cached(`s${r}`, () => new THREE.SphereGeometry(r, 18, 14)), material, x, y, z);
  m.scale.set(sx, sy, sz);
  return m;
}
/** a → b 를 잇는 캡슐 (팔·다리) */
export function capsule(parent, a, b, r, material) {
  const A = new THREE.Vector3(...a), Bv = new THREE.Vector3(...b);
  const len = Math.max(0.001, A.distanceTo(Bv));
  const m = new THREE.Mesh(cached(`k${r},${len.toFixed(3)}`, () => new THREE.CapsuleGeometry(r, len, 4, 12)), material);
  m.position.copy(A).add(Bv).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), Bv.clone().sub(A).normalize());
  m.castShadow = true;
  parent.add(m);
  return m;
}

/**
 * 옆모습 다각형을 두께만큼 돌출. pts 는 [앞쪽 거리(+ = 총구 방향), 높이] (m).
 * 결과 메시는 총구가 -Z 를 향하고, 폭은 X 축 가운데 정렬.
 */
function profile(parent, pts, depth, material, bevel = 0.003) {
  const shape = new THREE.Shape(pts.map(([a, b]) => new THREE.Vector2(a, b)));
  const core = Math.max(0.002, depth - bevel * 2);
  const geo = new THREE.ExtrudeGeometry(shape, { depth: core, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2, curveSegments: 6 });
  geo.translate(0, 0, -core / 2);
  geo.rotateY(Math.PI / 2);
  geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, material);
  m.castShadow = true;
  parent.add(m);
  return m;
}
/** f(앞쪽 거리) → z */
const Z = (f) => -f;

// ─────────────────────────── 총기 ───────────────────────────
const GUNMETAL = () => mat('#26282b', { roughness: 0.42, metalness: 0.75 });
const BLACK_POLY = () => mat('#1d1f21', { roughness: 0.7, metalness: 0.05 });
const STEEL = () => mat('#55595e', { roughness: 0.3, metalness: 0.9 });

function rifle(g, d, L) {
  const s = L.length || 1;
  const body = mat(L.body, { roughness: 0.45, metalness: 0.6 });
  const furn = mat(L.furniture, { roughness: L.wood ? 0.55 : 0.75, metalness: 0.05 });
  const dark = GUNMETAL();
  const poly = BLACK_POLY();
  const hgEnd = 0.2 + 0.25 * s;
  const ak = L.style === 'ak';
  // 몸통
  profile(g, [[-0.1, 0.03], [0.17, 0.03], [0.2, 0.022], [0.2, -0.032], [0.06, -0.04], [-0.1, -0.038]], 0.05, body);
  if (ak) profile(g, [[-0.09, 0.03], [0.15, 0.03], [0.15, 0.042], [0.0, 0.048], [-0.09, 0.04]], 0.044, body, 0.004); // 덮개
  else {
    box(g, 0.026, 0.012, 0.3, 0, 0.037, Z(0.05), dark);                                     // 상부 레일
    for (let i = 0; i < 10; i++) box(g, 0.03, 0.006, 0.012, 0, 0.045, Z(-0.08 + i * 0.03), dark);
    box(g, 0.012, 0.03, 0.05, 0.03, 0.005, Z(0.07), dark);                                  // 장전 손잡이
  }
  // 개머리판
  if (ak) profile(g, [[-0.1, 0.028], [-0.4, 0.004], [-0.415, -0.012], [-0.415, -0.1], [-0.38, -0.104], [-0.17, -0.052], [-0.1, -0.038]], 0.042, furn, 0.005);
  else if (L.style === 'scar') {
    // SCAR: 몸통과 같은 색의 두툼한 접이식 개머리
    profile(g, [[-0.1, 0.034], [-0.38, 0.03], [-0.395, 0.01], [-0.395, -0.09], [-0.36, -0.095], [-0.3, -0.05], [-0.2, -0.05], [-0.14, -0.03], [-0.1, -0.03]], 0.05, body, 0.008);
    profile(g, [[-0.08, 0.034], [0.2, 0.034], [0.2, 0.05], [-0.08, 0.05]], 0.05, body, 0.006);  // 높은 상부 몸통
  } else if (L.style === 'k2') {
    // K2: 접이식 골격 개머리
    box(g, 0.014, 0.014, 0.28, 0.0, 0.01, Z(-0.24), dark);
    box(g, 0.014, 0.014, 0.26, 0.0, -0.07, Z(-0.24), dark, -0.25);
    rbox(g, 0.04, 0.11, 0.02, 0, -0.03, Z(-0.38), poly, 0.008);
  } else {
    cyl(g, 0.016, 0.16, 0, 0.004, Z(-0.17), dark);
    profile(g, [[-0.2, 0.034], [-0.37, 0.034], [-0.385, 0.02], [-0.385, -0.085], [-0.35, -0.09], [-0.26, -0.03], [-0.2, -0.018]], 0.046, poly, 0.006);
  }
  // 손잡이 + 방아쇠울
  profile(g, [[-0.012, -0.034], [0.03, -0.034], [0.012, -0.145], [-0.04, -0.14]], 0.034, ak ? furn : poly, 0.005);
  profile(g, [[0.03, -0.034], [0.085, -0.034], [0.085, -0.04], [0.04, -0.07], [0.028, -0.07], [0.028, -0.064], [0.04, -0.064], [0.075, -0.04]], 0.008, dark, 0.001);
  // 탄창
  const magPts = ak
    ? [[0.07, -0.034], [0.128, -0.034], [0.15, -0.1], [0.19, -0.18], [0.14, -0.205], [0.1, -0.13]]
    : [[0.075, -0.034], [0.128, -0.034], [0.138, -0.17], [0.083, -0.176]];
  const mag = profile(g, magPts, 0.03, dark, 0.004);
  // 덮개 (핸드가드)
  if (ak) {
    profile(g, [[0.2, 0.02], [hgEnd, 0.016], [hgEnd, -0.026], [0.2, -0.034]], 0.054, furn, 0.008);
    profile(g, [[0.2, 0.04], [hgEnd - 0.04, 0.036], [hgEnd - 0.04, 0.022], [0.2, 0.022]], 0.04, furn, 0.006); // 상부 덮개
  } else {
    profile(g, [[0.2, 0.034], [hgEnd, 0.034], [hgEnd, -0.03], [0.2, -0.03]], 0.058, poly, 0.01);
    for (let i = 0; i < 4; i++) box(g, 0.062, 0.012, 0.03, 0, -0.005, Z(0.24 + i * 0.05 * s), dark); // 구멍 무늬
    box(g, 0.026, 0.012, (hgEnd - 0.2), 0, 0.04, Z((0.2 + hgEnd) / 2), dark);
  }
  // 총열 · 소염기 · 가늠쇠
  const bEnd = hgEnd + 0.13 * s;
  cyl(g, 0.0105, bEnd - hgEnd + 0.02, 0, 0.002, Z((hgEnd + bEnd) / 2), STEEL());
  if (ak) cyl(g, 0.008, 0.18 * s, 0, 0.028, Z(hgEnd - 0.02), dark);
  cyl(g, 0.016, 0.06, 0, 0.002, Z(bEnd + 0.02), dark);
  for (let i = 0; i < 3; i++) box(g, 0.034, 0.006, 0.008, 0, 0.002, Z(bEnd + 0.004 + i * 0.016), dark);
  const fs = ak ? hgEnd + 0.08 * s : hgEnd - 0.01;
  profile(g, [[fs - 0.02, ak ? 0.012 : 0.04], [fs + 0.02, ak ? 0.012 : 0.04], [fs + 0.01, 0.07], [fs - 0.01, 0.07]], 0.012, dark, 0.001);
  box(g, 0.004, 0.012, 0.004, 0, 0.074, Z(fs), dark);
  // 가늠자
  profile(g, [[-0.03, ak ? 0.04 : 0.043], [0.03, ak ? 0.04 : 0.043], [0.02, 0.062], [-0.02, 0.062]], 0.03, dark, 0.002);
  box(g, 0.008, 0.016, 0.01, -0.009, 0.07, Z(0), dark);
  box(g, 0.008, 0.016, 0.01, 0.009, 0.07, Z(0), dark);
  // 포인트 색 (작게)
  box(g, 0.052, 0.004, 0.05, 0, 0.032, Z(0.12), mat(L.accent, { roughness: 0.5 }));
  return { mag, sightY: 0.072, muzzleF: bEnd + 0.05, foreF: (0.2 + hgEnd) / 2 };
}

function smg(g, d, L) {
  const body = mat(L.body, { roughness: 0.45, metalness: 0.55 });
  const poly = BLACK_POLY();
  const dark = GUNMETAL();
  profile(g, [[-0.08, 0.034], [0.2, 0.034], [0.2, -0.03], [0.0, -0.036], [-0.08, -0.036]], 0.048, body, 0.006);
  box(g, 0.024, 0.01, 0.24, 0, 0.04, Z(0.06), dark);
  // 접이식 개머리 (철사형)
  box(g, 0.008, 0.008, 0.22, 0.02, 0.018, Z(-0.19), dark);
  box(g, 0.008, 0.008, 0.22, -0.02, 0.018, Z(-0.19), dark);
  rbox(g, 0.05, 0.08, 0.016, 0, -0.012, Z(-0.3), poly, 0.006);
  profile(g, [[-0.01, -0.034], [0.03, -0.034], [0.012, -0.14], [-0.036, -0.135]], 0.034, poly, 0.005);
  profile(g, [[0.03, -0.034], [0.08, -0.034], [0.078, -0.06], [0.03, -0.065]], 0.008, dark, 0.001);
  const mag = profile(g, [[0.085, -0.034], [0.125, -0.034], [0.128, -0.22], [0.09, -0.222]], 0.028, dark, 0.004);
  // 소음기 + 앞손잡이
  cyl(g, 0.022, 0.16, 0, 0.004, Z(0.29), dark);
  cyl(g, 0.012, 0.04, 0, 0.004, Z(0.2), STEEL());
  rbox(g, 0.03, 0.08, 0.034, 0, -0.07, Z(0.16), poly, 0.01);
  profile(g, [[0.15, 0.04], [0.18, 0.04], [0.175, 0.062], [0.155, 0.062]], 0.012, dark, 0.001);
  profile(g, [[-0.04, 0.04], [0.0, 0.04], [-0.005, 0.062], [-0.035, 0.062]], 0.026, dark, 0.002);
  box(g, 0.05, 0.004, 0.04, 0, 0.035, Z(0.1), mat(L.accent, { roughness: 0.5 }));
  return { mag, sightY: 0.066, muzzleF: 0.38, foreF: 0.16 };
}

function sniper(g, d, L) {
  const s = L.length || 1.25;
  const body = mat(L.body, { roughness: 0.55, metalness: 0.2 });
  const dark = GUNMETAL();
  const poly = BLACK_POLY();
  // 몸통 + 일체형 개머리 (엄지구멍형)
  profile(g, [[-0.1, 0.03], [0.32, 0.03], [0.34, 0.012], [0.34, -0.03], [0.1, -0.045], [0.02, -0.045], [-0.02, -0.15], [-0.07, -0.15], [-0.1, -0.05],
    [-0.42, -0.06], [-0.43, -0.12], [-0.46, -0.125], [-0.47, 0.03], [-0.44, 0.045], [-0.2, 0.03]], 0.05, body, 0.006);
  profile(g, [[-0.08, 0.028], [0.18, 0.028], [0.18, 0.044], [-0.08, 0.044]], 0.038, dark, 0.004);
  cyl(g, 0.008, 0.05, 0.035, 0.03, Z(-0.03), dark, 'x');                           // 노리쇠 손잡이
  sphere(g, 0.012, 0.062, 0.03, Z(-0.03), dark);
  const mag = profile(g, [[0.05, -0.04], [0.12, -0.04], [0.12, -0.09], [0.05, -0.09]], 0.034, dark, 0.004);
  profile(g, [[0.12, -0.034], [0.06, -0.034]].concat([[0.03, -0.07], [0.02, -0.07]]), 0.008, dark, 0.001);
  // 긴 총열 + 제퇴기
  const bEnd = 0.34 + 0.48 * s;
  cyl(g, 0.013, bEnd - 0.34, 0, 0.004, Z((0.34 + bEnd) / 2), STEEL(), 'z', 0.011);
  rbox(g, 0.04, 0.034, 0.08, 0, 0.004, Z(bEnd + 0.03), dark, 0.008);
  // 접힌 양각대
  box(g, 0.01, 0.01, 0.16, 0.014, -0.03, Z(0.42), dark);
  box(g, 0.01, 0.01, 0.16, -0.014, -0.03, Z(0.42), dark);
  // 조준경
  const sy = 0.094;
  cyl(g, 0.02, 0.26, 0, sy, Z(0.06), dark);
  cyl(g, 0.03, 0.07, 0, sy, Z(0.24), dark, 'z', 0.02);
  cyl(g, 0.026, 0.05, 0, sy, Z(-0.1), dark, 'z', 0.02);
  cyl(g, 0.013, 0.03, 0, sy + 0.025, Z(0.06), poly, 'y');
  cyl(g, 0.013, 0.03, 0.025, sy, Z(0.06), poly, 'x');
  add(g, cached('lens', () => new THREE.CircleGeometry(0.026, 20)), mat('#3a6fa0', { roughness: 0.05, metalness: 1, emissive: '#10283a' }), 0, sy, Z(0.276));
  for (const f of [-0.02, 0.14]) box(g, 0.02, 0.05, 0.02, 0, 0.055, Z(f), dark);
  box(g, 0.05, 0.004, 0.05, 0, 0.033, Z(0.25), mat(L.accent, { roughness: 0.5 }));
  return { mag, sightY: sy, muzzleF: bEnd + 0.08, foreF: 0.3 };
}

function shotgun(g, d, L) {
  const s = L.length || 0.95;
  const body = mat(L.body, { roughness: 0.45, metalness: 0.6 });
  const furn = mat(L.furniture, { roughness: 0.55 });
  const dark = GUNMETAL();
  profile(g, [[-0.1, 0.03], [0.2, 0.03], [0.2, -0.04], [-0.1, -0.04]], 0.052, body, 0.006);
  profile(g, [[-0.1, 0.028], [-0.42, 0.0], [-0.43, -0.11], [-0.39, -0.115], [-0.16, -0.06], [-0.1, -0.04]], 0.046, furn, 0.006);
  profile(g, [[-0.012, -0.036], [0.03, -0.036], [0.01, -0.14], [-0.04, -0.135]], 0.034, furn, 0.005);
  profile(g, [[0.03, -0.036], [0.085, -0.036], [0.08, -0.065], [0.03, -0.068]], 0.008, dark, 0.001);
  const bEnd = 0.2 + 0.52 * s;
  cyl(g, 0.016, bEnd - 0.2, 0, 0.012, Z((0.2 + bEnd) / 2), STEEL());
  cyl(g, 0.015, (bEnd - 0.24), 0, -0.024, Z((0.2 + bEnd - 0.04) / 2), dark);       // 탄창관
  // 펌프 (홈 무늬)
  const pump = new THREE.Group();
  g.add(pump);
  cyl(pump, 0.026, 0.17, 0, -0.022, Z(0.34), furn);
  for (let i = 0; i < 5; i++) cyl(pump, 0.0275, 0.008, 0, -0.022, Z(0.28 + i * 0.03), mat('#3a2a1e', { roughness: 0.7 }));
  sphere(g, 0.005, 0, 0.032, Z(bEnd - 0.01), mat('#d9d9d9', { metalness: 1, roughness: 0.2 }));
  box(g, 0.054, 0.004, 0.06, 0, 0.032, Z(0.08), mat(L.accent, { roughness: 0.5 }));
  return { mag: null, pump, sightY: 0.04, muzzleF: bEnd, foreF: 0.34 };
}

function pistol(g, d, L) {
  const slide = mat(L.body, { roughness: 0.4, metalness: 0.7 });
  const frame = BLACK_POLY();
  const dark = GUNMETAL();
  profile(g, [[-0.045, 0.032], [0.135, 0.032], [0.145, 0.022], [0.145, 0.0], [-0.045, 0.0]], 0.03, slide, 0.004);
  for (let i = 0; i < 5; i++) box(g, 0.032, 0.022, 0.003, 0, 0.016, Z(-0.035 + i * 0.008), dark);
  profile(g, [[-0.04, 0.002], [0.14, 0.002], [0.14, -0.018], [0.05, -0.022], [0.04, -0.03], [0.0, -0.03]], 0.028, frame, 0.003);
  const mag = profile(g, [[-0.028, -0.02], [0.022, -0.02], [-0.0, -0.13], [-0.055, -0.128]], 0.03, frame, 0.006);
  profile(g, [[0.0, -0.022], [0.05, -0.022], [0.05, -0.028], [0.012, -0.05], [0.0, -0.05], [0.0, -0.045], [0.008, -0.045], [0.04, -0.028]], 0.007, dark, 0.001);
  if (d.burst) {
    rbox(g, 0.026, 0.05, 0.024, 0, -0.045, Z(0.11), frame, 0.008);          // 앞 손잡이
    cyl(g, 0.012, 0.05, 0, 0.016, Z(0.17), dark);                            // 보정기
  }
  box(g, 0.006, 0.01, 0.006, -0.008, 0.038, Z(-0.035), dark);
  box(g, 0.006, 0.01, 0.006, 0.008, 0.038, Z(-0.035), dark);
  box(g, 0.004, 0.01, 0.006, 0, 0.038, Z(0.13), dark);
  box(g, 0.031, 0.003, 0.03, 0, 0.02, Z(0.09), mat(L.accent, { roughness: 0.5 }));
  return { mag, sightY: 0.04, muzzleF: d.burst ? 0.2 : 0.15, foreF: 0.02 };
}

/** 불펍 (FAMAS: 위쪽 운반 손잡이 / AUG: 광학 조준경) — 탄창이 손잡이 뒤에 있다 */
function bullpup(g, d, L) {
  const body = mat(L.body, { roughness: 0.6, metalness: 0.1 });
  const dark = GUNMETAL();
  const poly = BLACK_POLY();
  const aug = L.style === 'aug';
  // 몸통 + 개머리 일체형
  profile(g, [[-0.5, 0.03], [0.14, 0.03], [0.17, 0.0], [0.17, -0.04], [0.06, -0.05], [-0.1, -0.05], [-0.36, -0.06], [-0.48, -0.11], [-0.52, -0.1], [-0.52, 0.0]], 0.06, body, 0.01);
  // 손잡이 (앞쪽, 큰 방아쇠울)
  profile(g, [[-0.012, -0.045], [0.03, -0.045], [0.012, -0.15], [-0.04, -0.145]], 0.034, aug ? body : poly, 0.006);
  profile(g, [[0.03, -0.045], [0.11, -0.045], [0.1, -0.12], [0.03, -0.13], [0.03, -0.12], [0.09, -0.11], [0.098, -0.055], [0.03, -0.055]], 0.012, aug ? body : poly, 0.002);
  if (aug) rbox(g, 0.03, 0.09, 0.034, 0, -0.08, Z(0.2), body, 0.012, 0.25); // 앞 수직 손잡이
  // 탄창 (손잡이 뒤)
  const mag = profile(g, [[-0.2, -0.05], [-0.14, -0.05], [-0.13, -0.19], [-0.19, -0.195]], 0.03, aug ? mat('#c9c9c2', { roughness: 0.4, transparent: true, opacity: 0.85 }) : dark, 0.004);
  // 총열
  const bEnd = 0.42;
  cyl(g, 0.011, bEnd - 0.15, 0, 0.0, Z((0.15 + bEnd) / 2), STEEL());
  cyl(g, 0.015, 0.05, 0, 0.0, Z(bEnd + 0.01), dark);
  let sightY = 0.09;
  if (aug) {
    // 일체형 1.5배 조준경
    cyl(g, 0.022, 0.2, 0, 0.075, Z(-0.02), body);
    cyl(g, 0.026, 0.04, 0, 0.075, Z(0.1), body, 'z', 0.022);
    profile(g, [[-0.08, 0.03], [0.05, 0.03], [0.03, 0.06], [-0.06, 0.06]], 0.03, body, 0.004);
    add(g, cached('lens2', () => new THREE.CircleGeometry(0.022, 18)), mat('#3a6fa0', { roughness: 0.05, metalness: 1, emissive: '#10283a' }), 0, 0.075, Z(0.121));
    sightY = 0.075;
  } else {
    // FAMAS 운반 손잡이 (긴 아치)
    profile(g, [[-0.34, 0.03], [0.12, 0.03], [0.12, 0.09], [0.08, 0.1], [-0.3, 0.1], [-0.34, 0.08], [-0.3, 0.08], [0.08, 0.08], [0.09, 0.045], [-0.3, 0.045], [-0.3, 0.08], [-0.34, 0.08]], 0.02, body, 0.004);
    cyl(g, 0.009, 0.2, 0.0, -0.025, Z(0.25), dark);                   // 양각대 접힘
    sightY = 0.104;
  }
  box(g, 0.062, 0.004, 0.05, 0, -0.02, Z(-0.3), mat(L.accent, { roughness: 0.5 }));
  return { mag, sightY, muzzleF: bEnd + 0.04, foreF: aug ? 0.2 : 0.14 };
}

/** 사용자가 넣은 GLB 총 모델을 규칙(원점 = 손잡이 위, 총구 -Z)에 맞춰 배치 */
function gltfGun(g, id, cfg, proc) {
  const src = ASSETS.weapons[id].scene.clone(true);
  const holder = new THREE.Group();
  src.rotation.y = cfg.rotY ?? 0;
  if (cfg.rotX) src.rotation.x = cfg.rotX;
  if (cfg.rotZ) src.rotation.z = cfg.rotZ;
  holder.add(src);
  holder.updateMatrixWorld(true);
  let bb = new THREE.Box3().setFromObject(holder);
  const size = bb.getSize(new THREE.Vector3());
  const k = (cfg.length || 0.85) / Math.max(size.z, 1e-6);
  holder.scale.setScalar(k);
  holder.updateMatrixWorld(true);
  bb = new THREE.Box3().setFromObject(holder);
  // 뒤끝(+Z)에서 grip 비율만큼 앞이 원점, 높이는 몸통 위쪽 ~ 아래 사이
  const gripZ = bb.max.z - (bb.max.z - bb.min.z) * (cfg.grip ?? 0.42);
  holder.position.set(-(bb.min.x + bb.max.x) / 2, -(bb.max.y - 0.04) + (cfg.drop || 0), -gripZ);
  holder.traverse((o) => { if (o.isMesh) { o.castShadow = true; if (o.material) o.material.envMapIntensity = 1.2; } });
  g.add(holder);
  // 총구·조준선은 실제 모델 크기에 맞춰 다시 계산
  const muzzleF = -(bb.min.z - gripZ);
  return { ...proc, mag: null, muzzleF, sightY: (bb.max.y - bb.min.y) > 0 ? 0.04 + (cfg.sight ?? 0.035) : proc.sightY };
}

function knife(g, d, L) {
  const blade = mat('#b9c0c6', { roughness: 0.22, metalness: 0.95 });
  const grip = BLACK_POLY();
  rbox(g, 0.026, 0.034, 0.11, 0, 0, 0, grip, 0.01);
  for (let i = 0; i < 4; i++) box(g, 0.028, 0.036, 0.006, 0, 0, Z(-0.04 + i * 0.025), mat('#2b2e31', { roughness: 0.8 }));
  rbox(g, 0.06, 0.014, 0.014, 0, 0, Z(0.06), GUNMETAL(), 0.004);
  profile(g, [[0.065, 0.012], [0.2, 0.012], [0.25, 0.0], [0.2, -0.016], [0.065, -0.018]], 0.005, blade, 0.0012);
  box(g, 0.0056, 0.003, 0.12, 0, -0.002, Z(0.14), mat(L.accent, { roughness: 0.4 }));
  return { mag: null, sightY: 0, muzzleF: 0.24, foreF: 0 };
}

export function buildGun(id) {
  const d = WEAPONS[id];
  const L = { body: '#2b2e32', furniture: '#2b2e32', accent: '#1fcab9', ...(d.look || {}) };
  const g = new THREE.Group();
  const bull = L.style === 'famas' || L.style === 'aug';
  const fn = bull ? bullpup : ({ rifle, smg, sniper, shotgun, pistol, melee: knife }[d.kind] || rifle);
  let r;
  if (ASSETS.weapons[id]) {
    // 실제 모델이 있으면 그것을 쓰고, 손 위치 등 기준값만 절차적 모델에서 가져온다
    r = gltfGun(g, id, WEAPON_MODELS[id], fn(new THREE.Group(), d, L));
  } else r = fn(g, d, L);
  const muzzle = new THREE.Object3D();
  muzzle.position.set(0, d.kind === 'pistol' ? 0.016 : 0.004, Z(r.muzzleF));
  g.add(muzzle);
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return { root: g, muzzle, mag: r.mag, magBase: r.mag ? r.mag.position.clone() : null, pump: r.pump || null, sightY: r.sightY, foreZ: Z(r.foreF), kind: d.kind, id };
}

// ─────────────────────────── 병사 ───────────────────────────
export const CHARACTERS = [
  { id: 0, name: '레이븐', desc: '반사 고글과 얼굴 가리개를 쓴 경장갑 돌격병', visor: '#ff5a4e', skin: '#d8ab8c', model: 'raven' },
  { id: 1, name: '브루저', desc: '안면 보호대와 두꺼운 어깨 보호대의 중장갑 돌파병', visor: '#ffc94a', skin: '#b98262', model: 'bruiser' },
  { id: 2, name: '노바', desc: '캡 모자와 헤드셋, 반투명 고글의 정찰병', visor: '#2fe0d0', skin: '#e3bfa3', model: 'nova' },
  { id: 3, name: '타이드', desc: '야간투시경 거치대와 어깨 라이트를 단 전술 헬멧 사수', visor: '#4ea2ff', skin: '#8d5f45', model: 'tide' },
  // 시안의 여성 요원. 실제 3D 모델(female_specops.glb)이 있으면 그 모델을 쓴다
  { id: 4, name: '세라', desc: '포니테일에 전술 고글을 얹은 특수작전 요원', visor: '#ff5a4e', skin: '#d8ab8c', model: 'female' },
];

export const TEAM_LOOK = {
  red: { vest: '#2b2c2e', vestTrim: '#a3302a', camo: ['#55565a', '#68686a', '#3e3f42', '#76705f'], gear: '#5e554a', accent: '#e0483e', name: '크림슨 팽' },
  blue: { vest: '#34404c', vestTrim: '#2f6fb3', camo: ['#8a9299', '#6b737b', '#b0b6bb', '#535a62'], gear: '#5b646c', accent: '#4ea2ff', name: '아주르 실드' },
  none: { vest: '#4b5540', vestTrim: '#6f7d4a', camo: ['#5b6349', '#434a35', '#7a7556', '#2f3427'], gear: '#4a4a3a', accent: '#9be36b', name: '용병' },
};

const camoCache = new Map();
function camoMat(team) {
  if (!camoCache.has(team)) {
    const t = camoTexture(TEAM_LOOK[team].camo);
    t.userData.shared = true;
    t.repeat.set(1.5, 1.5);
    camoCache.set(team, new THREE.MeshStandardMaterial({ map: t, roughness: 0.92 }));
  }
  return camoCache.get(team);
}

/**
 * 히트박스와 같은 크기의 병사. 발바닥 = 원점, 앞 = -Z.
 * 구조: root(위치·방향) > fall(쓰러짐) > [legs(앉으면 세로 축소), upper(허리 피벗 · 상체 숙임) > head, arms, gunMount]
 */
/** opts.iff: 경기용 — 팀 색조·가슴/등 식별 패치를 붙인다 (로비·초상화는 원래 모습) */
export function buildSoldier(team = 'red', charId = 0, opts = {}) {
  if (hasSoldierModel()) return buildSoldierGLB(team, charId, CHARACTERS[charId]?.model || 'soldier', opts);
  const key = TEAM_LOOK[team] ? team : 'none';
  const T = TEAM_LOOK[key];
  const C = CHARACTERS[charId] || CHARACTERS[0];
  const cloth = camoMat(key);
  const vest = mat(T.vest, { roughness: 0.85 });
  const trim = mat(T.vestTrim, { roughness: 0.7 });
  const gear = mat(T.gear, { roughness: 0.85 });
  const black = mat('#18191b', { roughness: 0.75 });
  const boot = mat('#1c1b1a', { roughness: 0.8 });
  const glove = mat('#202224', { roughness: 0.85 });
  const skin = mat(C.skin, { roughness: 0.7 });
  const lens = mat(C.visor, { roughness: 0.08, metalness: 0.9, emissive: C.visor, emissiveIntensity: 0.25 });
  const acc = glow(T.accent, 0.6);
  const heavy = charId === 1;
  const bulk = heavy ? 1.08 : 1;

  const root = new THREE.Group();
  const fall = new THREE.Group();
  root.add(fall);

  // ── 다리 (엉덩이 높이 0.86) ──
  const legs = new THREE.Group();
  legs.position.y = 0.86;
  fall.add(legs);
  const leg = (x) => {
    const p = new THREE.Group();
    p.position.set(x, 0, 0);
    capsule(p, [0, -0.04, 0], [0, -0.38, -0.01], 0.105, cloth);           // 허벅지
    capsule(p, [0, -0.46, -0.01], [0, -0.72, 0.01], 0.085, cloth);       // 정강이
    rbox(p, 0.13, 0.13, 0.06, 0, -0.44, -0.09, gear, 0.025);             // 무릎 보호대
    rbox(p, 0.05, 0.13, 0.12, x > 0 ? 0.1 : -0.1, -0.22, -0.01, gear, 0.015); // 허벅지 주머니
    rbox(p, 0.14, 0.15, 0.27, 0, -0.79, -0.04, boot, 0.035);              // 군화
    rbox(p, 0.145, 0.03, 0.28, 0, -0.85, -0.04, black, 0.01);         // 밑창
    legs.add(p);
    return p;
  };
  const legL = leg(-0.11);
  const legR = leg(0.11);

  // ── 상체 (허리 피벗) ──
  const upper = new THREE.Group();
  upper.position.y = 0.86;
  fall.add(upper);
  rbox(upper, 0.42, 0.2, 0.25, 0, 0.02, 0, cloth, 0.07);                         // 골반
  rbox(upper, 0.38, 0.05, 0.24, 0, 0.08, 0, black, 0.02);                         // 벨트
  rbox(upper, 0.05, 0.06, 0.03, 0, 0.08, -0.12, mat('#6b6b6b', { metalness: 0.8, roughness: 0.3 }), 0.008);
  rbox(upper, 0.36 * bulk, 0.42, 0.22, 0, 0.33, 0, cloth, 0.08);                 // 상의
  rbox(upper, 0.4 * bulk, 0.36, 0.27, 0, 0.36, 0, vest, 0.04);                   // 방탄 조끼
  rbox(upper, 0.41 * bulk, 0.035, 0.275, 0, 0.47, 0, trim, 0.012);               // 팀 띠
  for (const x of [-0.1, 0, 0.1]) rbox(upper, 0.085, 0.11, 0.05, x, 0.26, -0.15, gear, 0.012); // 탄창 주머니
  rbox(upper, 0.12, 0.07, 0.04, -0.09, 0.4, -0.145, gear, 0.012);                // 무전기 주머니
  box(upper, 0.012, 0.09, 0.012, -0.12, 0.47, -0.145, black);                   // 안테나
  rbox(upper, 0.08, 0.03, 0.01, 0.1, 0.42, -0.14, acc, 0.004);                  // 팀 표식
  rbox(upper, 0.3, 0.32, 0.12, 0, 0.36, 0.17, gear, 0.04);                       // 배낭
  rbox(upper, 0.24, 0.06, 0.1, 0, 0.54, 0.17, black, 0.03);
  const sh = heavy ? 0.17 : 0.13;
  for (const sx of [-1, 1]) {
    rbox(upper, sh, 0.08, 0.2, sx * 0.24 * bulk, 0.55, 0, heavy ? vest : gear, 0.03, 0, 0, sx * -0.3); // 어깨 보호대
  }
  if (charId === 3) cyl(upper, 0.025, 0.05, 0.25, 0.6, -0.06, glow('#fff3cf', 1.2));
  cyl(upper, 0.055, 0.1, 0, 0.6, -0.005, skin, 'y');                              // 목
  rbox(upper, 0.16, 0.06, 0.15, 0, 0.58, 0, heavy ? vest : black, 0.03);        // 목 보호대

  // ── 머리 ──
  const head = new THREE.Group();
  head.position.y = 0.72;
  upper.add(head);
  sphere(head, 0.1, 0, 0, -0.005, skin, 0.92, 1.08, 1);
  sphere(head, 0.024, 0, -0.01, -0.098, skin, 0.8, 1, 0.9);                     // 코
  const helmetGeo = cached('helm', () => new THREE.SphereGeometry(0.128, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.55));
  if (charId === 0) {
    add(head, helmetGeo, gear, 0, 0.02, 0.005);
    rbox(head, 0.2, 0.06, 0.06, 0, 0.012, -0.085, black, 0.025);                 // 고글 테
    rbox(head, 0.17, 0.042, 0.02, 0, 0.012, -0.112, lens, 0.012);
    rbox(head, 0.19, 0.08, 0.1, 0, -0.07, -0.05, black, 0.035);                  // 얼굴 가리개
  } else if (charId === 1) {
    add(head, helmetGeo, vest, 0, 0.025, 0.005).scale.set(1.08, 1.05, 1.08);
    rbox(head, 0.22, 0.13, 0.04, 0, -0.03, -0.11, mat('#1c2a30', { roughness: 0.1, metalness: 0.7, transparent: true, opacity: 0.85 }), 0.02); // 안면 보호대
    rbox(head, 0.2, 0.03, 0.025, 0, 0.04, -0.12, lens, 0.01);
    for (const sx of [-1, 1]) cyl(head, 0.04, 0.04, sx * 0.12, -0.01, 0, black, 'x');
  } else if (charId === 2) {
    rbox(head, 0.21, 0.07, 0.22, 0, 0.075, 0.005, gear, 0.04);                   // 캡
    rbox(head, 0.17, 0.014, 0.09, 0, 0.05, -0.12, gear, 0.006);                  // 챙
    for (const sx of [-1, 1]) cyl(head, 0.045, 0.035, sx * 0.105, 0.0, 0, black, 'x'); // 헤드셋
    box(head, 0.21, 0.012, 0.02, 0, 0.11, 0, black);
    rbox(head, 0.18, 0.045, 0.02, 0, 0.012, -0.105, mat(C.visor, { transparent: true, opacity: 0.55, roughness: 0.05, metalness: 0.5, emissive: C.visor, emissiveIntensity: 0.3 }), 0.012);
  } else {
    add(head, helmetGeo, gear, 0, 0.02, 0.005);
    rbox(head, 0.05, 0.035, 0.03, 0, 0.1, -0.11, black, 0.008);                   // 야간투시경 거치대
    cyl(head, 0.016, 0.05, -0.02, 0.07, -0.135, black); cyl(head, 0.016, 0.05, 0.02, 0.07, -0.135, black);
    for (const sx of [-1, 1]) cyl(head, 0.04, 0.035, sx * 0.115, -0.005, 0, black, 'x');
    rbox(head, 0.16, 0.036, 0.016, 0, 0.012, -0.1, lens, 0.01);
  }

  // ── 팔 (총을 든 자세) + 총 마운트 ──
  const arms = new THREE.Group();
  arms.position.y = 0.5;
  upper.add(arms);
  const gunMount = new THREE.Group();
  gunMount.position.set(0.08, -0.17, -0.22);
  arms.add(gunMount);
  const gp = gunMount.position;
  const rHand = [gp.x, gp.y - 0.07, gp.z + 0.02];
  const lHand = [gp.x - 0.01, gp.y - 0.03, gp.z - 0.32];
  const rSh = [0.22 * bulk, 0.06, 0.0], lSh = [-0.22 * bulk, 0.06, 0.0];
  const rEl = [0.25, -0.2, -0.04], lEl = [-0.15, -0.18, -0.26];
  capsule(arms, rSh, rEl, 0.058, cloth);
  capsule(arms, rEl, rHand, 0.05, cloth);
  capsule(arms, lSh, lEl, 0.058, cloth);
  capsule(arms, lEl, lHand, 0.05, cloth);
  rbox(arms, 0.07, 0.04, 0.12, rEl[0], rEl[1], rEl[2], gear, 0.018);             // 팔꿈치 보호대
  sphere(arms, 0.045, ...rHand, glove, 1, 1.1, 1.3);
  sphere(arms, 0.045, ...lHand, glove, 1, 1.1, 1.3);

  // 그림자는 큰 부품만 (작은 장비까지 그리면 그림자 패스 드로우 콜이 두 배가 됨)
  root.traverse((o) => {
    if (!o.isMesh) return;
    o.geometry.computeBoundingSphere();
    o.castShadow = o.geometry.boundingSphere.radius * Math.max(o.scale.x, o.scale.y, o.scale.z) > 0.09;
  });
  return { root, fall, legs, legL, legR, upper, head, arms, gunMount, team, charId };
}
