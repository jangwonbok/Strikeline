// 후처리: three.js 기본 포함 패스만 사용 (추가 라이브러리 없음)
//  월드 → (고품질) GTAO 주변광 차폐 → 1인칭 총 → 톤매핑(ACES)·sRGB → 색보정·비네트
// 렌더 타깃에 MSAA 4x 를 써서 캔버스 안티앨리어싱을 대신한다.
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/examples/jsm/postprocessing/GTAOPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';

/** 시안 톤: 살짝 빠진 채도, 강한 대비, 밝은 곳은 따뜻하게·그늘은 차갑게, 가장자리 어둡게 */
const GradeShader = {
  uniforms: {
    tDiffuse: { value: null },
    saturation: { value: 0.86 },
    contrast: { value: 1.06 },
    warm: { value: new THREE.Vector3(1.05, 1.0, 0.92) },
    cool: { value: new THREE.Vector3(0.96, 0.98, 1.02) },
    vignette: { value: 0.55 },
  },
  vertexShader: /* glsl */`
    varying vec2 vUv;
    void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: /* glsl */`
    uniform sampler2D tDiffuse; uniform float saturation; uniform float contrast;
    uniform vec3 warm; uniform vec3 cool; uniform float vignette;
    varying vec2 vUv;
    void main() {
      vec4 c = texture2D(tDiffuse, vUv);
      vec3 col = c.rgb;
      float l = dot(col, vec3(0.2126, 0.7152, 0.0722));
      col = mix(vec3(l), col, saturation);
      col = (col - 0.5) * contrast + 0.5;
      col *= mix(cool, warm, smoothstep(0.12, 0.7, l));
      vec2 d = vUv - 0.5;
      col *= 1.0 - dot(d, d) * vignette;
      gl_FragColor = vec4(clamp(col, 0.0, 1.0), c.a);
    }`,
};

export class PostFX {
  constructor(renderer, vmScene, vmCamera) {
    this.renderer = renderer;
    const size = renderer.getDrawingBufferSize(new THREE.Vector2());
    const rt = new THREE.WebGLRenderTarget(size.x, size.y, { type: THREE.HalfFloatType, samples: 4 });
    const composer = new EffectComposer(renderer, rt);
    this.composer = composer;

    this.world = new RenderPass(null, null);
    composer.addPass(this.world);

    this.ao = null; // 첫 렌더 때 씬·카메라를 받아 만든다

    this.vm = new RenderPass(vmScene, vmCamera);
    this.vm.clear = false;
    this.vm.clearDepth = true;
    composer.addPass(this.vm);

    composer.addPass(new OutputPass());
    this.grade = new ShaderPass(GradeShader);
    composer.addPass(this.grade);
    this.hq = true;
  }

  setHQ(on) {
    this.hq = on;
    if (this.ao) this.ao.enabled = on;
  }

  setSize(w, h, pr) {
    this.composer.setPixelRatio(pr);
    this.composer.setSize(w, h);
  }

  ensureAO(scene, camera) {
    if (this.ao) return;
    const size = this.renderer.getDrawingBufferSize(new THREE.Vector2());
    const ao = new GTAOPass(scene, camera, size.x, size.y);
    ao.updateGtaoMaterial({ radius: 0.9, distanceExponent: 1.5, thickness: 1.2, scale: 1.15, samples: 12 });
    ao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, rings: 2, samples: 12 });
    ao.blendIntensity = 1.0;
    // 주변광 차폐는 절반 해상도로 계산 (속도)
    const set = ao.setSize.bind(ao);
    ao.setSize = (w, h) => set(Math.max(1, w >> 1), Math.max(1, h >> 1));
    ao.setSize(size.x, size.y);
    ao.enabled = this.hq;
    this.composer.insertPass(ao, 1);
    this.ao = ao;
  }

  render(scene, camera, showVM) {
    this.world.scene = scene;
    this.world.camera = camera;
    this.ensureAO(scene, camera);
    this.ao.scene = scene;
    this.ao.camera = camera;
    this.vm.enabled = showVM;
    this.composer.render();
  }
}
