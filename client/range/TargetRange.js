// 훈련장 표적(마네킹) 표시 — 상태는 Match 의 'dummy' 플레이어가 가진다.
import * as THREE from 'three';
import { crouchScale } from '../../shared/hitbox.js';
import { ringTexture } from '../render/textures.js';

export function buildDummy() {
  const body = new THREE.MeshStandardMaterial({ color: '#e07a2f', roughness: 0.7 });
  const dark = new THREE.MeshStandardMaterial({ color: '#2f3338', roughness: 0.8 });
  const ring = new THREE.MeshStandardMaterial({ map: ringTexture(), roughness: 0.8 });

  const yawG = new THREE.Group();
  const fall = new THREE.Group();
  const scale = new THREE.Group();
  yawG.add(fall);
  fall.add(scale);
  const add = (geo, mat, x, y, z) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.castShadow = true;
    scale.add(m);
    return m;
  };
  add(new THREE.BoxGeometry(0.15, 0.84, 0.2), dark, -0.1, 0.43, 0);
  add(new THREE.BoxGeometry(0.15, 0.84, 0.2), dark, 0.1, 0.43, 0);
  add(new THREE.BoxGeometry(0.5, 0.6, 0.3), body, 0, 1.16, 0);
  add(new THREE.BoxGeometry(0.12, 0.5, 0.14), body, -0.31, 1.16, 0);
  add(new THREE.BoxGeometry(0.12, 0.5, 0.14), body, 0.31, 1.16, 0);
  add(new THREE.SphereGeometry(0.15, 16, 12), body, 0, 1.58, 0);
  add(new THREE.BoxGeometry(0.22, 0.05, 0.02), dark, 0, 1.6, -0.14);
  const plate = add(new THREE.PlaneGeometry(0.34, 0.34), ring, 0, 1.18, -0.152);
  plate.rotation.y = Math.PI;
  plate.castShadow = false;
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 0.05, 20), dark);
  base.position.y = 0.025;
  base.receiveShadow = true;
  yawG.add(base);
  return { root: yawG, fall, scale, body };
}

export class DummyView {
  constructor(scene, p) {
    this.p = p;
    this.v = buildDummy();
    scene.add(this.v.root);
    this.fallT = 0;
    this.flashT = 0;
  }

  hit() { this.flashT = 0.08; }

  update(dt, pos) {
    const p = this.p, v = this.v;
    v.root.position.copy(pos);
    v.root.rotation.y = p.yaw;
    v.scale.scale.y = crouchScale(p.crouch);
    this.fallT += ((p.alive ? 0 : 1) - this.fallT) * Math.min(1, dt * (p.alive ? 6 : 14));
    v.fall.rotation.x = this.fallT * (Math.PI / 2) * 0.97;
    this.flashT = Math.max(0, this.flashT - dt);
    const em = this.flashT > 0 ? 0.6 : 0;
    v.body.emissive.setRGB(em, em, em);
  }
}
