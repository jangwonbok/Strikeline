// 투척 무기 표현: 날아가는 수류탄·연막탄, 폭발(섬광·불덩이·충격파 먼지·파편·소용돌이 연기·그을음), 연막(퍼지는 연기 덩어리)
// 규칙(궤적·피해·시야 차단)은 shared/Match.js · throwables.js, 여기는 그림만.
import * as THREE from 'three';
import { smokeRadius } from '../../shared/throwables.js';
import { mat } from './models.js';

let PUFF_TEX = null, FIRE_TEX = null, SCORCH_TEX = null, FLASH_TEX = null, RING_TEX = null, FLAME_TEX = null;

/** 부드러운 연기 덩어리 (가장자리 흐림 + 얼룩) */
function puffTexture() {
  if (PUFF_TEX) return PUFF_TEX;
  const S = 128, c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d');
  const rg = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  rg.addColorStop(0, 'rgba(255,255,255,1)');
  rg.addColorStop(0.45, 'rgba(255,255,255,0.85)');
  rg.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = rg;
  g.fillRect(0, 0, S, S);
  // 얼룩 (덩어리 느낌)
  g.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 26; i++) {
    const x = S / 2 + (Math.random() - 0.5) * S * 0.8, y = S / 2 + (Math.random() - 0.5) * S * 0.8, r = 6 + Math.random() * 16;
    const b = g.createRadialGradient(x, y, 0, x, y, r);
    b.addColorStop(0, 'rgba(0,0,0,0.22)');
    b.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = b;
    g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  PUFF_TEX = new THREE.CanvasTexture(c);
  PUFF_TEX.colorSpace = THREE.SRGBColorSpace;
  return PUFF_TEX;
}

function fireTexture() {
  if (FIRE_TEX) return FIRE_TEX;
  const S = 128, c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d');
  const rg = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  rg.addColorStop(0, 'rgba(255,250,220,1)');
  rg.addColorStop(0.25, 'rgba(255,190,80,1)');
  rg.addColorStop(0.6, 'rgba(230,90,20,0.6)');
  rg.addColorStop(1, 'rgba(120,30,0,0)');
  g.fillStyle = rg;
  g.fillRect(0, 0, S, S);
  FIRE_TEX = new THREE.CanvasTexture(c);
  FIRE_TEX.colorSpace = THREE.SRGBColorSpace;
  return FIRE_TEX;
}

function scorchTexture() {
  if (SCORCH_TEX) return SCORCH_TEX;
  const S = 128, c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d');
  const rg = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  rg.addColorStop(0, 'rgba(10,8,6,0.85)');
  rg.addColorStop(0.5, 'rgba(20,16,12,0.55)');
  rg.addColorStop(1, 'rgba(20,16,12,0)');
  g.fillStyle = rg;
  g.fillRect(0, 0, S, S);
  for (let i = 0; i < 40; i++) { // 사방으로 튄 그을음 줄
    const a = Math.random() * Math.PI * 2, r0 = S * 0.15, r1 = S * (0.3 + Math.random() * 0.2);
    g.strokeStyle = 'rgba(15,12,10,0.35)';
    g.lineWidth = 1 + Math.random() * 2;
    g.beginPath();
    g.moveTo(S / 2 + Math.cos(a) * r0, S / 2 + Math.sin(a) * r0);
    g.lineTo(S / 2 + Math.cos(a) * r1, S / 2 + Math.sin(a) * r1);
    g.stroke();
  }
  SCORCH_TEX = new THREE.CanvasTexture(c);
  SCORCH_TEX.colorSpace = THREE.SRGBColorSpace;
  return SCORCH_TEX;
}

function flashTexture() {
  if (FLASH_TEX) return FLASH_TEX;
  const S = 128, c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d');
  const rg = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  rg.addColorStop(0, 'rgba(255,255,255,1)');
  rg.addColorStop(0.18, 'rgba(255,248,215,0.95)');
  rg.addColorStop(0.45, 'rgba(255,200,110,0.35)');
  rg.addColorStop(1, 'rgba(255,150,60,0)');
  g.fillStyle = rg;
  g.fillRect(0, 0, S, S);
  FLASH_TEX = new THREE.CanvasTexture(c);
  FLASH_TEX.colorSpace = THREE.SRGBColorSpace;
  return FLASH_TEX;
}

function flameTexture() {
  if (FLAME_TEX) return FLAME_TEX;
  const S = 128, c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d');
  const rg = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  rg.addColorStop(0, 'rgba(255,245,200,1)');
  rg.addColorStop(0.3, 'rgba(255,170,50,0.95)');
  rg.addColorStop(0.62, 'rgba(220,70,10,0.7)');
  rg.addColorStop(1, 'rgba(90,20,0,0)');
  g.fillStyle = rg;
  g.fillRect(0, 0, S, S);
  g.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 20; i++) { // 들쭉날쭉한 불꽃 가장자리
    const a = Math.random() * Math.PI * 2, r = S * (0.32 + Math.random() * 0.15);
    const x = S / 2 + Math.cos(a) * r, y = S / 2 + Math.sin(a) * r, rr = 6 + Math.random() * 12;
    const b = g.createRadialGradient(x, y, 0, x, y, rr);
    b.addColorStop(0, 'rgba(0,0,0,0.6)'); b.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = b; g.fillRect(x - rr, y - rr, rr * 2, rr * 2);
  }
  FLAME_TEX = new THREE.CanvasTexture(c);
  FLAME_TEX.colorSpace = THREE.SRGBColorSpace;
  return FLAME_TEX;
}

function ringTexture() {
  if (RING_TEX) return RING_TEX;
  const S = 128, c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d');
  const rg = g.createRadialGradient(S / 2, S / 2, S * 0.3, S / 2, S / 2, S / 2);
  rg.addColorStop(0, 'rgba(255,230,190,0)');
  rg.addColorStop(0.75, 'rgba(255,230,190,0.8)');
  rg.addColorStop(1, 'rgba(255,230,190,0)');
  g.fillStyle = rg;
  g.fillRect(0, 0, S, S);
  RING_TEX = new THREE.CanvasTexture(c);
  RING_TEX.colorSpace = THREE.SRGBColorSpace;
  return RING_TEX;
}

let _ringGeo = null, _debGeo = null, _debMat = null, _debMat2 = null;
const RING_GEO = () => (_ringGeo ||= new THREE.PlaneGeometry(1, 1));
const DEBRIS_GEO = () => (_debGeo ||= new THREE.DodecahedronGeometry(0.045, 0));
const DEBRIS_MAT = () => (_debMat ||= new THREE.MeshStandardMaterial({ color: '#5a544c', roughness: 0.95, flatShading: true }));
const DEBRIS_MAT2 = () => (_debMat2 ||= new THREE.MeshStandardMaterial({ color: '#3a3a3a', roughness: 0.5, metalness: 0.6, flatShading: true }));

/** 투척 무기 모델 (뷰모델·날아가는 것 공용). 원점 = 몸통 가운데, 길이 약 11cm */
export function buildNade(type) {
  const g = new THREE.Group();
  if (type === 'smoke') {
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.11, 14), mat('#6d7378', { roughness: 0.55, metalness: 0.4 }));
    g.add(body);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.0305, 0.0305, 0.022, 14), mat('#d8dde0', { roughness: 0.6 }));
    band.position.y = 0.018;
    g.add(band);
    const top = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.024, 0.02, 12), mat('#3a3d40', { roughness: 0.5, metalness: 0.6 }));
    top.position.y = 0.065;
    g.add(top);
  } else {
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.034, 16, 12), mat('#4a5233', { roughness: 0.7, metalness: 0.15 }));
    body.scale.set(1, 1.18, 1);
    g.add(body);
    const top = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.017, 0.028, 10), mat('#3b3d3e', { roughness: 0.45, metalness: 0.7 }));
    top.position.y = 0.048;
    g.add(top);
    const lever = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.075, 0.006), mat('#55595c', { roughness: 0.4, metalness: 0.7 }));
    lever.position.set(0.026, 0.02, 0);
    lever.rotation.z = -0.12;
    g.add(lever);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.012, 0.0022, 6, 16), mat('#a9adb0', { roughness: 0.3, metalness: 0.9 }));
    ring.position.set(-0.016, 0.058, 0);
    ring.rotation.y = Math.PI / 2;
    ring.name = 'ring';
    g.add(ring);
  }
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return g;
}

export class ThrowFX {
  constructor(scene, effects) {
    this.scene = scene;
    this.effects = effects;
    this.nades = new Map();   // id → { mesh, px,py,pz (이전 틱 위치), spin }
    this.booms = [];          // 폭발 진행
    this.clouds = new Map();  // 연막 id → { group, puffs[] }
    this.light = new THREE.PointLight('#ffb25a', 0, 22, 2);
    scene.add(this.light);
    this.lightT = 0;
    this.LIGHT_T = 0.38;
    this._v = new THREE.Vector3();
    this._n = new THREE.Vector3(0, 1, 0);
  }

  /** 틱 직전 위치 기억 (보간용) */
  savePrev(grenades) {
    for (const n of grenades) {
      const r = this.nades.get(n.id);
      if (r) { r.px = n.x; r.py = n.y; r.pz = n.z; }
    }
  }

  /** 날아가는 수류탄을 틱 사이 보간해서 그림 */
  sync(grenades, alpha, dt) {
    const seen = new Set();
    for (const n of grenades) {
      seen.add(n.id);
      let r = this.nades.get(n.id);
      if (!r) {
        const mesh = buildNade(n.type);
        mesh.scale.setScalar(1.3); // 멀리서도 보이게 살짝 크게
        this.scene.add(mesh);
        r = { mesh, px: n.x, py: n.y, pz: n.z, spin: new THREE.Vector3(Math.random() * 12 - 6, Math.random() * 8 + 6, Math.random() * 12 - 6) };
        this.nades.set(n.id, r);
      }
      r.mesh.position.set(r.px + (n.x - r.px) * alpha, r.py + (n.y - r.py) * alpha + 0.04, r.pz + (n.z - r.pz) * alpha);
      if (!n.rest) {
        r.mesh.rotation.x += r.spin.x * dt; r.mesh.rotation.y += r.spin.y * dt; r.mesh.rotation.z += r.spin.z * dt;
      } else {
        // 멈추면 옆으로 누움
        r.mesh.rotation.x += (Math.PI / 2 - r.mesh.rotation.x) * Math.min(1, dt * 10);
        r.mesh.rotation.z *= 0.8;
      }
    }
    for (const [id, r] of this.nades) {
      if (seen.has(id)) continue;
      r.mesh.removeFromParent();
      this.nades.delete(id);
    }
  }

  /** 폭발 효과: 섬광 → 불덩이 → 충격파 먼지 → 파편 → 피어오르며 소용돌이치는 연기 → 그을음 */
  explode(x, y, z, radius) {
    const p = this._v.set(x, y + 0.2, z);
    const parts = [];
    const add = (o, u) => { o.userData = u; this.scene.add(o); parts.push(o); return o; };
    const rnd = (a, b) => a + (b - a) * Math.random();
    // 1) 섬광: 점광원 + 눈부신 핵 (0.12초)
    this.light.position.set(x, y + 0.9, z);
    this.lightT = this.LIGHT_T;
    const core = new THREE.Sprite(new THREE.SpriteMaterial({ map: flashTexture(), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false, toneMapped: false }));
    core.position.set(x, y + 0.5, z);
    add(core, { kind: 'flash', t: 0, life: 0.13, s0: 1.2, s1: radius * 0.95 });
    // 바닥을 스치는 충격파 고리
    const ring = new THREE.Mesh(RING_GEO(), new THREE.MeshBasicMaterial({ map: ringTexture(), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false, side: THREE.DoubleSide }));
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(x, y + 0.06, z);
    add(ring, { kind: 'ring', t: 0, life: 0.32, s1: radius * 1.5 });
    // 2) 불덩이: 사방으로 튀어나갔다 느려지며 노랑 → 주황 → 검붉게 식음
    // 낮에도 보이게: 절반은 일반 혼합(불꽃 덩어리 자체), 절반은 가산 혼합(빛나는 기운)
    for (let i = 0; i < 14; i++) {
      const glow = i % 2 === 0;
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow ? fireTexture() : flameTexture(), blending: glow ? THREE.AdditiveBlending : THREE.NormalBlending, depthWrite: false, transparent: true, fog: false, toneMapped: false }));
      const a = Math.random() * Math.PI * 2, up = rnd(0.15, 0.9), sp = rnd(3, 8);
      s.position.set(x, y + 0.35, z);
      s.material.rotation = Math.random() * Math.PI * 2;
      add(s, { kind: 'fire', t: -Math.random() * 0.04, life: rnd(0.35, 0.65), s0: rnd(0.6, 1.0), s1: rnd(2.0, 3.2),
        vx: Math.cos(a) * sp * (1 - up * 0.5), vy: sp * up + 1.2, vz: Math.sin(a) * sp * (1 - up * 0.5), spin: rnd(-2, 2) });
    }
    // 3) 충격파 먼지: 바닥을 따라 둥글게 밀려나가며 퍼짐
    for (let i = 0; i < 18; i++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffTexture(), color: new THREE.Color().setHSL(0.09, 0.18, rnd(0.5, 0.62)), depthWrite: false, transparent: true, opacity: 0 }));
      const a = (i / 18) * Math.PI * 2 + rnd(-0.15, 0.15), sp = rnd(7, 12);
      s.position.set(x, y + rnd(0.2, 0.5), z);
      s.material.rotation = Math.random() * Math.PI * 2;
      add(s, { kind: 'dust', t: -rnd(0, 0.05), life: rnd(1.4, 2.2), s0: 0.6, s1: rnd(1.8, 2.8), vx: Math.cos(a) * sp, vy: rnd(0.2, 0.8), vz: Math.sin(a) * sp, op: 0.42, spin: rnd(-0.6, 0.6) });
    }
    // 4) 파편: 돌·쇳조각이 포물선으로 튀고 바닥에서 튕김
    for (let i = 0; i < 16; i++) {
      const m = new THREE.Mesh(DEBRIS_GEO(), i % 3 ? DEBRIS_MAT() : DEBRIS_MAT2());
      const a = Math.random() * Math.PI * 2, up = rnd(0.3, 1), sp = rnd(5, 13);
      m.position.set(x, y + 0.2, z);
      m.scale.set(rnd(0.5, 1.4), rnd(0.4, 1), rnd(0.5, 1.4));
      m.castShadow = false;
      add(m, { kind: 'debris', t: 0, life: rnd(1.8, 2.8), y0: y + 0.02, vx: Math.cos(a) * sp * (1 - up * 0.6), vy: sp * up, vz: Math.sin(a) * sp * (1 - up * 0.6),
        rx: rnd(-15, 15), rz: rnd(-15, 15), sc: m.scale.clone() });
    }
    // 5) 연기: 조금 늦게 피어올라 위로 퍼지며 소용돌이치고, 오래 머물다 옅어짐
    for (let i = 0; i < 20; i++) {
      const shade = rnd(0.3, 0.42);
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffTexture(), color: new THREE.Color(shade * 1.06, shade, shade * 0.92), depthWrite: false, transparent: true, opacity: 0 }));
      const a = Math.random() * Math.PI * 2;
      s.material.rotation = Math.random() * Math.PI * 2;
      add(s, { kind: 'smoke', t: -(0.06 + i * 0.03 + Math.random() * 0.08), life: rnd(4.5, 7), cx: x, cz: z, y: y + rnd(0.3, 0.9),
        ang: a, r: rnd(0.1, 0.6), rGrow: rnd(0.35, 0.8), w: rnd(0.35, 0.9) * (Math.random() < 0.5 ? -1 : 1),
        vy: rnd(1.4, 2.6), s0: rnd(0.8, 1.2), s1: rnd(2.6, 3.8), op: rnd(0.32, 0.45), ph: Math.random() * 10, spin: rnd(-0.25, 0.25) });
    }
    // 불티·흙먼지 입자 (공용 입자)
    this.effects.burst(p, this._n, 'spark', 60);
    this.effects.burst(p, this._n, 'dust', 40);
    // 6) 바닥 그을음
    const sc = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: scorchTexture(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 }));
    sc.rotation.x = -Math.PI / 2;
    sc.rotation.z = Math.random() * Math.PI;
    sc.position.set(x, y + 0.012, z);
    sc.scale.setScalar(2.8);
    add(sc, { kind: 'scorch', t: 0, life: 20 });
    this.booms.push(parts);
  }

  /** 연막 시작 — sm 은 Match.smokes 의 항목 (t0·def 로 퍼짐 계산) */
  smoke(sm) {
    if (this.clouds.has(sm.id)) return;
    const d = sm.def;
    const group = new THREE.Group();
    group.position.set(sm.x, sm.y, sm.z);
    const puffs = [];
    const N = 44;
    for (let i = 0; i < N; i++) {
      // 반구 모양 안에 고르게: 바닥에 넓게, 위로 갈수록 좁게
      const u = Math.random(), th = Math.random() * Math.PI * 2;
      const rr = Math.pow(Math.random(), 0.6);
      const off = new THREE.Vector3(Math.cos(th) * rr, 0.15 + u * 0.8 * (1 - rr * 0.5), Math.sin(th) * rr);
      const shade = 0.72 + Math.random() * 0.18;
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffTexture(), color: new THREE.Color(shade, shade * 1.01, shade * 1.03), depthWrite: false, transparent: true, opacity: 0 }));
      s.material.rotation = Math.random() * Math.PI * 2;
      s.userData = { off, size: 0.55 + Math.random() * 0.35, rot: (Math.random() - 0.5) * 0.15, wob: Math.random() * 6 };
      group.add(s);
      puffs.push(s);
    }
    this.scene.add(group);
    this.clouds.set(sm.id, { group, puffs, sm, def: d });
  }

  update(dt, time, cam = null) {
    if (this.lightT > 0) {
      this.lightT -= dt;
      const k = Math.max(0, this.lightT / this.LIGHT_T);
      this.light.intensity = k * k * 160;
      this.light.color.setRGB(1, 0.55 + 0.4 * k, 0.25 + 0.6 * k * k); // 흰 섬광 → 주황 불빛
    } else this.light.intensity = 0;

    const G = 15;
    for (let i = this.booms.length - 1; i >= 0; i--) {
      const parts = this.booms[i];
      let alive = false;
      for (const s of parts) {
        const u = s.userData;
        u.t += dt;
        if (u.t > u.life) { if (s.parent) { s.removeFromParent(); if (u.kind !== 'debris') { s.material.dispose(); if (u.kind === 'scorch') s.geometry.dispose(); } } continue; }
        alive = true;
        if (u.t < 0) { if (s.material.opacity !== undefined && u.kind !== 'debris') s.material.opacity = 0; continue; }
        const k = u.t / u.life;
        const near = cam && s.isSprite ? Math.min(1, Math.max(0, (s.position.distanceTo(cam) - s.scale.x * 0.35) / 2.5)) : 1;
        switch (u.kind) {
          case 'flash':
            s.scale.setScalar(u.s0 + (u.s1 - u.s0) * Math.sqrt(k));
            s.material.opacity = (1 - k) ** 2;
            break;
          case 'ring':
            s.scale.setScalar(0.5 + u.s1 * (1 - (1 - k) ** 2));
            s.material.opacity = 0.55 * (1 - k) ** 1.5;
            break;
          case 'fire': {
            const drag = Math.exp(-dt * 5);
            u.vx *= drag; u.vz *= drag; u.vy = u.vy * drag + 1.5 * dt; // 뜨거워서 살짝 떠오름
            s.position.x += u.vx * dt; s.position.y += u.vy * dt; s.position.z += u.vz * dt;
            s.scale.setScalar(u.s0 + (u.s1 - u.s0) * (1 - (1 - k) ** 3));
            s.material.color.setRGB(1, 1 - k * 0.55, 1 - k * 0.9); // 식으면서 붉게
            s.material.opacity = (1 - k) ** 1.6 * near;
            s.material.rotation += u.spin * dt;
            break;
          }
          case 'dust': {
            const drag = Math.exp(-dt * 3.2);
            u.vx *= drag; u.vz *= drag; u.vy *= drag;
            s.position.x += u.vx * dt; s.position.y += u.vy * dt; s.position.z += u.vz * dt;
            s.scale.setScalar(u.s0 + (u.s1 - u.s0) * Math.sqrt(k));
            s.material.opacity = u.op * Math.min(1, k * 8) * (1 - k) ** 1.3 * near;
            s.material.rotation += u.spin * dt;
            break;
          }
          case 'debris': {
            u.vy -= G * dt;
            s.position.x += u.vx * dt; s.position.y += u.vy * dt; s.position.z += u.vz * dt;
            if (s.position.y < u.y0 && u.vy < 0) { // 바닥에서 튕기고 점점 멈춤
              s.position.y = u.y0; u.vy *= -0.3; u.vx *= 0.5; u.vz *= 0.5; u.rx *= 0.5; u.rz *= 0.5;
              if (Math.abs(u.vy) < 0.6) { u.vy = 0; u.vx *= 0.6; u.vz *= 0.6; }
            }
            s.rotation.x += u.rx * dt; s.rotation.z += u.rz * dt;
            const shrink = k > 0.75 ? 1 - (k - 0.75) / 0.25 : 1;
            s.scale.copy(u.sc).multiplyScalar(Math.max(0.01, shrink));
            break;
          }
          case 'smoke': {
            // 소용돌이: 중심축 둘레를 돌면서 반지름이 넓어지고, 위로 오르는 속도는 점점 줄어듦 + 불규칙한 흔들림
            const t = u.t;
            u.ang += u.w * dt * (1 - k * 0.5);
            const r = u.r + u.rGrow * Math.sqrt(t) * 1.6;
            const wob = Math.sin(t * 1.3 + u.ph) * 0.35 + Math.sin(t * 0.7 + u.ph * 2) * 0.25;
            u.y += u.vy * dt * Math.exp(-t * 0.45);
            s.position.set(u.cx + Math.cos(u.ang) * r + wob, u.y + Math.sin(t * 0.9 + u.ph) * 0.15, u.cz + Math.sin(u.ang) * r - wob * 0.7);
            s.scale.setScalar(u.s0 + (u.s1 - u.s0) * (1 - (1 - k) ** 2));
            const fadeIn = Math.min(1, t / 0.45);
            const fadeOut = k < 0.35 ? 1 : Math.max(0, 1 - (k - 0.35) / 0.65) ** 1.4;
            s.material.opacity = u.op * fadeIn * fadeOut * near;
            s.material.rotation += u.spin * dt;
            break;
          }
          case 'scorch':
            if (k > 0.8) s.material.opacity = (1 - k) / 0.2;
            break;
        }
      }
      if (!alive) this.booms.splice(i, 1);
    }

    for (const [id, c] of this.clouds) {
      const d = c.def;
      const age = time - c.sm.t0;
      if (age > d.duration + d.fadeTime) {
        c.group.removeFromParent();
        for (const s of c.puffs) s.material.dispose();
        this.clouds.delete(id);
        continue;
      }
      const R = Math.max(smokeRadius(c.sm, time), d.radius * Math.min(1, age / d.growTime) * 0.4);
      const fade = age > d.duration ? Math.max(0, 1 - (age - d.duration) / d.fadeTime) : 1;
      const born = Math.min(1, age / 0.35);
      for (const s of c.puffs) {
        const u = s.userData;
        const w = Math.sin(time * 0.35 + u.wob) * 0.06;
        s.position.set(u.off.x * R * (1 + w), u.off.y * R * 0.95 + age * 0.02, u.off.z * R * (1 - w));
        s.scale.setScalar(R * u.size * 2.1 + 0.4);
        s.material.rotation += u.rot * dt;
        s.material.opacity = d.density * fade * born;
      }
    }
  }

  dispose() {
    for (const r of this.nades.values()) r.mesh.removeFromParent();
    for (const c of this.clouds.values()) c.group.removeFromParent();
    for (const parts of this.booms) for (const s of parts) s.removeFromParent();
    this.light.removeFromParent();
    this.nades.clear(); this.clouds.clear(); this.booms.length = 0;
  }
}
