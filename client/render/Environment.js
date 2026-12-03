// 분위기 연출: 하늘 돔(구름·태양 빛무리), 반사용 환경맵, 맵 밖 도시 스카이라인, 광고판, 헬기.
// 충돌과 무관한 배경이라 shared/ 가 아니라 클라이언트에 둔다.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { facadeTexture, billboardTexture, concreteTexture } from './textures.js';
import { mat } from './models.js';
import { alleyBuildings } from './Buildings.js';
import { alleyFrontDecor } from './AlleyDecor.js';
import { mergeStatic } from './mergeStatic.js';

// ─────────────────────────── 환경맵 (금속·플라스틱 반사) ───────────────────────────
const envCache = new WeakMap();
export function envMap(renderer) {
  if (!envCache.has(renderer)) {
    const pm = new THREE.PMREMGenerator(renderer);
    const tex = pm.fromScene(new RoomEnvironment(), 0.04).texture;
    pm.dispose();
    envCache.set(renderer, tex);
  }
  return envCache.get(renderer);
}

// ─────────────────────────── 하늘 ───────────────────────────
const SKY_VERT = /* glsl */`
varying vec3 vDir;
void main() {
  vDir = normalize(position);
  vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  gl_Position = p.xyww;
}`;
const SKY_FRAG = /* glsl */`
uniform vec3 top; uniform vec3 horizon; uniform vec3 ground; uniform vec3 sunDir; uniform vec3 sunColor; uniform float time;
varying vec3 vDir;
float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
float noise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x), mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x), f.y); }
float fbm(vec2 p){ float v=0.0, a=0.5; for(int i=0;i<5;i++){ v+=a*noise(p); p*=2.03; a*=0.5; } return v; }
void main() {
  vec3 d = normalize(vDir);
  float h = d.y;
  vec3 col = mix(horizon, top, pow(clamp(h, 0.0, 1.0), 0.55));
  col = mix(col, ground, smoothstep(0.0, -0.08, h));
  // 구름 (하늘 평면에 투영)
  if (h > 0.0) {
    vec2 uv = d.xz / (h + 0.12) * 1.6 + vec2(time * 0.004, time * 0.002);
    float c = fbm(uv);
    c = smoothstep(0.48, 0.85, c) * smoothstep(0.0, 0.25, h);
    vec3 cloud = mix(vec3(0.62,0.66,0.72), vec3(0.97,0.95,0.92), smoothstep(0.5, 0.9, fbm(uv + 3.1)));
    col = mix(col, cloud, c * 0.85);
  }
  // 태양 빛무리
  float s = max(dot(d, normalize(sunDir)), 0.0);
  col += sunColor * (pow(s, 600.0) * 4.0 + pow(s, 24.0) * 0.35 + pow(s, 4.0) * 0.12);
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export function skyDome(map) {
  const s = map.skyLook || {};
  const sun = new THREE.Vector3(...(map.sun || [18, 40, 12])).normalize();
  const m = new THREE.ShaderMaterial({
    uniforms: {
      top: { value: new THREE.Color(s.top || '#5f86ad') },
      horizon: { value: new THREE.Color(s.horizon || '#c9d2d8') },
      ground: { value: new THREE.Color(s.ground || '#8f969b') },
      sunDir: { value: sun },
      sunColor: { value: new THREE.Color(s.sun || '#ffe2b8') },
      time: { value: 0 },
    },
    vertexShader: SKY_VERT,
    fragmentShader: SKY_FRAG,
    side: THREE.BackSide,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(400, 32, 16), m);
  mesh.frustumCulled = false;
  mesh.renderOrder = -10;
  mesh.onBeforeRender = (r, sc, cam) => mesh.position.copy(cam.position);
  mesh.userData.tick = (t) => { m.uniforms.time.value = t; };
  return mesh;
}

// ─────────────────────────── 도시 스카이라인 ───────────────────────────
function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** 건물 상자 — 면마다 실제 크기에 맞춰 창문 텍스처 반복 (1장 = 가로 14m × 4층 14m) */
function buildingGeo(w, h, d) {
  const g = new THREE.BoxGeometry(w, h, d);
  const uv = g.attributes.uv;
  const dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f++) for (let v = 0; v < 4; v++) {
    const i = f * 4 + v;
    uv.setXY(i, (uv.getX(i) * dims[f][0]) / 14, (uv.getY(i) * dims[f][1]) / 14);
  }
  g.translate(0, h / 2, 0);
  return g;
}

const FACADES = {};
const PALETTES = {
  gray: [{ base: '#8d8a82' }, { base: '#7b7f84' }, { base: '#9c9487' }, { base: '#6f6a64', broken: 0.3 }, { base: '#a39f96', lit: 0.05 }],
  beige: [{ base: '#b5a184', win: '#3a342c' }, { base: '#a8977c', broken: 0.3, win: '#33302a' }, { base: '#c2b08f', win: '#3a342c' }, { base: '#9d8b70', broken: 0.25, win: '#2d2a25' }, { base: '#b9ab94', lit: 0.04, win: '#3a342c' }],
};
function facadeMats(palette = 'gray') {
  if (!FACADES[palette]) {
    FACADES[palette] = PALETTES[palette].map((o) => {
      const t = facadeTexture(o);
      t.userData.shared = true;
      const m = new THREE.MeshStandardMaterial({ map: t, roughness: 0.92 });
      m.userData.keep = true;
      return m;
    });
  }
  return FACADES[palette];
}

/** 맵 바깥을 둘러싼 건물들. 가까운 줄은 창문이 보이고, 먼 줄은 안개에 묻힌다. */
export function cityRing(map, scene, seed = 7, wallH = 6) {
  const rng = seeded(seed);
  const group = new THREE.Group();
  const mats = facadeMats(map.city?.palette);
  const roofMat = mat('#55585c', { roughness: 0.9 });
  const b = map.bounds;
  const cx = (b.minX + b.maxX) / 2, cz = (b.minZ + b.maxZ) / 2;
  const hx = (b.maxX - b.minX) / 2, hz = (b.maxZ - b.minZ) / 2;
  const rows = [
    { gap: 22, depth: 18, hMin: 18, hMax: 40 },
    { gap: 44, depth: 20, hMin: 24, hMax: 55 },
    { gap: 70, depth: 26, hMin: 30, hMax: 80 },
  ];
  for (const row of rows) {
    for (const side of [0, 1, 2, 3]) {
      const along = side < 2 ? hx * 2 + row.gap * 2 + 20 : hz * 2 + row.gap * 2 + 20;
      let p = -along / 2;
      while (p < along / 2) {
        const w = 8 + rng() * 14;
        const h = row.hMin + rng() * (row.hMax - row.hMin);
        const d = row.depth * (0.7 + rng() * 0.5);
        const off = row.gap + d / 2 + rng() * 4;
        const mesh = new THREE.Mesh(buildingGeo(w, h, d), mats[(rng() * mats.length) | 0]);
        const c = p + w / 2;
        if (side === 0) mesh.position.set(cx + c, 0, cz - hz - off);
        if (side === 1) mesh.position.set(cx + c, 0, cz + hz + off);
        if (side === 2) { mesh.position.set(cx - hx - off, 0, cz + c); mesh.rotation.y = Math.PI / 2; }
        if (side === 3) { mesh.position.set(cx + hx + off, 0, cz + c); mesh.rotation.y = Math.PI / 2; }
        group.add(mesh);
        // 옥상 구조물 (물탱크·기계실)
        if (rng() < 0.55) {
          const r = new THREE.Mesh(new THREE.BoxGeometry(w * 0.3, 2.5 + rng() * 2, d * 0.3), roofMat);
          r.position.set(mesh.position.x + (rng() - 0.5) * w * 0.4, h + 1.4, mesh.position.z + (rng() - 0.5) * d * 0.3);
          group.add(r);
        }
        // 부서진 윗부분 (전쟁 지역 분위기)
        if (row.gap < 40 && rng() < 0.3) {
          const k = new THREE.Mesh(new THREE.BoxGeometry(w * 0.45, 3 + rng() * 4, d * 0.9), mesh.material);
          k.position.set(mesh.position.x + (rng() < 0.5 ? -1 : 1) * w * 0.27, h + 1, mesh.position.z);
          k.rotation.z = (rng() - 0.5) * 0.25;
          k.rotation.y = mesh.rotation.y;
          group.add(k);
        }
        p += w + 1 + rng() * 6;
      }
    }
  }
  // 정면 건물에 광고판
  const bt = billboardTexture();
  const board = new THREE.Mesh(new THREE.PlaneGeometry(9, 3.4), new THREE.MeshStandardMaterial({ map: bt, roughness: 0.7 }));
  // 담장 뒤 건물 줄 (창문·창턱·실외기) — 시안의 골목 느낌
  const alley = alleyBuildings(map, wallH, 11, true);
  scene.add(alley.group);
  const front = alleyFrontDecor(alley.fronts, wallH); // 비상 계단·실외기·배수관 (실사 모델)
  mergeStatic(front);
  scene.add(front);
  // 광고판은 북쪽·남쪽 건물 중 가장 넓은 앞면 위층에 붙인다
  for (const si of [0, 1]) {
    const f = alley.fronts.filter((q) => q.side === si && q.h > 10).sort((a, c) => c.w - a.w)[0];
    if (!f) continue;
    const bd = board.clone();
    bd.position.set(0, f.h - 2.6, 0.12);
    bd.applyMatrix4(f.m);
    group.add(bd);
  }
  // 담장 위 철조망 기둥 + 가로등
  const pole = mat('#3b3e42', { roughness: 0.6, metalness: 0.5 });
  for (let x = b.minX + 4; x < b.maxX; x += 10) {
    for (const z of [b.minZ + 0.5, b.maxZ - 0.5]) {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 9, 8), pole);
      p.position.set(x, 4.5, z);
      group.add(p);
      const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.15, 1.2), pole);
      lamp.position.set(x, 8.9, z + (z < 0 ? 0.5 : -0.5));
      group.add(lamp);
    }
  }
  // 재질별로 하나의 메시로 합쳐 드로우 콜을 줄인다
  group.updateMatrixWorld(true);
  const byMat = new Map();
  for (const m of [...group.children]) {
    if (!m.isMesh) continue;
    const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
    g.applyMatrix4(m.matrixWorld);
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
    if (!byMat.has(m.material)) byMat.set(m.material, []);
    byMat.get(m.material).push(g);
    group.remove(m);
    m.geometry.dispose();
  }
  const merged = new THREE.Group();
  for (const [material, geos] of byMat) {
    const mesh = new THREE.Mesh(mergeGeometries(geos), material);
    geos.forEach((g) => g.dispose());
    merged.add(mesh);
  }
  scene.add(merged);
  return merged;
}

// ─────────────────────────── 헬기 (배경 연출) ───────────────────────────
export function buildHelicopter() {
  const g = new THREE.Group();
  const body = mat('#3d4440', { roughness: 0.55, metalness: 0.35 });
  const dark = mat('#1c1f21', { roughness: 0.5, metalness: 0.4 });
  const glass = mat('#1a2a35', { roughness: 0.1, metalness: 0.8 });
  const hull = new THREE.Mesh(new THREE.CapsuleGeometry(1.1, 3.2, 6, 12), body);
  hull.rotation.z = Math.PI / 2;
  hull.scale.set(1, 1, 0.9);
  g.add(hull);
  const nose = new THREE.Mesh(new THREE.SphereGeometry(1.0, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2), glass);
  nose.rotation.z = -Math.PI / 2;
  nose.position.set(2.1, 0.15, 0);
  g.add(nose);
  const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.5, 6, 10), body);
  tail.rotation.z = Math.PI / 2;
  tail.position.set(-4.6, 0.35, 0);
  g.add(tail);
  const fin = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.6, 0.12), body);
  fin.position.set(-7.4, 1.0, 0);
  fin.rotation.z = -0.3;
  g.add(fin);
  for (const z of [-0.9, 0.9]) {
    const skid = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 4, 6), dark);
    skid.rotation.z = Math.PI / 2;
    skid.position.set(0.2, -1.45, z);
    g.add(skid);
    for (const x of [-0.8, 1.2]) {
      const s = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.5, 0.08), dark);
      s.position.set(x, -1.15, z);
      g.add(s);
    }
  }
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.6, 8), dark);
  mast.position.set(0, 1.3, 0);
  g.add(mast);
  const rotor = new THREE.Group();
  rotor.position.set(0, 1.6, 0);
  for (let i = 0; i < 4; i++) {
    const blade = new THREE.Mesh(new THREE.BoxGeometry(5.5, 0.04, 0.28), dark);
    blade.position.x = 2.75;
    const arm = new THREE.Group();
    arm.rotation.y = (i * Math.PI) / 2;
    arm.add(blade);
    rotor.add(arm);
  }
  g.add(rotor);
  const tailRotor = new THREE.Group();
  tailRotor.position.set(-7.5, 1.0, 0.15);
  for (let i = 0; i < 2; i++) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.6, 0.04), dark);
    b.rotation.z = (i * Math.PI) / 2;
    tailRotor.add(b);
  }
  g.add(tailRotor);
  g.userData.tick = (dt) => { rotor.rotation.y += dt * 28; tailRotor.rotation.z += dt * 40; };
  return g;
}

/** 공용 콘크리트 재질 (맵 외곽 담장 등) */
let CONC = null;
export function concreteMat() {
  if (!CONC) {
    const t = concreteTexture();
    t.userData.shared = true;
    CONC = t;
  }
  return CONC;
}
