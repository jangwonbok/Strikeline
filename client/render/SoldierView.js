// 다른 플레이어(봇) 3인칭 표시: 이동·앉기·상체 조준·걷기 애니메이션·쓰러짐·총구 화염
import * as THREE from 'three';
import { buildSoldier, buildGun } from './models.js';
import { WEAPONS } from '../../shared/weapons.js';
import { crouchScale } from '../../shared/hitbox.js';
import { flashTexture } from './textures.js';

let FLASH_TEX = null;

// 부활 무적 보호막: 몸을 감싼 청록 막이 가장자리만 빛나며 반짝임 (모든 무적 병사가 같은 재질 공유)
let SHIELD_MAT = null;
function shieldMat() {
  if (SHIELD_MAT) return SHIELD_MAT;
  SHIELD_MAT = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 } },
    vertexShader: `varying vec3 vN; varying vec3 vV; varying float vY;
      void main() { vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); vY = position.y;
        gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform float uTime; varying vec3 vN; varying vec3 vV; varying float vY;
      void main() { float f = pow(1.0 - abs(dot(vN, vV)), 2.2);
        float scan = 0.5 + 0.5 * sin(vY * 18.0 - uTime * 9.0);
        float pulse = 0.65 + 0.35 * sin(uTime * 10.0);
        gl_FragColor = vec4(vec3(0.25, 0.85, 1.0) * (f * 1.6 + scan * 0.08) * pulse, 1.0); }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  SHIELD_MAT.userData.keep = true;
  return SHIELD_MAT;
}
export function tickShield(t) { if (SHIELD_MAT) SHIELD_MAT.uniforms.uTime.value = t; }

export class SoldierView {
  /** rel: 나 기준 'enemy' | 'ally' — 적은 빨간 윤곽 빛 + 외곽선, 아군은 옅은 초록 윤곽 빛 */
  constructor(scene, p, rel = 'enemy') {
    this.p = p;
    this.s = buildSoldier(p.team || 'none', p.charId, { iff: true, rel });
    this.outlines = [];
    this.s.root.traverse((o) => { if (o.name === 'iff-outline') this.outlines.push(o); });
    this.wasAlive = true;
    this.shield = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), shieldMat());
    this.shield.scale.set(0.55, 1.08, 0.55);
    this.shield.position.y = 0.95;
    this.shield.visible = false;
    this.s.root.add(this.shield);
    scene.add(this.s.root);
    this.guns = {};
    this.gunId = null;
    this.phase = Math.random() * 6;
    this.fallT = 0;
    this.flashT = 0;
    FLASH_TEX ||= flashTexture();
    this.flash = new THREE.Sprite(new THREE.SpriteMaterial({ map: FLASH_TEX, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
    this.flash.scale.setScalar(0.4);
    this.flash.visible = false;
    this._v = new THREE.Vector3();
  }

  setGun(id) {
    if (this.gunId === id || !WEAPONS[id]) return; // 투척 무기는 3인칭 총 모델 없음
    if (this.gunId) this.guns[this.gunId].root.visible = false;
    if (!this.guns[id]) {
      const g = buildGun(id);
      this.s.gunMount.add(g.root);
      this.guns[id] = g;
    }
    const g = this.guns[id];
    g.root.visible = true;
    g.muzzle.add(this.flash);
    this.s.setForeZ?.(g.foreZ);
    this.gunId = id;
  }

  onShot() {
    this.flashT = 0.05;
    this.flash.visible = true;
    this.flash.material.rotation = Math.random() * Math.PI;
  }

  muzzleWorld(out) {
    const g = this.guns[this.gunId];
    if (!g) return out.set(this.p.x, this.p.y + 1.3, this.p.z);
    return g.muzzle.getWorldPosition(out);
  }

  /** pos: 보간된 위치, yaw/pitch: 보간된 시점 */
  update(dt, pos, yaw, pitch, crouch, speed, alive, weaponId) {
    if (alive !== this.wasAlive) { this.wasAlive = alive; for (const o of this.outlines) o.visible = alive; } // 쓰러진 적은 외곽선 끔
    const s = this.s;
    this.setGun(weaponId);
    s.root.position.copy(pos);
    const prot = alive && this.p.protectT > 0;
    this.shield.visible = prot;
    if (prot) this.shield.scale.y = 1.08 * (1 - 0.34 * crouch);
    if (alive) s.root.rotation.y = yaw;

    if (s.skinned) {
      s.animate(dt, { speed, crouch, pitch, alive });
      this.fallT += ((alive ? 0 : 1) - this.fallT) * Math.min(1, dt * (alive ? 20 : 7));
      s.fall.rotation.x = this.fallT * Math.PI * 0.48;
      s.fall.position.y = -this.fallT * 0.1;
      if (this.flashT > 0) { this.flashT -= dt; if (this.flashT <= 0) this.flash.visible = false; }
      return;
    }
    // 앉기: 다리를 줄이고 상체를 내림
    const k = crouchScale(crouch);
    const legK = (0.86 - (1.75 - 1.75 * k)) / 0.86;
    s.legs.scale.y = legK;
    s.upper.position.y = 0.86 * legK;

    // 걷기
    if (alive && speed > 0.3) this.phase += dt * speed * 2.2;
    const sw = alive ? Math.sin(this.phase) * Math.min(1, speed / 4) * 0.6 : 0;
    s.legL.rotation.x = sw;
    s.legR.rotation.x = -sw;
    s.upper.rotation.y = alive ? Math.sin(this.phase) * 0.05 * Math.min(1, speed / 4) : 0;

    // 상체로 위아래 조준
    s.upper.rotation.x = pitch * 0.45;
    s.head.rotation.x = pitch * 0.35;
    s.arms.rotation.x = pitch * 0.3;

    // 쓰러짐 (뒤로)
    this.fallT += ((alive ? 0 : 1) - this.fallT) * Math.min(1, dt * (alive ? 20 : 7));
    s.fall.rotation.x = this.fallT * Math.PI * 0.48;
    s.fall.position.y = -this.fallT * 0.1;

    if (this.flashT > 0) {
      this.flashT -= dt;
      if (this.flashT <= 0) this.flash.visible = false;
    }
  }

  remove() {
    this.s.root.removeFromParent();
  }
}
