// 다른 플레이어(봇) 3인칭 표시: 이동·앉기·상체 조준·걷기 애니메이션·쓰러짐·총구 화염
import * as THREE from 'three';
import { buildSoldier, buildGun } from './models.js';
import { crouchScale } from '../../shared/hitbox.js';
import { flashTexture } from './textures.js';

let FLASH_TEX = null;

export class SoldierView {
  constructor(scene, p) {
    this.p = p;
    this.s = buildSoldier(p.team || 'none', p.charId, { iff: true });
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
    if (this.gunId === id) return;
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
    const s = this.s;
    this.setGun(weaponId);
    s.root.position.copy(pos);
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
