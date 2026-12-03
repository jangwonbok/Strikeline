// 1인칭 팔 + 총 (뷰모델). 총 모델은 models.buildGun 을 공유하고, 팔은 무기 종류별로 붙인다.
// 카메라는 원점에서 -Z 를 본다. 총의 조준선(sightY)이 화면 중앙에 오도록 조준 위치를 잡는다.
import * as THREE from 'three';
import { WEAPONS } from '../../shared/weapons.js';
import { flashTexture } from './textures.js';
import { buildGun, mat, capsule } from './models.js';
import { camoTexture } from './textures.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { hasFpsArms, buildFpsArms } from './fpsArms.js';
import { itemDef } from '../../shared/arsenal.js';
import { buildNade } from './ThrowFX.js';

/** 3D 손 모델용 손목 목표점: 총 기준 위치 + 손가락(손목→손가락 뿌리) 방향 + 손바닥 방향 */
function anchor(g, pos, fwd, palm) {
  const o = new THREE.Object3D();
  o.position.set(...pos);
  o.userData.fwd = new THREE.Vector3(...fwd).normalize();
  o.userData.palm = new THREE.Vector3(...palm).normalize();
  g.add(o);
  return o;
}

const GLOVE = mat('#1e2023', { roughness: 0.85 });
const KNUCKLE = mat('#2c2f33', { roughness: 0.6 });
let SLEEVE = null;
function sleeveMat() {
  if (!SLEEVE) {
    const t = camoTexture(['#33363a', '#24272a', '#45474a', '#2c2a27']);
    t.repeat.set(2, 2);
    SLEEVE = new THREE.MeshStandardMaterial({ map: t, roughness: 0.95 });
  }
  return SLEEVE;
}

function rb(parent, w, h, d, x, y, z, m, r = 0.012, rx = 0, ry = 0, rz = 0) {
  const mesh = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2 - 1e-4, h / 2 - 1e-4, d / 2 - 1e-4)), m);
  mesh.position.set(x, y, z);
  mesh.rotation.set(rx, ry, rz);
  parent.add(mesh);
  return mesh;
}

/** 손잡이를 감싸 쥔 오른손 (손잡이 앞면 z0, 높이 y0~y1) + 팔뚝 */
function gripHand(g, x, yTop, z0, elbow) {
  rb(g, 0.052, 0.085, 0.07, x + 0.006, yTop - 0.05, z0 + 0.032, GLOVE, 0.02, -0.22);           // 손바닥
  for (let i = 0; i < 4; i++) {                                                              // 손가락 (앞으로 감쌈)
    const y = yTop - 0.022 - i * 0.021;
    capsule(g, [x + 0.026, y, z0 + 0.01 + i * 0.006], [x - 0.02, y - 0.002, z0 - 0.006 + i * 0.006], 0.0105, GLOVE);
  }
  rb(g, 0.012, 0.06, 0.012, x + 0.03, yTop - 0.05, z0 + 0.005, KNUCKLE, 0.005, -0.2);
  capsule(g, [x + 0.022, yTop - 0.01, z0 + 0.05], [x - 0.018, yTop + 0.004, z0 + 0.0], 0.011, GLOVE); // 엄지
  const wrist = [x + 0.012, yTop - 0.1, z0 + 0.07];
  capsule(g, wrist, [wrist[0] + (elbow[0] - wrist[0]) * 0.18, wrist[1] + (elbow[1] - wrist[1]) * 0.18, wrist[2] + (elbow[2] - wrist[2]) * 0.18], 0.036, GLOVE);
  capsule(g, [wrist[0] + (elbow[0] - wrist[0]) * 0.15, wrist[1] + (elbow[1] - wrist[1]) * 0.15, wrist[2] + (elbow[2] - wrist[2]) * 0.15], elbow, 0.047, sleeveMat());
}

/** 덮개 아래를 받친 왼손 + 팔뚝 */
function foreHand(g, zf, yBottom, elbow) {
  rb(g, 0.06, 0.03, 0.085, -0.008, yBottom - 0.012, zf, GLOVE, 0.012);                      // 손바닥 (아래)
  for (let i = 0; i < 4; i++) {                                                              // 손가락 (왼쪽 옆을 감쌈)
    const z = zf - 0.03 + i * 0.02;
    capsule(g, [-0.03, yBottom - 0.01, z], [-0.036, yBottom + 0.035, z - 0.004], 0.0095, GLOVE);
  }
  capsule(g, [0.02, yBottom - 0.01, zf + 0.03], [0.034, yBottom + 0.02, zf - 0.02], 0.011, GLOVE);   // 엄지 (오른쪽)
  const wrist = [-0.02, yBottom - 0.03, zf + 0.04];
  capsule(g, wrist, [wrist[0] + (elbow[0] - wrist[0]) * 0.15, wrist[1] + (elbow[1] - wrist[1]) * 0.15, wrist[2] + (elbow[2] - wrist[2]) * 0.15], 0.036, GLOVE);
  capsule(g, [wrist[0] + (elbow[0] - wrist[0]) * 0.12, wrist[1] + (elbow[1] - wrist[1]) * 0.12, wrist[2] + (elbow[2] - wrist[2]) * 0.12], elbow, 0.047, sleeveMat());
}

/** 투척 무기: 오른손에 쥔 수류탄 (핀 뽑기·던지기 동작은 update 에서) */
function buildThrowArmed(id) {
  const d = itemDef(id);
  const root = new THREE.Group();
  const nade = buildNade(d.type);
  // 손가락 위로 몸통 윗부분과 안전손잡이·고리가 보이게 손바닥 위쪽에 올려 쥔다
  nade.rotation.set(0.15, 0, -0.25);
  nade.position.set(-0.012, 0.05, -0.02);
  nade.scale.setScalar(1.15);
  root.add(nade);
  const muzzle = new THREE.Object3D();
  root.add(muzzle);
  let aR = null;
  if (hasFpsArms()) aR = anchor(root, [0.04, -0.075, 0.035], [-0.15, 0.9, -0.35], [-1, 0.05, -0.15]);
  else gripHand(root, 0, 0.035, 0.02, [0.12, -0.3, 0.42]);
  root.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.frustumCulled = false; } });
  const hip = [0.15, -0.155, -0.34];
  return { root, muzzle, nade, ring: nade.getObjectByName('ring'), foreZ: 0, sightY: 0, hip, ads: hip, hipRot: [0, 0, 0], aR, aL: null, curl: { curlR: 0.75, curlL: 0.4 }, throwKind: true };
}

function buildArmed(id) {
  if (itemDef(id)?.kind === 'throw') return buildThrowArmed(id);
  const d = WEAPONS[id];
  const gun = buildGun(id);
  const g = gun.root;
  let hip, ads, hipRot = [0, 0, 0];
  const real = hasFpsArms(); // 3D 손 모델이 있으면 코드로 만든 손 대신 그 모델을 IK 로 붙인다
  let aR = null, aL = null, curl = {};
  if (real) {
    // 오른손: 손잡이 오른쪽에 손바닥(-x), 손가락 뿌리는 위·앞 → 손가락이 손잡이 앞을 감싼다
    if (d.kind === 'pistol') {
      aR = anchor(g, [0.03, -0.125, 0.06], [-0.05, 0.85, -0.5], [-1, 0, -0.1]);
      aL = anchor(g, [-0.035, -0.15, 0.075], [0.35, 0.75, -0.55], [1, 0.15, 0]);
      curl = { curlR: 0.95, curlL: 0.8 };
    } else if (d.kind !== 'melee') {
      const yTop = d.kind === 'sniper' ? -0.04 : -0.032;
      const yBot = d.kind === 'shotgun' ? -0.046 : -0.034;
      aR = anchor(g, [0.032, yTop - 0.105, 0.07], [-0.05, 0.85, -0.5], [-1, 0, -0.1]);
      // 왼손: 손바닥을 위로, 손가락은 덮개 밑을 가로질러(+x) 먼 쪽 옆면을 감싼다. 엄지는 가까운 쪽
      aL = anchor(g, [-0.05, yBot - 0.03, gun.foreZ + 0.03], [1, 0.1, -0.6], [0, 1, 0.1]);
      curl = { curlR: 0.95, curlL: 1.05 };
    }
  }
  if (real && d.kind === 'pistol') {
    hip = [0.13, -0.15, -0.36];
    hipRot = [0, 0.06, 0];
    ads = [0, -gun.sightY, -0.36];
  } else if (real && d.kind !== 'melee') {
    // 3D 손: 손잡이를 쥔 오른손이 화면 안에 보이도록 조금 높고 가깝게 (시안 구도)
    hip = d.kind === 'sniper' ? [0.19, -0.17, -0.42] : [0.19, -0.165, -0.41];
    hipRot = [0, 0.09, 0];
    ads = [0, -gun.sightY, d.look?.scope ? -0.3 : -0.32];
  } else if (d.kind === 'pistol') {
    gripHand(g, 0, -0.024, 0.004, [0.1, -0.3, 0.42]);
    // 왼손: 오른손을 옆에서 감쌈
    rb(g, 0.03, 0.08, 0.07, -0.032, -0.07, 0.03, GLOVE, 0.012, -0.22);
    capsule(g, [-0.03, -0.11, 0.06], [-0.16, -0.32, 0.4], 0.047, sleeveMat());
    hip = [0.13, -0.15, -0.36];
    hipRot = [0, 0.06, 0];
    ads = [0, -gun.sightY, -0.36];
  } else if (d.kind === 'melee') {
    g.rotation.set(0.25, 0.25, -0.5);
    const wrap = new THREE.Group();
    wrap.add(g);
    if (real) aR = anchor(g, [0.032, -0.03, 0.06], [-0.05, 0.85, -0.5], [-1, 0, -0.1]);
    else gripHand(g, 0, 0.03, 0.0, [0.08, -0.25, 0.4]);
    curl = { curlR: 1.4, curlL: 0.4 };
    gun.root = wrap;
    hip = [0.19, -0.17, -0.32];
    ads = hip;
  } else {
    const yTop = d.kind === 'sniper' ? -0.04 : -0.032;
    gripHand(g, 0, yTop, -0.002, [0.13, -0.28, 0.42]);
    foreHand(g, gun.foreZ, d.kind === 'shotgun' ? -0.046 : -0.034, [-0.2, -0.36, gun.foreZ + 0.38]);
    hip = d.kind === 'sniper' ? [0.2, -0.2, -0.44] : [0.21, -0.2, -0.43];
    hipRot = [0, 0.09, 0];
    ads = [0, -gun.sightY, d.look?.scope ? -0.3 : -0.32];
  }
  g.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.frustumCulled = false; } });
  return { ...gun, hip, ads, hipRot, aR, aL, curl };
}

const ease = (t) => t * t * (3 - 2 * t);
const damp = (v, target, rate, dt) => v + (target - v) * (1 - Math.exp(-rate * dt));

export class Viewmodel {
  constructor(sm) {
    this.sm = sm;
    this.models = {};
    this.cur = null;
    this.curId = null;
    this.adsT = 0;
    this.swayX = 0; this.swayY = 0;
    this.phase = 0; this.airY = 0;
    this.kick = 0; this.flashT = 0;
    this.meleeT = 0; this.meleeHeavy = false;
    this.flashTex = flashTexture();
    this.arms = null; // 3D 손 (있을 때만)
    this._tR = new THREE.Vector3(); this._tL = new THREE.Vector3();
    this._oR = { fwd: new THREE.Vector3(), palm: new THREE.Vector3() };
    this._oL = { fwd: new THREE.Vector3(), palm: new THREE.Vector3() };
    this._q = new THREE.Quaternion();
  }

  /** 3D 손을 현재 총에 붙인다 */
  poseArms(m) {
    if (!hasFpsArms()) return;
    if (!this.arms) { this.arms = buildFpsArms(); this.sm.vmScene.add(this.arms.root); }
    this.arms.root.visible = m.root.visible;
    if (!m.root.visible || !m.aR) return;
    m.root.updateMatrixWorld(true);
    const orient = (a, o) => {
      a.getWorldQuaternion(this._q);
      o.fwd.copy(a.userData.fwd).applyQuaternion(this._q);
      o.palm.copy(a.userData.palm).applyQuaternion(this._q);
    };
    m.aR.getWorldPosition(this._tR);
    orient(m.aR, this._oR);
    if (m.aL) {
      m.aL.getWorldPosition(this._tL);
      orient(m.aL, this._oL);
    } else {
      // 칼: 왼손은 화면 밖 아래로
      this._tL.set(-0.35, -0.75, -0.1);
      this._oL.fwd.set(0.2, 0.3, -1).normalize();
      this._oL.palm.set(1, 0, 0);
    }
    this.arms.pose(this._tR, this._tL, this._oR, this._oL, m.curl);
  }

  model(id) {
    if (!this.models[id]) {
      const m = buildArmed(id);
      m.flash = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.flashTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
      m.flash.visible = false;
      m.muzzle.add(m.flash);
      m.root.visible = false;
      this.sm.vmScene.add(m.root);
      this.models[id] = m;
    }
    return this.models[id];
  }

  setWeapon(id) {
    if (this.curId === id) return;
    if (this.cur) this.cur.root.visible = false;
    this.cur = this.model(id);
    this.curId = id;
    this.cur.root.visible = true;
    this.cur.flash.visible = false;
    this.meleeT = 0;
  }

  setVisible(v) {
    if (this.cur) this.cur.root.visible = v;
    if (this.arms) this.arms.root.visible = v;
  }

  onShot() {
    this.kick = Math.min(1.6, this.kick + (WEAPONS[this.curId]?.kind === 'sniper' || WEAPONS[this.curId]?.kind === 'shotgun' ? 1.6 : 1));
    this.flashT = 0.045;
    const f = this.cur.flash;
    f.visible = true;
    f.material.rotation = Math.random() * Math.PI;
    f.scale.setScalar(0.11 + Math.random() * 0.07);
  }

  onMelee(heavy) {
    this.meleeT = 1;
    this.meleeHeavy = heavy;
  }

  /** 조준 진행도 (0~1) — 저격 조준경 표시용 */
  get adsAmount() { return this.adsT; }

  update(dt, st) {
    const m = this.cur;
    if (!m) return;
    this.adsT = damp(this.adsT, st.ads ? 1 : 0, 14, dt);
    const e = ease(Math.min(1, this.adsT));

    this.swayX = damp(this.swayX, Math.max(-0.035, Math.min(0.035, -st.lookDX * 0.0004)), 9, dt);
    this.swayY = damp(this.swayY, Math.max(-0.03, Math.min(0.03, st.lookDY * 0.0004)), 9, dt);
    const swayK = 1 - e * 0.8;

    let bobX = 0, bobY = 0;
    if (st.onGround && st.speed > 0.5) {
      this.phase += dt * st.speed * 2.1;
      const amp = Math.min(1, st.speed / 5) * (1 - e * 0.85);
      bobX = Math.sin(this.phase) * 0.011 * amp;
      bobY = -Math.abs(Math.cos(this.phase)) * 0.012 * amp;
    }
    this.airY = damp(this.airY, st.onGround ? 0 : Math.max(-0.03, Math.min(0.03, -st.vy * 0.005)), 10, dt);

    this.kick *= Math.exp(-dt * 16);
    if (this.flashT > 0) {
      this.flashT -= dt;
      if (this.flashT <= 0) m.flash.visible = false;
    }
    this.sm.vmFlash.intensity = this.flashT > 0 ? 2.5 : 0;

    const draw = st.state === 'draw' ? 1 - ease(Math.max(0, Math.min(1, 1 - st.timer / st.drawTime))) : 0;
    const rel = st.state === 'reload' ? 1 - st.timer / st.reloadTime : 0;
    const dip = st.state === 'reload' ? Math.sin(Math.min(1, rel) * Math.PI) : 0;
    if (m.mag) {
      m.mag.position.copy(m.magBase);
      if (rel > 0.22 && rel < 0.62) m.mag.position.y -= 0.3;
      else if (rel > 0.62 && rel < 0.72) m.mag.position.y -= 0.3 * (1 - (rel - 0.62) / 0.1);
    }

    if (m.pump) m.pump.position.z = Math.min(0.06, this.kick * 0.05);
    let mx = 0, my = 0, mz = 0, mpz = 0;
    let tx = 0, ty = 0, tz = 0, trx = 0;
    if (m.throwKind) {
      // 핀 뽑기(prime): 손을 뒤·위로 젖혀 힘을 모음 → 던지기(throw): 앞으로 크게 휘두르고 손이 아래로 빠짐
      if (m.ring) m.ring.visible = st.state === 'ready' || st.state === 'draw';
      m.nade.visible = st.state !== 'throw' || 1 - st.timer / st.recoverTime < 0.12;
      if (st.state === 'prime') {
        const p = ease(Math.min(1, st.timer / 0.3));
        tx = 0.04 * p; ty = 0.07 * p; tz = 0.12 * p; trx = -0.7 * p;
      } else if (st.state === 'throw') {
        const q = 1 - Math.max(0, st.timer) / st.recoverTime;
        const sw = Math.min(1, q / 0.3);
        tx = 0.04 - 0.1 * sw; ty = 0.07 - 0.05 * sw - Math.max(0, q - 0.3) * 0.5; tz = 0.12 - 0.36 * sw; trx = -0.7 + 1.6 * sw;
      }
    }
    // 저격총 노리쇠 당기기: 쏜 직후 총을 살짝 기울이며 내렸다 올림
    if (st.bolt > 0) {
      const b = Math.sin((1 - st.bolt) * Math.PI);
      tz += b * 0.03; ty -= b * 0.025; mz += b * 0.28;
    }
    if (this.meleeT > 0) {
      this.meleeT = Math.max(0, this.meleeT - dt * (this.meleeHeavy ? 2.2 : 3.6));
      const p = 1 - this.meleeT;
      const s = Math.sin(p * Math.PI);
      if (this.meleeHeavy) { mx = -s * 0.5; mpz = -s * 0.14; }
      else { my = 0.9 - p * 1.8; mz = s * 0.6; mx = -s * 0.25; }
    }

    const kickK = 1 - e * 0.55;
    m.root.position.set(
      m.hip[0] + (m.ads[0] - m.hip[0]) * e + bobX + this.swayX * swayK + tx,
      m.hip[1] + (m.ads[1] - m.hip[1]) * e + bobY + this.swayY * swayK + this.airY - draw * 0.22 - dip * 0.07 + ty,
      m.hip[2] + (m.ads[2] - m.hip[2]) * e + this.kick * 0.055 * kickK + mpz + tz,
    );
    m.root.rotation.set(
      this.kick * 0.07 * kickK - draw * 0.7 - dip * 0.35 + this.swayY * 1.5 * swayK + mx + trx,
      this.swayX * 1.5 * swayK + my + m.hipRot[1] * (1 - e),
      dip * (st.kind === 'pistol' ? 0.3 : 0.75) + mz,
    );
    this.poseArms(m);
  }

  muzzleWorld(camera, out) {
    this.cur.muzzle.getWorldPosition(out);
    return out.applyMatrix4(camera.matrixWorld);
  }
}
