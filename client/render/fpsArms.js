// 1인칭 손 (public/assets/models/first_person_arms.glb, Sketchfab "First Person arms" by DJMaesen, CC BY).
// 어깨는 카메라 아래에 고정하고, 매 프레임 2관절 IK 로 손목을 총 손잡이·덮개에 붙인다.
// 손은 '손가락 방향 + 손바닥 방향' 두 축을 총에 맞춰 돌리고, 손가락은 손바닥 쪽으로 말아서 총을 쥔다.
// 손바닥 방향은 원본 자세에서 손가락이 살짝 굽은 쪽으로 구한다 (모델 축과 무관하게 동작).
// 뷰모델 씬 좌표 = 카메라 좌표 (원점에서 -Z 를 봄).
import * as THREE from 'three';
import { clone as skClone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { ASSETS } from './assets.js';
import { ik2, rotateWorld } from './soldierModel.js';

const ARM_LEN = 0.62; // 어깨~손목 (m)
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3();
const _m1 = new THREE.Matrix4(), _m2 = new THREE.Matrix4(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion();

export function hasFpsArms() { return !!ASSETS.gltf.arms; }

/** 손가락 방향(f)과 손바닥 방향(p)으로 정규 직교 기저 행렬 */
function basis(f, p, out) {
  const x = f.clone().normalize();
  const y = p.clone().sub(x.clone().multiplyScalar(p.dot(x))).normalize();
  const z = new THREE.Vector3().crossVectors(x, y);
  return out.makeBasis(x, y, z);
}

export function buildFpsArms() {
  const g = ASSETS.gltf.arms;
  const model = skClone(g.scene);
  const bones = {};
  model.traverse((o) => {
    if (o.isBone) bones[o.name.replace(/_\d+$/, '')] = o;
    if (o.isMesh) { o.frustumCulled = false; o.castShadow = false; }
  });
  model.updateMatrixWorld(true);
  const len = bones.R_arm.getWorldPosition(_a).distanceTo(bones.R_elbow.getWorldPosition(_b))
    + bones.R_elbow.getWorldPosition(_b).distanceTo(bones.R_wrist.getWorldPosition(_c));
  const root = new THREE.Group();
  const holder = new THREE.Group();
  holder.add(model);
  model.scale.multiplyScalar(ARM_LEN / len);
  holder.rotation.y = Math.PI; // 원본은 +Z 를 봄 → -Z
  root.add(holder);
  root.updateMatrixWorld(true);
  bones.chest.getWorldPosition(_a);
  holder.position.set(-_a.x, -0.34 - _a.y, -0.12 - _a.z);
  root.updateMatrixWorld(true);

  // 손마다: 손가락 마디, 엄지, 손목 기준 손가락·손바닥 방향(손목 로컬)
  const hand = {};
  for (const s of ['L', 'R']) {
    const wrist = bones[`${s}_wrist`];
    const fingers = ['point', 'middle', 'ring', 'pink'].map((f) => [1, 2, 3].map((i) => bones[`${s}_${f}${i}`]).filter(Boolean));
    const thumbs = [2, 3].map((i) => bones[`${s}_thumb${i}`]).filter(Boolean);
    wrist.getWorldPosition(_a);
    bones[`${s}_middle1`].getWorldPosition(_b);
    const fW = _b.clone().sub(_a).normalize();
    bones[`${s}_middle4`].getWorldPosition(_c);
    const pW = _c.clone().sub(_b);
    pW.sub(fW.clone().multiplyScalar(pW.dot(fW))).normalize(); // 손끝이 굽은 쪽 = 손바닥
    const inv = wrist.getWorldQuaternion(new THREE.Quaternion()).invert();
    hand[s] = { wrist, fingers, thumbs, fL: fW.applyQuaternion(inv), pL: pW.applyQuaternion(inv.clone()) };
  }
  const rest = new Map();
  model.traverse((o) => { if (o.isBone) rest.set(o, o.quaternion.clone()); });

  const pole = new THREE.Vector3(), fCur = new THREE.Vector3(), pCur = new THREE.Vector3(), axis = new THREE.Vector3();

  /** 손목을 돌려 손가락 방향 = fwdW, 손바닥 방향 = palmW */
  function orientHand(s, fwdW, palmW) {
    const h = hand[s];
    h.wrist.getWorldQuaternion(_q);
    fCur.copy(h.fL).applyQuaternion(_q);
    pCur.copy(h.pL).applyQuaternion(_q);
    basis(fCur, pCur, _m1);
    basis(fwdW, palmW, _m2);
    _q2.setFromRotationMatrix(_m2.multiply(_m1.invert())); // 현재 기저 → 원하는 기저
    _q.premultiply(_q2);
    const parentQ = h.wrist.parent.getWorldQuaternion(new THREE.Quaternion()).invert();
    h.wrist.quaternion.copy(parentQ.multiply(_q));
    h.wrist.updateMatrixWorld(true);
  }

  /** 손가락을 손바닥 쪽으로 말기 (마디마다 amount 라디안) */
  function curl(s, amount, thumbAmount) {
    const h = hand[s];
    h.wrist.getWorldQuaternion(_q);
    fCur.copy(h.fL).applyQuaternion(_q);
    pCur.copy(h.pL).applyQuaternion(_q);
    // 손가락 끝이 손바닥 쪽으로 가는 회전축 = f × p 의 반대 방향 (오른손 법칙: 축 a 로 +회전하면 f 가 a×f 쪽으로)
    axis.crossVectors(pCur, fCur).normalize(); // a × f = p 가 되도록 a = f × p … 를 아래에서 검사
    if (fCur.clone().applyAxisAngle(axis, 0.3).dot(pCur) < 0) axis.negate();
    for (const chain of h.fingers) chain.forEach((b, i) => rotateWorld(b, axis, amount * (i === 0 ? 0.8 : 1)));
    for (const b of h.thumbs) rotateWorld(b, axis, thumbAmount);
  }

  return {
    root,
    /**
     * @param {THREE.Vector3} tR 오른손목 목표 (뷰모델 씬 좌표) · tL 왼손목
     * @param {{fwd:THREE.Vector3, palm:THREE.Vector3}} oR 오른손 방향 · oL 왼손
     */
    pose(tR, tL, oR, oL, { curlR = 1.2, curlL = 0.9 } = {}) {
      for (const [b, q] of rest) b.quaternion.copy(q);
      root.updateMatrixWorld(true);
      ik2(bones.R_arm, bones.R_elbow, bones.R_wrist, tR, pole.set(0.6, -0.7, 0.2));
      ik2(bones.L_arm, bones.L_elbow, bones.L_wrist, tL, pole.set(-0.6, -0.75, 0.0));
      orientHand('R', oR.fwd, oR.palm);
      orientHand('L', oL.fwd, oL.palm);
      curl('R', curlR, 0.3);
      curl('L', curlL, 0.2);
    },
  };
}
