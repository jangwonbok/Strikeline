// 투척 무기 표현: 날아가는 수류탄·연막탄, 폭발(섬광·불덩이·검은 연기·파편·그을음), 연막(퍼지는 연기 덩어리)
// 규칙(궤적·피해·시야 차단)은 shared/Match.js · throwables.js, 여기는 그림만.
import * as THREE from 'three';
import { smokeRadius } from '../../shared/throwables.js';
import { mat } from './models.js';

let PUFF_TEX = null, FIRE_TEX = null, SCORCH_TEX = null;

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

  /** 폭발 효과 */
  explode(x, y, z, radius) {
    const p = this._v.set(x, y + 0.2, z);
    // 섬광
    this.light.position.copy(p).y += 0.8;
    this.light.intensity = 90;
    this.lightT = 0.28;
    // 불덩이 (가산 혼합으로 밝게) + 검은 연기 (올라가며 퍼짐)
    const parts = [];
    for (let i = 0; i < 7; i++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: fireTexture(), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false }));
      s.position.set(x + (Math.random() - 0.5) * 0.9, y + 0.4 + Math.random() * 0.7, z + (Math.random() - 0.5) * 0.9);
      s.material.rotation = Math.random() * Math.PI * 2;
      s.userData = { kind: 'fire', t: 0, life: 0.32 + Math.random() * 0.2, s0: 0.8, s1: radius * 0.42 + Math.random() * 0.8, rise: 1.5 };
      this.scene.add(s);
      parts.push(s);
    }
    for (let i = 0; i < 9; i++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffTexture(), color: '#4a433b', depthWrite: false, transparent: true, opacity: 0 }));
      s.position.set(x + (Math.random() - 0.5) * 1.6, y + 0.5 + Math.random() * 1.2, z + (Math.random() - 0.5) * 1.6);
      s.material.rotation = Math.random() * Math.PI * 2;
      s.userData = { kind: 'smoke', t: -0.05 - Math.random() * 0.1, life: 2.2 + Math.random() * 1.2, s0: 1.2, s1: 3.2 + Math.random() * 1.5, rise: 0.9 + Math.random() * 0.6, op: 0.92 };
      this.scene.add(s);
      parts.push(s);
    }
    this.booms.push(parts);
    // 파편·흙먼지
    this.effects.burst(p, this._n, 'spark', 46);
    this.effects.burst(p, this._n, 'dust', 34);
    // 바닥 그을음
    const sc = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: scorchTexture(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 }));
    sc.rotation.x = -Math.PI / 2;
    sc.rotation.z = Math.random() * Math.PI;
    sc.position.set(x, y + 0.012, z);
    sc.scale.setScalar(2.6);
    sc.userData = { kind: 'scorch', t: 0, life: 20 };
    this.scene.add(sc);
    this.booms.push([sc]);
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

  update(dt, time) {
    if (this.lightT > 0) {
      this.lightT -= dt;
      this.light.intensity = Math.max(0, this.lightT / 0.28) ** 2 * 90;
    } else this.light.intensity = 0;

    for (let i = this.booms.length - 1; i >= 0; i--) {
      const parts = this.booms[i];
      let alive = false;
      for (const s of parts) {
        const u = s.userData;
        u.t += dt;
        if (u.t > u.life) { if (s.parent) { s.removeFromParent(); s.material.dispose(); s.geometry?.dispose?.(); } continue; }
        alive = true;
        if (u.t < 0) continue;
        const k = u.t / u.life;
        if (u.kind === 'fire') {
          s.scale.setScalar(u.s0 + (u.s1 - u.s0) * (1 - (1 - k) ** 3));
          s.material.opacity = (1 - k) ** 1.5;
          s.position.y += u.rise * dt;
        } else if (u.kind === 'smoke') {
          s.scale.setScalar(u.s0 + (u.s1 - u.s0) * Math.sqrt(k));
          s.material.opacity = u.op * Math.min(1, k * 6) * (1 - k);
          s.position.y += u.rise * dt * (1 - k * 0.6);
          s.material.rotation += dt * 0.2;
        } else if (u.kind === 'scorch') {
          if (k > 0.8) s.material.opacity = (1 - k) / 0.2;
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
