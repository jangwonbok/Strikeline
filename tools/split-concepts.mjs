// Gemini 그림(여러 물체·여러 방향이 한 장에) → 물체마다 정사각형 흰 배경 PNG 로 잘라 Meshy 에 넣기 좋게.
// 배경보다 진한 픽셀 덩어리를 찾아(축소 격자 + 팽창 + 연결 성분) 각각 잘라낸다.
// 오른쪽 아래 Gemini 워터마크(✦)는 작은 덩어리라 걸러진다.
// 사용: node tools/split-concepts.mjs            (assets-src/concept/*.png → assets-src/concept/meshy/)
import fs from 'fs';
import path from 'path';
import sharp from 'sharp';
import { fileURLToPath } from 'url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC = path.join(ROOT, 'assets-src', 'concept');
const OUT = path.join(SRC, 'meshy');
fs.mkdirSync(OUT, { recursive: true });

// 파일별 조각 이름 (왼→오, 위→아래 순서). 없으면 1, 2, 3 …
const NAMES = {
  '01_vehicle_helicopter': null, // 위치로 판단 (아래 특수 처리)
  '02_weapons_ak47_m4a1': ['ak47', 'm4a1'],
  '03_character_raven': ['front', 'side', 'back'],
  '04_character_bruiser': ['front', 'side', 'back'],
  '05_character_nova': ['front', 'side', 'back'],
  '06_character_tide': ['front', 'side', 'back'],
  '07_props_6items': ['ammo_crate', 'sandbags', 'container', 'pallets', 'oil_drum', 'fence'],
};

const CELL = 4;      // 격자 칸 (px)
// 팽창 (칸): 가는 회전날개·철망도 한 덩어리로. 총은 서로 가까워 작게 (blobs 두 번째 인자)
const MIN_AREA = 0.004; // 이미지 넓이 대비 최소 덩어리 크기

async function blobs(file, DILATE = 4) {
  const { data, info } = await sharp(file).flatten({ background: '#ffffff' }).raw().toBuffer({ resolveWithObject: true });
  const { width: W, height: H, channels: C } = info;
  // 배경색 = 네 귀퉁이 평균
  const px = (x, y) => { const i = (y * W + x) * C; return [data[i], data[i + 1], data[i + 2]]; };
  const corners = [px(2, 2), px(W - 3, 2), px(2, H - 3), px(W - 3, H - 3)];
  const bg = [0, 1, 2].map((k) => corners.reduce((s, c) => s + c[k], 0) / 4);
  const gw = Math.ceil(W / CELL), gh = Math.ceil(H / CELL);
  const grid = new Uint8Array(gw * gh);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const [r, g, b] = px(x, y);
      if (Math.abs(r - bg[0]) + Math.abs(g - bg[1]) + Math.abs(b - bg[2]) > 36) grid[((y / CELL) | 0) * gw + ((x / CELL) | 0)] = 1;
    }
  }
  // 팽창
  const dil = new Uint8Array(gw * gh);
  for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) {
    if (!grid[y * gw + x]) continue;
    for (let dy = -DILATE; dy <= DILATE; dy++) for (let dx = -DILATE; dx <= DILATE; dx++) {
      const X = x + dx, Y = y + dy;
      if (X >= 0 && Y >= 0 && X < gw && Y < gh) dil[Y * gw + X] = 1;
    }
  }
  // 연결 성분
  const lab = new Int32Array(gw * gh).fill(-1);
  const out = [];
  for (let s = 0; s < gw * gh; s++) {
    if (!dil[s] || lab[s] >= 0) continue;
    const st = [s];
    lab[s] = out.length;
    let x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1, n = 0;
    while (st.length) {
      const c = st.pop();
      const cx = c % gw, cy = (c / gw) | 0;
      if (grid[c]) { n++; x0 = Math.min(x0, cx); y0 = Math.min(y0, cy); x1 = Math.max(x1, cx); y1 = Math.max(y1, cy); }
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const X = cx + dx, Y = cy + dy;
        if (X < 0 || Y < 0 || X >= gw || Y >= gh) continue;
        const k = Y * gw + X;
        if (dil[k] && lab[k] < 0) { lab[k] = out.length; st.push(k); }
      }
    }
    if (n > 0) out.push({ x0: x0 * CELL, y0: y0 * CELL, x1: Math.min(W, (x1 + 1) * CELL), y1: Math.min(H, (y1 + 1) * CELL), n });
  }
  const minN = (gw * gh) * MIN_AREA;
  return { W, H, list: out.filter((b) => b.n >= minN) };
}

async function save(file, b, name, W, H) {
  const pad = Math.round(Math.max(b.x1 - b.x0, b.y1 - b.y0) * 0.08);
  const left = Math.max(0, b.x0 - 6), top = Math.max(0, b.y0 - 6);
  const w = Math.min(W, b.x1 + 6) - left, h = Math.min(H, b.y1 + 6) - top;
  const side = Math.max(w, h) + pad * 2;
  const crop = await sharp(file).flatten({ background: '#ffffff' }).extract({ left, top, width: w, height: h }).toBuffer();
  const out = path.join(OUT, `${name}.png`);
  // 합성 → 크기 조정은 따로 (sharp 는 한 파이프라인에서 크기 조정을 합성보다 먼저 한다)
  const sq = await sharp({ create: { width: side, height: side, channels: 3, background: '#ffffff' } })
    .composite([{ input: crop, left: Math.round((side - w) / 2), top: Math.round((side - h) / 2) }]).png().toBuffer();
  await sharp(sq).resize(Math.min(1024, side), Math.min(1024, side)).png().toFile(out);
  console.log(`  ${path.basename(out).padEnd(34)} ${w}x${h}`);
}

for (const f of fs.readdirSync(SRC).filter((f) => /\.png$/i.test(f)).sort()) {
  const base = f.replace(/\.png$/i, '');
  const file = path.join(SRC, f);
  const { W, H, list } = await blobs(file, /weapons/.test(base) ? 1 : 4);
  // 읽는 순서: 위→아래 줄, 줄 안에서 왼→오
  const rowH = H * 0.25;
  list.sort((a, b) => (Math.abs(a.y0 - b.y0) < rowH ? a.x0 - b.x0 : a.y0 - b.y0));
  console.log(`${f}: ${list.length}개`);
  const prefix = base.replace(/^\d+_(character_|vehicle_|weapons_|props_)?/, '');
  let names = NAMES[base];
  if (base === '01_vehicle_helicopter') {
    // 왼쪽 위 = 정면, 왼쪽 아래 = 측면, 오른쪽 = 위에서
    const byX = [...list].sort((a, b) => a.x0 - b.x0);
    const right = byX[byX.length - 1];
    const left = list.filter((b) => b !== right).sort((a, b) => a.y0 - b.y0);
    await save(file, left[0], 'helicopter_front', W, H);
    if (left[1]) await save(file, left[1], 'helicopter_side', W, H);
    await save(file, right, 'helicopter_top', W, H);
    continue;
  }
  for (let i = 0; i < list.length; i++) {
    const nm = names?.[i] ?? String(i + 1);
    const name = /props|weapons/.test(base) ? nm : `${prefix}_${nm}`;
    await save(file, list[i], name, W, H);
  }
}
