// UI 용 이미지 렌더링 (무기 썸네일, 캐릭터 초상화, 맵 미리보기) — 별도 작은 렌더러로 그려서 dataURL 로 캐시
import * as THREE from 'three';
import { buildGun, buildSoldier } from './models.js';
import { buildMapView } from './MapView.js';
import { disposeScene } from './SceneManager.js';
import { envMap, skyDome, cityRing, buildHelicopter } from './Environment.js';

let R = null;
const cache = new Map();

function renderer(w, h) {
  if (!R) {
    R = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
    R.toneMapping = THREE.ACESFilmicToneMapping;
    R.setPixelRatio(1);
  }
  R.setSize(w, h, false);
  return R;
}

function studio(scene) {
  scene.environment = envMap(R || renderer(64, 64));
  scene.environmentIntensity = 0.6;
  scene.add(new THREE.HemisphereLight(0xffffff, 0x445566, 1.8));
  const key = new THREE.DirectionalLight(0xfff2e0, 2.4);
  key.position.set(2, 3, 2);
  key.position.set(-2, 2.5, 3);
  const rim = new THREE.DirectionalLight(0x8fd0ff, 2.4);
  rim.position.set(3, 2, -3);
  scene.add(key, rim);
}

/** 무기 옆모습 */
export function weaponThumb(id, w = 280, h = 120) {
  const key = `w:${id}:${w}`;
  if (cache.has(key)) return cache.get(key);
  const scene = new THREE.Scene();
  studio(scene);
  const g = buildGun(id);
  g.root.rotation.y = Math.PI / 2; // 총구가 오른쪽(+X)
  scene.add(g.root);
  const bb = new THREE.Box3().setFromObject(g.root);
  const c = bb.getCenter(new THREE.Vector3());
  const size = bb.getSize(new THREE.Vector3());
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.01, 10);
  const aspect = w / h;
  const half = Math.max(size.x / 2 / aspect, size.y / 2) * 1.15;
  cam.left = -half * aspect; cam.right = half * aspect; cam.top = half; cam.bottom = -half;
  cam.position.set(c.x, c.y + 0.02, c.z + 2);
  cam.lookAt(c.x, c.y, c.z);
  cam.updateProjectionMatrix();
  const r = renderer(w, h);
  r.setClearColor(0x000000, 0);
  r.render(scene, cam);
  const url = r.domElement.toDataURL('image/png');
  scene.remove(g.root);
  cache.set(key, url);
  return url;
}

/** 병사 초상화 (상반신 또는 전신) */
export function soldierPortrait(team, charId, { w = 160, h = 160, full = false, bust = false, weapon = 'vk9' } = {}) {
  const key = `s:${team}:${charId}:${w}x${h}:${full}:${bust}:${weapon}`;
  if (cache.has(key)) return cache.get(key);
  const scene = new THREE.Scene();
  studio(scene);
  const s = buildSoldier(team, charId);
  const g = buildGun(weapon);
  s.gunMount.add(g.root);
  s.setForeZ?.(g.foreZ);
  s.root.rotation.y = Math.PI - 0.5; // 앞(-Z)을 카메라(+Z) 쪽으로, 3/4 각도
  s.upper.rotation.x = 0.28;         // 총구를 낮춘 경계 자세
  s.arms.rotation.x = -0.2;
  s.head.rotation.set(-0.26, 0.35, 0);
  scene.add(s.root);
  s.animate?.(0, { speed: 0, pitch: -0.4 });
  const cam = new THREE.PerspectiveCamera(full ? 30 : bust ? 30 : 26, w / h, 0.1, 20);
  if (full) { cam.position.set(0.15, 1.0, 4.2); cam.lookAt(0, 0.9, 0); }
  else if (bust) { cam.position.set(0.1, 1.4, 2.3); cam.lookAt(-0.05, 1.22, 0); }
  else { cam.position.set(0.05, 1.6, 1.5); cam.lookAt(0, 1.52, 0); }
  const r = renderer(w, h);
  r.setClearColor(0x000000, 0);
  r.render(scene, cam);
  const url = r.domElement.toDataURL('image/png');
  cache.set(key, url);
  return url;
}

/** 맵 미리보기 (시안처럼 눈높이에서 바라본 분위기 컷) */
export function mapPreview(map, w = 480, h = 270) {
  const key = `m:${map.id}:${w}`;
  if (cache.has(key)) return cache.get(key);
  const r = renderer(w, h);
  const scene = new THREE.Scene();
  const sky = new THREE.Color(map.sky || '#9db3c7');
  scene.background = sky;
  scene.fog = new THREE.FogExp2(sky, 0.0065);
  scene.environment = envMap(r);
  scene.environmentIntensity = 0.35;
  scene.add(skyDome(map));
  cityRing(map, scene);
  scene.add(new THREE.HemisphereLight(0xdce8f5, 0x5a5048, 0.9));
  const sun = new THREE.DirectionalLight(0xffe6c4, 3.0);
  sun.position.set(...(map.sun || [18, 40, 12]));
  scene.add(sun);
  buildMapView(map, scene);
  const heli = buildHelicopter();
  heli.position.set(4, 13, 4);
  heli.rotation.set(0.1, 2.6, -0.06);
  scene.add(heli);
  const cam = new THREE.PerspectiveCamera(50, w / h, 0.3, 600);
  const v = map.preview || { pos: [-31, 3.2, -8], look: [0, 4, 8] };
  cam.position.set(...v.pos);
  cam.lookAt(...v.look);
  r.setClearColor(0x000000, 1);
  r.render(scene, cam);
  const url = r.domElement.toDataURL('image/jpeg', 0.85);
  disposeScene(scene);
  cache.set(key, url);
  return url;
}
