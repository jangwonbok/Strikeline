// 사실형 병사 (GLB 리그 + 애니메이션).
//  - soldier: public/assets/models/Soldier.glb (three.js 예제, Mixamo 리그 + Idle/Walk/Run)
//  - female : public/assets/models/female_specops.glb (Sketchfab "female specops", 자체 리그 + 걷기 1개)
// 걷기·뛰기는 애니메이션, 총을 든 팔은 2관절 IK 로 총 손잡이·덮개에 손을 붙이고, 앉기는 엉덩이를 내리고 다리 IK 로 발을 땅에 고정.
// 뼈 이름이 모델마다 달라서 공통 이름(Hips, LeftArm …)으로 바꿔 쓰고, 뼈 회전은 월드 축 기준으로 줘서 리그 축 차이를 없앤다.
// 반환 형식은 절차적 병사(models.buildSoldier)와 같아서 SoldierView·로비·초상화가 그대로 쓴다.
import * as THREE from 'three';
import { clone as skClone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { ASSETS } from './assets.js';

// 팀 색 (병사 모델 전체에 곱함): 회색 계열이면 멀리서 구분이 안 돼 확실한 붉은/푸른 계열로
// red/blue = 절대 팀 색(로비·결과 화면), enemy/ally = 경기 중 나 기준 상대 색 (적 빨강, 아군 초록)
const TEAM_TINT = { red: '#8c463c', blue: '#466a96', none: '#8a8a70', enemy: '#6e6a60', ally: '#4a7a5e' };
const TEAM_BAND = { red: '#ff3b2f', blue: '#2f8cff', none: '#9be36b', enemy: '#ff3b2f', ally: '#4cf0a8' };
/** 질감 캐릭터용 팀 색조 (곱하기). 레드는 따뜻하게, 블루는 차갑게 */
const TEAM_HUE = { red: new THREE.Color(1.22, 0.78, 0.72), blue: new THREE.Color(0.74, 0.88, 1.25),
  enemy: new THREE.Color(1, 1, 1), ally: new THREE.Color(0.86, 1.06, 0.92) };

// 경기 중 식별 강조 (opts.rel = 'enemy' | 'ally')
//  - 윤곽 빛(림 라이트): 몸 가장자리가 팀 색으로 빛나 그늘·어두운 배경에서도 실루엣이 보임
//  - 외곽선(적만): 뼈대를 공유하는 뒷면 복제 메시를 화면 두께 일정하게 부풀려 그림 → 멀리서도 1~2px 빨간 테두리
const RIM = { enemy: { color: new THREE.Color('#ff3a24'), k: 0.15, pow: 4 }, ally: { color: new THREE.Color('#3cf0a0'), k: 0.45, pow: 3.0 } };
function addRim(m, rel) {
  const r = RIM[rel];
  if (!r) return;
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uRimColor = { value: r.color };
    sh.uniforms.uRimK = { value: r.k };
    sh.uniforms.uRimPow = { value: r.pow };
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 uRimColor; uniform float uRimK; uniform float uRimPow;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        { float f = 1.0 - clamp(dot(normalize(normal), normalize(vViewPosition)), 0.0, 1.0);
          totalEmissiveRadiance += uRimColor * uRimK * pow(f, uRimPow); }`);
  };
  m.customProgramCacheKey = () => 'rim-' + rel;
}
let OUTLINE_MAT = null;
function outlineMat() {
  if (OUTLINE_MAT) return OUTLINE_MAT;
  const m = new THREE.MeshBasicMaterial({ color: '#ff2a1a', side: THREE.BackSide, fog: false, transparent: true, opacity: 0.35, depthWrite: false });
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
      { vec3 vn = normalize(normalMatrix * objectNormal);
        float w = max(0.004, -mvPosition.z * 0.0011); // 화면에서 두께가 거의 일정 (약 1px, 가까우면 4mm)
        mvPosition.xyz += vn * w;
        gl_Position = projectionMatrix * mvPosition;
        // 깊이만 40cm 뒤로 밀어, 몸 앞에서는 몸에 가려지고 실루엣 바깥(배경)에서만 보이게 (팔·몸통 사이 선 제거)
        vec4 back = projectionMatrix * vec4(mvPosition.xy, mvPosition.z - 0.4, 1.0);
        gl_Position.z = back.z / back.w * gl_Position.w; }`);
  };
  m.customProgramCacheKey = () => 'iff-outline';
  m.userData.keep = true;
  return (OUTLINE_MAT = m);
}
const VISOR = ['#ff5a4e', '#ffc94a', '#2fe0d0', '#4ea2ff'];

/** 모델별 설정: 뼈 이름(공통 → 원본), 애니메이션 이름, 키, 정면 보정, 팀 색 입히기 */
const SOURCES = {
  soldier: {
    gltf: 'soldier', height: 1.78, yaw: 0, tint: true,
    bones: null, // mixamorig 접두사만 떼면 공통 이름
    clips: { Idle: 'Idle', Walk: 'Walk', Run: 'Run' },
    armTrack: /(Arm|Hand|Shoulder)/,
  },
  // Meshy 캐릭터 (아래 MESHY 에서 생성): Mixamo 뼈대라 병사와 같은 방식. 질감을 살리고 팀은 완장으로 구분
  female: {
    gltf: 'female', height: 1.7, yaw: Math.PI, tint: false,
    bones: {
      Hips: 'hip_01', Spine: 'spine_012', Spine1: 'chest_013', Neck: 'neck_067', Head: 'head_068',
      LeftUpLeg: 'L_leg_02', LeftLeg: 'L_knee_03', LeftFoot: 'L_ankle_04',
      RightUpLeg: 'R_leg_07', RightLeg: 'R_knee_08', RightFoot: 'R_ankle_09',
      LeftShoulder: 'L_shoulder_020', LeftArm: 'L_arm_021', LeftForeArm: 'L_elbow_022', LeftHand: 'L_wrist_023',
      RightShoulder: 'R_shoulder_043', RightArm: 'R_arm_044', RightForeArm: 'R_elbow_045', RightHand: 'R_wrist_046',
    },
    clips: { Walk: 'tpose walk' },
    // 팔·손가락은 IK 가 맡고, 몸 전체 이동(root motion)은 게임이 맡는다
    armTrack: /(shoulder|_arm_|elbow|wrist|thumb|point|middle|ring|pink|Joint_3|^root\.)/,
    fingers: true,
  },
};

/** Meshy 내보내기(GLB · Mixamo 뼈대 · 모든 동작 · 단일 파일) 캐릭터: 이름 → 키(m). 원본 정면이 +Z 라 180° 돌린다 */
const MESHY = { raven: 1.8, tide: 1.8, bruiser: 1.85, nova: 1.78 };
for (const [id, height] of Object.entries(MESHY)) {
  SOURCES[id] = {
    gltf: id, height, yaw: Math.PI, tint: false, bones: null,
    shade: 0.62, // 게임 조명(반구광+환경광)이 밝아 원화보다 하얗게 떠서 질감 색을 낮춤
    clips: { Idle: 'Idle', Walk: 'Walking', Run: 'Running' },
    armTrack: /(Arm|Hand|Shoulder)/,
  };
}

const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _t = new THREE.Vector3();
const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _v = new THREE.Vector3(), _w = new THREE.Vector3();

/** bone 의 월드 방향 from→to 를 from→target 으로 돌리기 (월드 회전 → 로컬 쿼터니언) */
export function aimBone(bone, fromW, toW, targetW) {
  _v.subVectors(toW, fromW).normalize();
  _w.subVectors(targetW, fromW).normalize();
  if (_v.lengthSq() < 1e-8 || _w.lengthSq() < 1e-8) return;
  _q.setFromUnitVectors(_v, _w);
  bone.getWorldQuaternion(_q2);
  _q2.premultiply(_q);
  const parentQ = bone.parent.getWorldQuaternion(new THREE.Quaternion()).invert();
  bone.quaternion.copy(parentQ.multiply(_q2));
  bone.updateMatrixWorld(true);
}

/** 월드 축 axisW 둘레로 angle 만큼 뼈를 돌린다 (리그마다 다른 로컬 축과 무관) */
export function rotateWorld(bone, axisW, angle) {
  _q.setFromAxisAngle(axisW, angle);
  bone.getWorldQuaternion(_q2);
  _q2.premultiply(_q);
  const parentQ = bone.parent.getWorldQuaternion(new THREE.Quaternion()).invert();
  bone.quaternion.copy(parentQ.multiply(_q2));
  bone.updateMatrixWorld(true);
}

/** 2관절 IK: upper→lower→end 가 target 에 닿도록. pole = 팔꿈치(무릎)가 향할 월드 위치 */
export function ik2(upper, lower, end, target, pole) {
  upper.getWorldPosition(_a); lower.getWorldPosition(_b); end.getWorldPosition(_c);
  const la = _a.distanceTo(_b), lb = _b.distanceTo(_c);
  _t.copy(target);
  const d = Math.min(_a.distanceTo(_t), la + lb - 1e-4);
  const x = (la * la - lb * lb + d * d) / (2 * d);
  const h = Math.sqrt(Math.max(0, la * la - x * x));
  const dir = _t.clone().sub(_a).normalize();
  const pv = pole.clone().sub(_a);
  pv.sub(dir.clone().multiplyScalar(pv.dot(dir))).normalize();
  const elbow = _a.clone().add(dir.multiplyScalar(x)).add(pv.multiplyScalar(h));
  aimBone(upper, _a, _b, elbow);
  lower.getWorldPosition(_b); end.getWorldPosition(_c);
  aimBone(lower, _b, _c, target);
}

const BASE = {};
function baseInfo(kind) {
  if (!BASE[kind]) {
    const src = SOURCES[kind];
    const g = ASSETS.gltf[src.gltf];
    const bb = new THREE.Box3().setFromObject(g.scene);
    const h = bb.max.y - bb.min.y;
    BASE[kind] = { scale: src.height / h, yOff: -bb.min.y };
  }
  return BASE[kind];
}

/** 걷기 클립 정리: 팔·손가락·몸 이동 트랙 제거, 엉덩이 위치는 높이만 남김 */
const CLIP_CACHE = new Map();
function cleanClip(kind, clip, hipsName) {
  const key = `${kind}:${clip.name}`;
  if (CLIP_CACHE.has(key)) return CLIP_CACHE.get(key);
  const src = SOURCES[kind];
  const cc = clip.clone();
  cc.tracks = cc.tracks.filter((t) => !src.armTrack.test(t.name));
  for (const t of cc.tracks) {
    if (hipsName && t.name === `${hipsName}.position`) {
      const v = t.values;
      for (let i = 0; i < v.length; i += 3) { v[i] = v[0]; v[i + 2] = v[2]; }
    }
  }
  CLIP_CACHE.set(key, cc);
  return cc;
}

export function hasSoldierModel() { return !!ASSETS.gltf.soldier; }
export function hasFemaleModel() { return !!ASSETS.gltf.female; }

/**
 * @param {'red'|'blue'|'none'} team
 * @param {number} charId
 * @param {'soldier'|'female'} kind
 */
export function buildSoldierGLB(team = 'red', charId = 0, kind = 'soldier', opts = {}) {
  if (!SOURCES[kind] || !ASSETS.gltf[SOURCES[kind].gltf]) kind = 'soldier';
  const src = SOURCES[kind];
  const rel = opts.rel === 'enemy' || opts.rel === 'ally' ? opts.rel : null;
  const key = rel || (TEAM_TINT[team] ? team : 'none');
  const g = ASSETS.gltf[src.gltf];
  const outlines = [];
  const info = baseInfo(kind);
  const model = skClone(g.scene);
  const raw = {};
  model.traverse((o) => {
    if (o.isBone) raw[o.name.replace('mixamorig:', '').replace('mixamorig', '')] = o;
    if (o.isMesh) {
      o.castShadow = true;
      o.frustumCulled = false;
      const m = o.material.clone();
      if (src.shade) m.color.multiplyScalar(src.shade);
      // 질감을 살리는 캐릭터(Meshy·세라)도 멀리서 팀이 보이게 살짝 물들임 (개인전은 그대로)
      if (opts.iff && !src.tint && TEAM_HUE[key]) m.color.multiply(TEAM_HUE[key]);
      if (src.tint) {
        if (/Visor/i.test(m.name)) { m.color.set(VISOR[charId] || VISOR[0]); m.emissive = new THREE.Color(VISOR[charId] || VISOR[0]); m.emissiveIntensity = 0.25; }
        else m.color.set(TEAM_TINT[key]);
      }
      if (rel) addRim(m, rel);
      o.material = m;
      if (rel === 'enemy' && o.isSkinnedMesh) outlines.push(o);
    }
  });
  for (const o of outlines) {
    const ol = new THREE.SkinnedMesh(o.geometry, outlineMat());
    ol.bind(o.skeleton, o.bindMatrix);
    ol.frustumCulled = false;
    ol.castShadow = false;
    ol.name = 'iff-outline';
    o.parent.add(ol);
    ol.position.copy(o.position); ol.quaternion.copy(o.quaternion); ol.scale.copy(o.scale);
  }
  const bones = {};
  if (src.bones) for (const [k, n] of Object.entries(src.bones)) bones[k] = raw[n];
  else Object.assign(bones, raw);

  // 몸을 키에 맞추고 발을 바닥(y=0)에, 정면을 -Z 로
  const holder = new THREE.Group();
  holder.add(model);
  model.scale.setScalar(info.scale);
  model.position.y = info.yOff * info.scale;
  holder.rotation.y = src.yaw;

  const root = new THREE.Group();
  const fall = new THREE.Group();
  root.add(fall);
  fall.add(holder);

  // 손가락 살짝 말기 (총을 쥔 모양). 손가락 첫 마디부터 끝까지 손바닥 쪽으로
  if (src.fingers) {
    model.updateMatrixWorld(true);
    for (const side of ['L', 'R']) {
      for (const f of ['point', 'middle', 'ring', 'pink']) {
        for (let i = 1; i <= 3; i++) {
          const b = Object.values(raw).find((o) => o.name.startsWith(`${side}_${f}${i}_`));
          if (b) b.userData.curl = (side === 'L' ? 1 : -1) * (i === 1 ? 0.9 : 1.1);
        }
      }
    }
  }

  // 팀 완장: 양팔 위쪽에 넓고 스스로 빛나게 (그늘에서도, 멀리서도 팀 색이 보이도록)
  const bandMat = new THREE.MeshStandardMaterial({ color: TEAM_BAND[key], emissive: TEAM_BAND[key], emissiveIntensity: 1.4, roughness: 0.5, side: THREE.DoubleSide });
  for (const [arm, fore] of [[bones.LeftArm, bones.LeftForeArm], [bones.RightArm, bones.RightForeArm]]) {
    if (!arm || !fore) continue;
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.16, 14, 1, true), bandMat);
    const dir = fore.position.clone();
    const len = dir.length();
    band.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    band.position.copy(dir.multiplyScalar(len * 0.3));
    model.updateMatrixWorld(true);
    const ws = arm.getWorldScale(new THREE.Vector3()).x;
    band.scale.setScalar(1 / ws);
    if (kind === 'female') band.scale.multiplyScalar(0.82);
    arm.add(band);
  }

  // 가슴·등 식별 패치: 팀 색으로 빛나는 띠. 앞(적이 마주 볼 때)과 뒤(아군을 따라갈 때) 모두 보이게.
  // 몸 두께가 모델마다 달라서, 가슴 뼈 높이에서 앞뒤로 광선을 쏴 실제 겉면 위치를 찾아 붙인다.
  const chest = bones.Spine2 || bones.Spine1;
  if (opts.iff && chest && key !== 'none') {
    // (rel 이 있으면 key 는 enemy/ally → 상대 색)
    root.updateMatrixWorld(true);
    const cp = chest.getWorldPosition(new THREE.Vector3());
    cp.y += 0.04;
    const ray = new THREE.Raycaster();
    const meshes = [];
    model.traverse((o) => { if (o.isMesh) meshes.push(o); });
    const patchMat = new THREE.MeshStandardMaterial({ color: TEAM_BAND[key], emissive: TEAM_BAND[key], emissiveIntensity: 1.6, roughness: 0.6 });
    for (const dz of [1, -1]) { // +Z = 등, -Z = 가슴 (캐릭터 정면이 -Z)
      ray.set(cp.clone().setZ(cp.z + dz * 0.6), new THREE.Vector3(0, 0, -dz));
      const hit = ray.intersectObjects(meshes, false)[0];
      const z = hit ? hit.point.z + dz * 0.012 : cp.z + dz * 0.16;
      const patch = new THREE.Mesh(new THREE.PlaneGeometry(0.17, 0.06), patchMat);
      patch.position.set(cp.x, cp.y, z);
      patch.rotation.y = dz > 0 ? 0 : Math.PI; // 바깥을 보게
      root.add(patch);
      root.updateMatrixWorld(true);
      chest.attach(patch); // 뼈를 따라 움직이도록 (월드 위치 유지)
    }
  }

  // 애니메이션
  const mixer = new THREE.AnimationMixer(model);
  const hipsName = bones.Hips?.name;
  const hipsBase = bones.Hips ? bones.Hips.position.clone() : null;
  const hipsTrack = g.animations.some((a) => a.tracks.some((t) => t.name === `${hipsName}.position`));
  const spineBase = bones.Spine1 ? bones.Spine1.quaternion.clone() : null;
  const headBase = bones.Head ? bones.Head.quaternion.clone() : null;
  const actions = {};
  for (const [n, clipName] of Object.entries(src.clips)) {
    const c = g.animations.find((a) => a.name === clipName);
    if (!c) continue;
    const a = mixer.clipAction(cleanClip(kind, c, hipsName));
    a.play();
    a.setEffectiveWeight(n === 'Idle' ? 1 : 0);
    actions[n] = a;
  }
  // 뛰기 동작이 없으면 걷기를 빠르게
  const runFromWalk = !actions.Run && !!actions.Walk;

  // 총 마운트: 캐릭터 기준(가슴 앞)에 두고, 조준 각도(pitch)로 어깨를 중심으로 돌린다
  const shoulderY = src.height * 0.8;
  const aimPivot = new THREE.Group();
  aimPivot.position.set(0, shoulderY, 0);
  fall.add(aimPivot);
  const gunMount = new THREE.Group();
  gunMount.position.set(0.1, -0.12, -0.3);
  aimPivot.add(gunMount);
  const gripR = new THREE.Object3D();
  const gripL = new THREE.Object3D();
  gunMount.add(gripR, gripL);

  const dummy = () => new THREE.Group();
  const s = {
    root, fall, legs: dummy(), legL: dummy(), legR: dummy(), upper: dummy(), head: dummy(), arms: dummy(),
    gunMount, team, charId, kind, skinned: true, mixer, actions, bones, aimPivot, model,
    w: { Idle: 1, Walk: 0, Run: 0 },
    setForeZ(z) { gripL.position.set(-0.005, -0.03, z); },
  };
  gripR.position.set(0.0, -0.06, 0.03);
  gripL.position.set(-0.005, -0.03, -0.3);

  const poleR = new THREE.Vector3(), poleL = new THREE.Vector3(), tR = new THREE.Vector3(), tL = new THREE.Vector3();
  const footL = new THREE.Vector3(), footR = new THREE.Vector3(), kneeP = new THREE.Vector3();
  const right = new THREE.Vector3(), hipW = new THREE.Vector3(), palm = new THREE.Vector3();
  const curlBones = [];
  model.traverse((o) => { if (o.isBone && o.userData.curl) curlBones.push(o); });
  const curlBase = curlBones.map((b) => b.quaternion.clone());

  /**
   * 매 프레임 자세 적용.
   * speed: 수평 속도(m/s), crouch: 0~1, pitch: 조준 상하(라디안, 위 +), alive
   */
  s.animate = (dt, { speed = 0, crouch = 0, pitch = 0, alive = true } = {}) => {
    const run = alive ? Math.min(1, Math.max(0, (speed - 3.2) / 1.4)) : 0;
    const walk = alive ? Math.min(1, speed / 1.2) * (1 - run) : 0;
    const target = runFromWalk
      ? { Idle: 1 - Math.min(1, walk + run), Walk: Math.min(1, walk + run), Run: 0 }
      : { Idle: 1 - Math.max(walk, run), Walk: walk, Run: run };
    for (const n in actions) {
      s.w[n] += (target[n] - s.w[n]) * Math.min(1, dt * 10 || 1);
      actions[n].setEffectiveWeight(s.w[n]);
    }
    if (actions.Walk) actions.Walk.timeScale = Math.max(0.6, speed / (runFromWalk ? 1.6 : 2.2));
    if (!hipsTrack && bones.Hips) bones.Hips.position.copy(hipsBase);
    if (spineBase) bones.Spine1.quaternion.copy(spineBase);
    if (headBase) bones.Head.quaternion.copy(headBase);
    // 걷기만 있는 모델은 서 있을 때 기본(리그) 자세로 돌아가야 해서, 가중치가 작으면 다리 회전을 직접 복원
    mixer.update(dt);
    if (runFromWalk && s.w.Walk < 0.999) {
      // (가중치 합이 1 미만이면 mixer 가 나머지를 원래 자세로 섞어 준다)
    }

    const B = bones;
    root.updateMatrixWorld(true);
    root.localToWorld(right.set(1, 0, 0)).sub(root.getWorldPosition(_a)).normalize();

    // 앉기: 엉덩이를 (월드 기준) 내리고 발은 원래 자리 유지
    if (crouch > 0.01 && B.LeftUpLeg && B.LeftFoot) {
      B.LeftFoot.getWorldPosition(footL);
      B.RightFoot.getWorldPosition(footR);
      B.Hips.getWorldPosition(hipW);
      hipW.y -= 0.5 * crouch;
      B.Hips.position.copy(B.Hips.parent.worldToLocal(hipW));
      B.Hips.updateMatrixWorld(true);
      root.localToWorld(kneeP.set(0, 0.6, -1.5));
      ik2(B.LeftUpLeg, B.LeftLeg, B.LeftFoot, footL, kneeP);
      ik2(B.RightUpLeg, B.RightLeg, B.RightFoot, footR, kneeP);
    }

    // 조준: 상체를 약간 숙이고/세우고, 총 피벗을 어깨 높이로
    if (B.Spine1) rotateWorld(B.Spine1, right, pitch * 0.25 - 0.05); // +축 회전 = 고개·상체를 듦
    const hipsDrop = crouch * 0.5;
    aimPivot.position.y = shoulderY - hipsDrop;
    aimPivot.rotation.x = alive ? pitch : 0;
    aimPivot.updateMatrixWorld(true);

    if (alive && B.RightArm && B.LeftArm) {
      gripR.getWorldPosition(tR);
      gripL.getWorldPosition(tL);
      root.localToWorld(poleR.set(0.6, 0.6 - hipsDrop, 0.4));
      root.localToWorld(poleL.set(-0.5, 0.5 - hipsDrop, -0.1));
      ik2(B.RightArm, B.RightForeArm, B.RightHand, tR, poleR);
      ik2(B.LeftArm, B.LeftForeArm, B.LeftHand, tL, poleL);
      if (B.Head) rotateWorld(B.Head, right, pitch * 0.4);
      // 손가락: 손등 방향 축으로 말아서 총을 쥔다
      for (let i = 0; i < curlBones.length; i++) {
        const b = curlBones[i];
        b.quaternion.copy(curlBase[i]);
        b.updateMatrixWorld(true);
        // 손가락 뼈 방향과 캐릭터 위쪽의 외적 = 말리는 축
        b.getWorldPosition(_a);
        b.children[0]?.getWorldPosition(_b);
        if (!b.children[0]) continue;
        palm.subVectors(_b, _a).normalize().cross(_c.set(0, 1, 0)).normalize();
        if (palm.lengthSq() < 0.5) continue;
        rotateWorld(b, palm, -Math.abs(b.userData.curl));
      }
    }
  };
  s.animate(0);
  return s;
}
