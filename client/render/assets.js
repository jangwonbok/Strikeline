// 외부 에셋 로더 (public/assets). 출처·라이선스는 public/assets/CREDITS.md 참고.
// 모델은 assets-src/models 원본을 텍스처 1K WebP 로 압축한 GLB (npm run pack:assets, docs/ASSETS.md).
// 시작할 때 한 번 모두 불러오고, 실패한 항목은 절차적(코드로 만든) 모델·텍스처로 대신한다.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { RGBELoader } from 'three/examples/jsm/loaders/RGBELoader.js';
import { WEAPON_MODELS } from './weaponModels.js';

const BASE = `${import.meta.env.BASE_URL || './'}assets/`;

export const ASSETS = {
  tex: {},      // name → { map, normalMap, roughnessMap }
  gltf: {},     // name → gltf
  weapons: {},  // weapon id → gltf (사용자가 넣은 총 모델)
  baked: {},    // 모델 이름 → 구운 AO 텍스처
  hdri: null,   // equirect HDR texture
  ready: false,
};

const TEXTURES = ['beige_wall_001', 'concrete_wall_008', 'concrete_floor_worn_001', 'container_side', 'worn_corrugated_iron', 'rusty_metal_shutter'];
const MODELS = {
  soldier: 'models/Soldier.glb',
  crate: 'models/wooden_crate_02.glb',
  barrier: 'models/concrete_road_barrier.glb',
  barrel: 'models/Barrel_01.glb',
  // Poly Haven 'Hidden Alley' (CC0) — 골목 디테일
  shutterDoor: 'models/rollershutter_door.glb',
  shutterWin: 'models/rollershutter_window_01.glb',
  fireEscape: 'models/modular_fire_escape.glb',
  gutter: 'models/modular_metal_gutter.glb',
  aircon: 'models/exterior_aircon_unit.glb',
  ubox: 'models/utility_box_02.glb',
  car: 'models/covered_car.glb',
  // Blender 로 만든 건물 (tools/blender/build_alley.py) + 구운 구석 음영
  alleyBlocks: 'models/alley_blocks.glb',
};
/** Blender 로 구운 음영(AO) 텍스처: 모델의 두 번째 UV 를 쓴다 */
const BAKED = { alleyBlocks: 'models/alley_ao.webp', alleyGI: 'models/alley_gi.webp' };
// 사용자가 Sketchfab 에서 받아 넣는 모델 (없으면 건너뜀). docs/CHARACTER_MODELS.md 참고
const OPTIONAL_MODELS = {
  female: 'models/female_specops.glb', // 여성 캐릭터 (female specops)
  arms: 'models/first_person_arms.glb',    // 1인칭 손 (First Person arms)
  // Meshy 로 만든 캐릭터 (Gemini 그림 → Meshy, Mixamo 뼈대 + Idle/Walking/Running/Dead). 파일이 있는 것만 쓴다
  raven: 'models/raven.glb',
  tide: 'models/tide.glb',
  bruiser: 'models/bruiser.glb',
  nova: 'models/nova.glb',
};

export async function loadAssets(renderer, onProgress = () => {}) {
  const tl = new THREE.TextureLoader();
  const gl = new GLTFLoader();
  const jobs = [];
  let done = 0;
  const track = (p) => p.then(
    (v) => { onProgress(++done / jobs.length); return v; },
    (e) => { onProgress(++done / jobs.length); console.warn('[assets]', e?.message || e); return null; },
  );
  const maxAniso = renderer.capabilities.getMaxAnisotropy();

  for (const name of TEXTURES) {
    const set = {};
    ASSETS.tex[name] = set;
    for (const [key, suffix, srgb] of [['map', 'diff', true], ['normalMap', 'nor', false], ['roughnessMap', 'rough', false]]) {
      jobs.push(track(tl.loadAsync(`${BASE}textures/${name}_${suffix}.webp`).then((t) => {
        t.wrapS = t.wrapT = THREE.RepeatWrapping;
        t.anisotropy = Math.min(8, maxAniso);
        if (srgb) t.colorSpace = THREE.SRGBColorSpace;
        t.userData.shared = true;
        set[key] = t;
      })));
    }
  }
  for (const [name, path] of Object.entries(MODELS)) {
    jobs.push(track(gl.loadAsync(BASE + path).then((g) => {
      // 여러 씬에서 같이 쓰므로 씬을 정리할 때 재질·텍스처를 버리지 않게 표시
      g.scene.traverse((o) => {
        if (!o.isMesh) return;
        for (const m of [].concat(o.material)) {
          m.userData.keep = true;
          for (const k of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap']) if (m[k]) m[k].userData.shared = true;
        }
      });
      ASSETS.gltf[name] = g;
    })));
  }
  // 총 모델: 파일이 있을 때만 (없으면 조용히 절차적 모델 사용)
  for (const [id, cfg] of Object.entries(WEAPON_MODELS)) {
    jobs.push(track(fetch(BASE + cfg.file, { method: 'HEAD' }).then((r) => {
      if (!r.ok || !(r.headers.get('content-type') || '').match(/octet|gltf|model/)) return null;
      return gl.loadAsync(BASE + cfg.file).then((g) => { ASSETS.weapons[id] = g; });
    })));
  }
  for (const [name, path] of Object.entries(OPTIONAL_MODELS)) {
    jobs.push(track(fetch(BASE + path, { method: 'HEAD' }).then((r) => {
      if (!r.ok || !(r.headers.get('content-type') || '').match(/octet|gltf|model/)) return null;
      return gl.loadAsync(BASE + path).then((g) => {
        g.scene.traverse((o) => {
          if (!o.isMesh) return;
          for (const m of [].concat(o.material)) {
            m.userData.keep = true;
            for (const k of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'emissiveMap']) if (m[k]) m[k].userData.shared = true;
          }
        });
        ASSETS.gltf[name] = g;
        console.info('[assets] 사용자 모델 불러옴:', path);
      });
    })));
  }
  for (const [name, path] of Object.entries(BAKED)) {
    jobs.push(track(tl.loadAsync(BASE + path).then((t) => {
      t.flipY = false; // glTF UV 규칙
      t.channel = 1;   // 두 번째 UV
      t.userData.shared = true;
      ASSETS.baked[name] = t;
    })));
  }
  jobs.push(track(new RGBELoader().loadAsync(`${BASE}hdri/sky_2k.hdr`).then((t) => {
    t.mapping = THREE.EquirectangularReflectionMapping;
    t.userData.shared = true;
    ASSETS.hdri = t;
  })));
  await Promise.all(jobs);
  ASSETS.ready = true;
  return ASSETS;
}

/** 실사 PBR 재질 (텍스처 1장 = tile m). 텍스처가 없으면 null */
const pbrCache = new Map();
export function pbrMaterial(name, { color = '#ffffff', roughness = 1, metalness = 0, normalScale = 1 } = {}) {
  const key = `${name}|${color}|${metalness}`;
  if (pbrCache.has(key)) return pbrCache.get(key);
  const set = ASSETS.tex[name];
  if (!set?.map) return null;
  const m = new THREE.MeshStandardMaterial({
    map: set.map, normalMap: set.normalMap || null, roughnessMap: set.roughnessMap || null,
    color, roughness, metalness, normalScale: new THREE.Vector2(normalScale, normalScale),
  });
  m.userData.keep = true;
  pbrCache.set(key, m);
  return m;
}

/** HDRI 하늘 → 환경맵 (PMREM, 렌더러별 1회) */
const envCache = new WeakMap();
export function hdriEnv(renderer) {
  if (!ASSETS.hdri) return null;
  if (!envCache.has(renderer)) {
    const pm = new THREE.PMREMGenerator(renderer);
    const t = pm.fromEquirectangular(ASSETS.hdri).texture;
    t.userData.shared = true;
    pm.dispose();
    envCache.set(renderer, t);
  }
  return envCache.get(renderer);
}
