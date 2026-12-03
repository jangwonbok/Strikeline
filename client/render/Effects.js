// 월드 이펙트: 예광탄 궤적, 탄흔, 불꽃/피격 파티클
import * as THREE from 'three';
import { decalTexture } from './textures.js';

// ── 예광탄 ──
// 카메라를 향하는 짧은 빛 조각. 가운데 흰 심지 + 주황 번짐, 가장자리는 부드럽고 머리가 가장 밝다.
// 실제 FPS 처럼 짧고 빠르게: 1m 남짓한 조각이 총알 속도로 날아가 맞는 순간 바로 사라진다 (남는 잔상 없음).
// 가까운 거리는 한두 프레임만 보이고, 먼 거리일수록 날아가는 게 눈에 들어온다.
// 모든 예광탄을 버퍼 하나에 담아 한 번에 그린다.
const TRACER_MAX = 48;
const TRACER_SPEED = 950;   // m/s (실제 소총탄 수준 — 잔상처럼 늘어지지 않게)
const TRACER_LEN = 1.3;     // 보이는 빛 조각 길이 (m)
const TRACER_WIDTH = 0.018; // 반폭 (m). 멀리서도 1~2픽셀은 보이게 셰이더에서 최소 굵기 보정
const TRACER_LIFE = 0.12;   // 최대 표시 시간 (s) — 아무리 멀어도 이 이상 남지 않음
const SKIP_MINE = 3.0;      // 내 총: 총구 앞 이만큼은 그리지 않음 (화면 앞을 가리지 않게)
const SKIP_OTHER = 0.4;

const TRACER_VERT = /* glsl */`
attribute vec3 aStart;
attribute vec3 aEnd;
attribute vec2 aCorner;   // x: 꼬리 0 → 머리 1, y: 옆 -1 ~ 1
attribute float aAlpha;
varying vec2 vC;
varying float vA;
uniform float uWidth;
void main() {
  vec3 dir = aEnd - aStart;
  float len = max(length(dir), 1e-4);
  dir /= len;
  vec3 p = mix(aStart, aEnd, aCorner.x);
  vec3 toCam = normalize(cameraPosition - p);
  vec3 side = normalize(cross(dir, toCam) + vec3(1e-5, 0.0, 0.0));
  float dCam = length(cameraPosition - p);
  float w = max(uWidth, dCam * 0.002) * mix(0.45, 1.0, aCorner.x); // 꼬리로 갈수록 가늘게 (화면에서 최소 2~3px)
  p += side * aCorner.y * w;
  vC = aCorner;
  vA = aAlpha;
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}`;

const TRACER_FRAG = /* glsl */`
varying vec2 vC;
varying float vA;
uniform vec3 uCore;
uniform vec3 uGlow;
uniform float uIntensity;
void main() {
  if (vA <= 0.0) discard;
  float across = 1.0 - abs(vC.y);                 // 가장자리 0 → 가운데 1
  float core = smoothstep(0.55, 1.0, across);     // 흰 심지
  float glow = across * across;                   // 부드러운 번짐
  float along = pow(vC.x, 1.7);                   // 꼬리 옅게 → 머리 진하게
  float tip = smoothstep(0.86, 1.0, vC.x);        // 머리 끝이 가장 뜨거움
  // 빛이라 주변보다 밝아야 한다 (HDR 값 → 톤매핑 뒤 흰 심지 + 주황 번짐)
  vec3 col = mix(uGlow, uCore, core) * (0.75 + tip * 0.9) * uIntensity;
  float a = (glow * 0.5 + core * 0.85) * along * vA;
  gl_FragColor = vec4(col * a, a);
}`;

export class Effects {
  constructor(scene) {
    this.scene = scene;

    // 예광탄: 예광탄마다 사각형 하나(꼭짓점 4개). 위치·밝기는 매 프레임 속성으로 갱신
    const TN = TRACER_MAX;
    const g = new THREE.BufferGeometry();
    this.tStart = new Float32Array(TN * 4 * 3);
    this.tEnd = new Float32Array(TN * 4 * 3);
    this.tAlpha = new Float32Array(TN * 4);
    const corner = new Float32Array(TN * 4 * 2);
    const index = [];
    for (let i = 0; i < TN; i++) {
      corner.set([0, -1, 0, 1, 1, -1, 1, 1], i * 8);
      const v = i * 4;
      index.push(v, v + 2, v + 1, v + 1, v + 2, v + 3);
    }
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(TN * 4 * 3), 3)); // 쓰지 않지만 필요
    g.setAttribute('aStart', new THREE.BufferAttribute(this.tStart, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aEnd', new THREE.BufferAttribute(this.tEnd, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aAlpha', new THREE.BufferAttribute(this.tAlpha, 1).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aCorner', new THREE.BufferAttribute(corner, 2));
    g.setIndex(index);
    const tm = new THREE.ShaderMaterial({
      vertexShader: TRACER_VERT,
      fragmentShader: TRACER_FRAG,
      uniforms: {
        uWidth: { value: TRACER_WIDTH },
        uCore: { value: new THREE.Color('#fff6dc') },
        uGlow: { value: new THREE.Color('#ff8a2a') },
        uIntensity: { value: 4.0 }, // 빛 세기 (HDR). 주변보다 조금 밝게 — 과하게 번쩍이지 않게
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.CustomBlending,
      blendSrc: THREE.OneFactor,          // 미리 곱한 색 + 더하기 (빛)
      blendDst: THREE.OneMinusSrcAlphaFactor,
      side: THREE.DoubleSide,
    });
    this.tracerMesh = new THREE.Mesh(g, tm);
    this.tracerMesh.frustumCulled = false;
    this.tracerMesh.renderOrder = 5;
    scene.add(this.tracerMesh);
    this.tracers = [];
    for (let i = 0; i < TN; i++) {
      this.tracers.push({ active: false, from: new THREE.Vector3(), dir: new THREE.Vector3(), dist: 0, t: 0, skip: 0, alpha: 1 });
    }
    this.tracerIdx = 0;
    this._tracerDirty = false;

    // 탄흔
    const dg = new THREE.PlaneGeometry(1, 1);
    const dm = new THREE.MeshStandardMaterial({
      map: decalTexture(), transparent: true, depthWrite: false, roughness: 1,
      polygonOffset: true, polygonOffsetFactor: -4,
    });
    this.decals = [];
    for (let i = 0; i < 120; i++) {
      const m = new THREE.Mesh(dg, dm);
      m.visible = false;
      scene.add(m);
      this.decals.push(m);
    }
    this.decalIdx = 0;

    // 파티클
    const N = 600;
    this.pN = N;
    this.pPos = new Float32Array(N * 3).fill(-9999);
    this.pCol = new Float32Array(N * 3);
    this.pVel = new Float32Array(N * 3);
    this.pLife = new Float32Array(N);
    this.pGrav = new Float32Array(N);
    const pg = new THREE.BufferGeometry();
    pg.setAttribute('position', new THREE.BufferAttribute(this.pPos, 3));
    pg.setAttribute('color', new THREE.BufferAttribute(this.pCol, 3));
    this.points = new THREE.Points(pg, new THREE.PointsMaterial({
      size: 0.05, vertexColors: true, transparent: true, depthWrite: false, sizeAttenuation: true,
    }));
    this.points.frustumCulled = false;
    scene.add(this.points);
    this.pIdx = 0;
    this._v = new THREE.Vector3();
    this._c = new THREE.Color();
  }

  /**
   * @param {THREE.Vector3} from 총구
   * @param {THREE.Vector3} to 맞은 곳 (또는 최대 사거리)
   * @param {boolean} mine 내가 쏜 총알 — 총구 앞을 비우고 더 옅게
   */
  tracer(from, to, mine = false) {
    const tr = this.tracers[this.tracerIdx];
    this.tracerIdx = (this.tracerIdx + 1) % this.tracers.length;
    tr.from.copy(from);
    tr.dir.copy(to).sub(from);
    tr.dist = tr.dir.length();
    tr.skip = mine ? SKIP_MINE : SKIP_OTHER;
    if (tr.dist < tr.skip + 0.5) { tr.active = false; return; }
    tr.dir.divideScalar(tr.dist);
    tr.t = 0;
    // 총알마다 밝기가 조금씩 다르게 (자연스러운 깜빡임)
    tr.alpha = (mine ? 0.5 : 0.85) * (0.75 + Math.random() * 0.25);
    tr.shown = false;
    tr.active = true;
  }

  decal(point, normal) {
    const m = this.decals[this.decalIdx];
    this.decalIdx = (this.decalIdx + 1) % this.decals.length;
    m.position.copy(point).addScaledVector(normal, 0.003);
    m.lookAt(this._v.copy(point).add(normal));
    m.rotateZ(Math.random() * Math.PI * 2);
    m.scale.setScalar(0.06 + Math.random() * 0.03);
    m.visible = true;
  }

  /** kind: 'spark' (벽) | 'hit' (표적) */
  burst(point, normal, kind, count = 10) {
    const col = this._c;
    for (let i = 0; i < count; i++) {
      const k = this.pIdx;
      this.pIdx = (this.pIdx + 1) % this.pN;
      this.pPos[k * 3] = point.x; this.pPos[k * 3 + 1] = point.y; this.pPos[k * 3 + 2] = point.z;
      const sp = kind === 'spark' ? 2 + Math.random() * 4 : 1 + Math.random() * 2.5;
      const vx = normal.x + (Math.random() - 0.5) * 1.4;
      const vy = normal.y + (Math.random() - 0.5) * 1.4 + 0.4;
      const vz = normal.z + (Math.random() - 0.5) * 1.4;
      const l = Math.hypot(vx, vy, vz) || 1;
      this.pVel[k * 3] = (vx / l) * sp; this.pVel[k * 3 + 1] = (vy / l) * sp; this.pVel[k * 3 + 2] = (vz / l) * sp;
      this.pLife[k] = kind === 'spark' ? 0.25 + Math.random() * 0.25 : 0.35 + Math.random() * 0.3;
      this.pGrav[k] = kind === 'spark' ? 9 : 4;
      if (kind === 'spark') col.setHSL(0.1, 0.9, 0.55 + Math.random() * 0.3);
      else if (kind === 'dust') col.setHSL(0.08, 0.1, 0.55 + Math.random() * 0.2);
      else col.setHSL(0.0, 0.85, 0.35 + Math.random() * 0.15);
      this.pCol[k * 3] = col.r; this.pCol[k * 3 + 1] = col.g; this.pCol[k * 3 + 2] = col.b;
    }
  }

  update(dt) {
    // 예광탄: 짧은 빛 조각이 총알 속도로 나아가고, 맞는 곳에 닿으면 바로 사라진다 (꼬리가 남지 않음).
    // 가까워서 첫 프레임에 이미 닿았으면 맞은 곳 바로 앞 조각을 딱 한 프레임만 보여 준다.
    let anyTracer = false;
    for (let i = 0; i < this.tracers.length; i++) {
      const tr = this.tracers[i];
      let a = 0;
      if (tr.active) {
        tr.t += dt;
        let head = tr.skip + tr.t * TRACER_SPEED;
        if (head >= tr.dist || tr.t > TRACER_LIFE) {
          if (tr.shown) tr.active = false;
          head = tr.dist;
        }
        const tail = Math.max(tr.skip, head - TRACER_LEN);
        if (tr.active && head - tail > 0.05) {
          tr.shown = true;
          a = tr.alpha;
          const s = this._v.copy(tr.from).addScaledVector(tr.dir, tail);
          const e = this._v2 || (this._v2 = new THREE.Vector3());
          e.copy(tr.from).addScaledVector(tr.dir, head);
          for (let k = 0; k < 4; k++) {
            const o = (i * 4 + k) * 3;
            this.tStart[o] = s.x; this.tStart[o + 1] = s.y; this.tStart[o + 2] = s.z;
            this.tEnd[o] = e.x; this.tEnd[o + 1] = e.y; this.tEnd[o + 2] = e.z;
          }
          anyTracer = true;
        }
      }
      for (let k = 0; k < 4; k++) this.tAlpha[i * 4 + k] = a;
    }
    if (anyTracer || this._tracerDirty) {
      const ga = this.tracerMesh.geometry.attributes;
      ga.aStart.needsUpdate = true;
      ga.aEnd.needsUpdate = true;
      ga.aAlpha.needsUpdate = true;
    }
    this._tracerDirty = anyTracer;
    this.tracerMesh.visible = anyTracer;

    let any = false;
    for (let k = 0; k < this.pN; k++) {
      if (this.pLife[k] <= 0) continue;
      any = true;
      this.pLife[k] -= dt;
      if (this.pLife[k] <= 0) { this.pPos[k * 3 + 1] = -9999; continue; }
      this.pVel[k * 3 + 1] -= this.pGrav[k] * dt;
      this.pPos[k * 3] += this.pVel[k * 3] * dt;
      this.pPos[k * 3 + 1] += this.pVel[k * 3 + 1] * dt;
      this.pPos[k * 3 + 2] += this.pVel[k * 3 + 2] * dt;
    }
    if (any || this._wasAny) {
      this.points.geometry.attributes.position.needsUpdate = true;
      this.points.geometry.attributes.color.needsUpdate = true;
    }
    this._wasAny = any;
  }
}
