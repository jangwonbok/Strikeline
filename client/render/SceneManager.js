// 렌더러 · 카메라 · 월드 씬 생성. 1인칭 총(뷰모델)은 별도 씬/카메라로 그려서 벽에 파묻히지 않게 한다.
import * as THREE from 'three';
import { envMap, skyDome, cityRing } from './Environment.js';
import { ASSETS, hdriEnv } from './assets.js';
import { PostFX } from './PostFX.js';

export class SceneManager {
  constructor(canvas) {
    const r = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
    r.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFSoftShadowMap;
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.toneMappingExposure = 1.0;
    r.outputColorSpace = THREE.SRGBColorSpace;
    r.autoClear = false;
    this.renderer = r;
    this.scene = null;

    this.camera = new THREE.PerspectiveCamera(72, 1, 0.05, 500);
    this.camera.rotation.order = 'YXZ';

    // 뷰모델 전용
    this.vmScene = new THREE.Scene();
    this.vmCamera = new THREE.PerspectiveCamera(58, 1, 0.01, 10);
    this.vmScene.environment = envMap(r);
    this.vmEnvSet = false;
    this.vmScene.environmentIntensity = 0.45;
    this.vmScene.add(new THREE.HemisphereLight(0xdce8f5, 0x3a352f, 1.2));
    const vmSun = new THREE.DirectionalLight(0xfff0d8, 1.7);
    vmSun.position.set(0.6, 1, 0.4);
    this.vmScene.add(vmSun);
    this.vmFlash = new THREE.PointLight(0xffc27a, 0, 1.5, 2);
    this.vmFlash.position.set(0.1, -0.05, -0.7);
    this.vmScene.add(this.vmFlash);
    this.showVM = false;
    this.fx = new PostFX(r, this.vmScene, this.vmCamera);
    this.hq = true;

    this.resize = this.resize.bind(this);
    window.addEventListener('resize', this.resize);
    this.resize();
  }

  /** 맵용 월드 씬 (하늘·안개·조명·그림자) */
  makeWorld(map) {
    const sky = new THREE.Color(map.sky || '#9db3c7');
    const scene = new THREE.Scene();
    scene.background = sky;
    scene.fog = new THREE.FogExp2(sky, 0.0065);
    if (ASSETS.hdri) {
      // 실사 하늘 (Poly Haven HDRI): 배경 + 반사광
      scene.background = ASSETS.hdri;
      scene.backgroundIntensity = 0.9;
      scene.environment = hdriEnv(this.renderer);
      scene.environmentIntensity = 0.85;
      this.sky = null;
    } else {
      scene.environment = envMap(this.renderer);
      scene.environmentIntensity = 0.35;
      const dome = skyDome(map);
      scene.add(dome);
      this.sky = dome;
    }
    cityRing(map, scene, 7, map.id === 'range' ? 7 : 6);
    // 그늘이 너무 검지 않게: 하늘빛(푸른) + 땅 반사(누런) 보조광을 넉넉히
    scene.add(new THREE.HemisphereLight(0xd6e4f5, 0x9a8a70, 1.9));
    const sun = new THREE.DirectionalLight(0xffe6c4, 3.0);
    const [sx, sy, sz] = map.sun || [18, 40, 12];
    sun.position.set(sx, sy, sz);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048); // 4096 은 프레임이 10배 느려짐 (측정)
    sun.shadow.radius = 2;
    const b = map.bounds;
    const ext = Math.max(b.maxX - b.minX, b.maxZ - b.minZ) * 0.62;
    const sc = sun.shadow.camera;
    sc.left = -ext; sc.right = ext; sc.top = ext; sc.bottom = -ext; sc.near = 1; sc.far = 160;
    sun.shadow.bias = -0.0004;
    sun.shadow.normalBias = 0.03;
    scene.add(sun, sun.target);
    const flash = new THREE.PointLight(0xffc27a, 0, 9, 2);
    scene.add(flash);
    scene.add(this.camera);
    return { scene, flash };
  }

  /** 고품질: 주변광 차폐(GTAO) */
  setHQ(on) {
    this.hq = on;
    this.fx.setHQ(on);
  }

  setScene(scene) {
    if (this.scene && this.scene !== scene) disposeScene(this.scene);
    this.scene = scene;
  }

  resize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.renderer.setSize(w, h, false);
    this.fx?.setSize(w, h, this.renderer.getPixelRatio());
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.vmCamera.aspect = w / h;
    this.vmCamera.updateProjectionMatrix();
  }

  render() {
    const r = this.renderer;
    if (!this.vmEnvSet && ASSETS.hdri) { this.vmScene.environment = hdriEnv(r); this.vmEnvSet = true; }
    if (this.sky && this.scene) this.sky.userData.tick(performance.now() / 1000);
    if (!this.scene) { r.clear(); return; }
    this.fx.render(this.scene, this.camera, this.showVM);
  }
}

export function disposeScene(scene) {
  scene.traverse((o) => {
    if (o.geometry) o.geometry.dispose();
    if (o.material) {
      for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
        if (m.userData?.keep) continue;
        if (m.map && !m.map.userData?.shared) m.map.dispose();
        m.dispose();
      }
    }
  });
}
