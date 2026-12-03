// 맵 → Blender 건물 모델링·음영 굽기 → 압축까지 한 번에.
// 사용: npm run build:alley            (굽기 품질 64)
//       npm run build:alley -- 16      (빠른 확인용)
// Blender 경로는 BLENDER 환경 변수 또는 기본 설치 위치(Blender 5.x)에서 찾는다.
import fs from 'fs';
import path from 'path';
import { execFileSync } from 'child_process';
import { fileURLToPath } from 'url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const samples = process.argv[2] || '64';

function findBlender() {
  if (process.env.BLENDER && fs.existsSync(process.env.BLENDER)) return process.env.BLENDER;
  const base = 'C:\\Program Files\\Blender Foundation';
  if (fs.existsSync(base)) {
    const dirs = fs.readdirSync(base).filter((d) => /^Blender/.test(d)).sort().reverse();
    for (const d of dirs) {
      const exe = path.join(base, d, 'blender.exe');
      if (fs.existsSync(exe)) return exe;
    }
  }
  throw new Error('Blender 를 찾지 못했습니다. BLENDER 환경 변수에 blender.exe 경로를 넣어 주세요.');
}

const outDir = path.join(ROOT, 'assets-src', 'models', 'alley_blocks');
const specDir = path.join(ROOT, 'assets-src', 'blender');
fs.mkdirSync(outDir, { recursive: true });
fs.mkdirSync(specDir, { recursive: true });

const spec = path.join(specDir, 'warehouse.json');
fs.writeFileSync(spec, execFileSync(process.execPath, [path.join(ROOT, 'tools', 'blender', 'export-map.mjs'), 'warehouse']));

const t0 = Date.now();
const log = execFileSync(findBlender(), [
  '--background', '--python', path.join(ROOT, 'tools', 'blender', 'build_alley.py'), '--',
  spec, path.join(outDir, 'alley_blocks.glb'), path.join(outDir, 'alley_ao.png'), samples,
], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
const done = log.split('\n').find((l) => l.startsWith('DONE'));
console.log(`Blender ${((Date.now() - t0) / 1000).toFixed(0)}초 — ${done || '(완료 표시 없음)'}`);

execFileSync(process.execPath, [path.join(ROOT, 'tools', 'pack-assets.mjs'), 'alley'], { stdio: 'inherit' });
console.log('끝. 개발 서버를 켜 둔 상태면 브라우저만 새로 고치면 됩니다 (같은 파일 이름).');
