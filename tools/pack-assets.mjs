// 에셋 압축: assets-src/ 의 원본 → public/assets/ 의 웹용 파일.
//  - 모델 (models/, weapons/): .glb 또는 폴더 안 .gltf → 텍스처를 최대 1024px WebP 로, 같은 이름의 .glb 로 저장
//    (1인칭 손은 화면 가까이 보이므로 2048px). 기하·노드 이름·뼈대·애니메이션은 건드리지 않는다.
//  - 질감 (textures/*.jpg): 최대 1024px WebP
// 사용: npm run pack:assets            (전부)
//       npm run pack:assets -- ak47    (이름에 ak47 이 들어간 것만)
import fs from 'fs';
import path from 'path';
import os from 'os';
import { execFileSync } from 'child_process';
import { fileURLToPath } from 'url';
import sharp from 'sharp';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC = path.join(ROOT, 'assets-src');
const OUT = path.join(ROOT, 'public', 'assets');
const only = process.argv[2] || '';
const BIG = { first_person_arms: 2048 };
const cli = path.join(ROOT, 'node_modules', '@gltf-transform', 'cli', 'bin', 'cli.js');
const run = (...args) => execFileSync(process.execPath, [cli, ...args], { stdio: 'pipe' });
const mb = (p) => (fs.statSync(p).size / 1e6).toFixed(2) + 'MB';

// AI 생성 모델(Meshy)은 면이 10만 개 안팎이라 줄인다: 이름 → 남길 비율
const SIMPLIFY = {
  // Poly Haven 소품은 가까이 찍는 용도라 면이 많다 (방벽 6만, 실외기 1.9만) → 게임 거리에 맞게
  concrete_road_barrier: 0.1, exterior_aircon_unit: 0.25, modular_fire_escape: 0.5, modular_metal_gutter: 0.25,
  utility_box_02: 0.35, covered_car: 0.4, wooden_crate_02: 0.5, Barrel_01: 0.6,
  ak47: 0.35, m4a1: 0.35, raven: 0.25, tide: 0.25, bruiser: 0.25, nova: 0.25, sera: 0.3, helicopter: 0.3, container: 0.2 };

function packModel(input, output) {
  const name = path.basename(output, '.glb');
  const size = BIG[name] || 1024;
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'pack-'));
  try {
    if (SIMPLIFY[name]) {
      // 같은 위치의 점을 합친 뒤 면 줄이기 (뼈대 가중치·UV 는 유지)
      run('weld', input, path.join(tmp, 'w.glb'));
      run('simplify', path.join(tmp, 'w.glb'), path.join(tmp, 's.glb'), '--ratio', String(SIMPLIFY[name]), '--error', '0.002');
      input = path.join(tmp, 's.glb');
    }
    run('resize', input, path.join(tmp, 'a.glb'), '--width', String(size), '--height', String(size));
    run('webp', path.join(tmp, 'a.glb'), path.join(tmp, 'b.glb'), '--quality', size > 1024 ? '88' : '85');
    // 재질은 합치지 않는다: 이름으로 구분하는 재질(병사 Visor 등)이 하나로 합쳐지면 색이 틀어짐
    run('dedup', path.join(tmp, 'b.glb'), output, '--materials', 'false');
    console.log(`모델  ${path.relative(OUT, output).padEnd(40)} ${mb(output)}`);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
}

for (const dir of ['models', 'weapons']) {
  const src = path.join(SRC, dir);
  if (!fs.existsSync(src)) continue;
  fs.mkdirSync(path.join(OUT, dir), { recursive: true });
  for (const e of fs.readdirSync(src, { withFileTypes: true })) {
    if (only && !e.name.includes(only)) continue;
    if (e.isFile() && /\.glb$/i.test(e.name)) packModel(path.join(src, e.name), path.join(OUT, dir, e.name));
    else if (e.isDirectory()) {
      const files = fs.readdirSync(path.join(src, e.name));
      const g = files.find((f) => /\.gltf$/i.test(f)) || files.find((f) => /\.glb$/i.test(f));
      if (g) packModel(path.join(src, e.name, g), path.join(OUT, dir, `${e.name}.glb`));
      // Blender 로 구운 음영(AO, 흑백)·간접광(GI, 색): *_ao.png / *_gi.png → 같은 이름 .webp (해상도 유지)
      for (const ao of files.filter((f) => /_(ao|gi)\.png$/i.test(f))) {
        const out = path.join(OUT, dir, ao.replace(/\.png$/i, '.webp'));
        const img = sharp(path.join(src, e.name, ao));
        await (/_ao\./i.test(ao) ? img.grayscale() : img).webp({ quality: 90 }).toFile(out);
        console.log(`굽기  ${path.relative(OUT, out).padEnd(40)} ${mb(out)}`);
      }
    }
  }
}

const tsrc = path.join(SRC, 'textures');
if (fs.existsSync(tsrc)) {
  fs.mkdirSync(path.join(OUT, 'textures'), { recursive: true });
  for (const f of fs.readdirSync(tsrc)) {
    if (!/\.(jpe?g|png)$/i.test(f) || (only && !f.includes(only))) continue;
    const out = path.join(OUT, 'textures', f.replace(/\.(jpe?g|png)$/i, '.webp'));
    await sharp(path.join(tsrc, f)).resize(1024, 1024, { fit: 'inside', withoutEnlargement: true }).webp({ quality: 85 }).toFile(out);
    console.log(`질감  ${path.relative(OUT, out).padEnd(40)} ${mb(out)}`);
  }
}
