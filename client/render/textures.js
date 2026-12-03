// 캔버스로 만드는 절차적 텍스처 (외부 이미지 없이 화이트박스 맵을 꾸미기 위함)
import * as THREE from 'three';

function canvas(w, h = w) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return [c, c.getContext('2d')];
}

/** 1m 격자 텍스처 (반복용) */
export function gridTexture(base, line, { size = 256, accent = null, noise = 10 } = {}) {
  const [c, g] = canvas(size);
  g.fillStyle = base;
  g.fillRect(0, 0, size, size);
  // 약한 얼룩
  const img = g.getImageData(0, 0, size, size);
  for (let i = 0; i < img.data.length; i += 4) {
    const n = (Math.random() - 0.5) * noise;
    img.data[i] += n; img.data[i + 1] += n; img.data[i + 2] += n;
  }
  g.putImageData(img, 0, 0);
  g.strokeStyle = line;
  g.lineWidth = 3;
  g.strokeRect(1.5, 1.5, size - 3, size - 3);
  g.lineWidth = 1;
  g.globalAlpha = 0.45;
  g.beginPath();
  g.moveTo(size / 2, 0); g.lineTo(size / 2, size);
  g.moveTo(0, size / 2); g.lineTo(size, size / 2);
  g.stroke();
  g.globalAlpha = 1;
  if (accent) {
    g.fillStyle = accent;
    g.fillRect(8, 8, 18, 4);
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/** 나무 상자 텍스처 */
export function crateTexture() {
  const size = 256;
  const [c, g] = canvas(size);
  g.fillStyle = '#9c7444';
  g.fillRect(0, 0, size, size);
  for (let y = 0; y < size; y += 32) {
    g.fillStyle = y % 64 ? '#93693b' : '#a37b4b';
    g.fillRect(0, y, size, 30);
    g.fillStyle = 'rgba(0,0,0,0.25)';
    g.fillRect(0, y + 30, size, 2);
  }
  g.strokeStyle = '#5c4226';
  g.lineWidth = 14;
  g.strokeRect(7, 7, size - 14, size - 14);
  g.beginPath(); g.moveTo(10, 10); g.lineTo(size - 10, size - 10); g.stroke();
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function finish(c, repeat = true) {
  const t = new THREE.CanvasTexture(c);
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/** 골판 컨테이너 (가로 골) */
export function containerTexture(color) {
  const size = 256;
  const [c, g] = canvas(size);
  g.fillStyle = color;
  g.fillRect(0, 0, size, size);
  for (let x = 0; x < size; x += 16) {
    const grd = g.createLinearGradient(x, 0, x + 16, 0);
    grd.addColorStop(0, 'rgba(0,0,0,0.22)');
    grd.addColorStop(0.5, 'rgba(255,255,255,0.10)');
    grd.addColorStop(1, 'rgba(0,0,0,0.22)');
    g.fillStyle = grd;
    g.fillRect(x, 0, 16, size);
  }
  // 녹 · 얼룩
  for (let i = 0; i < 40; i++) {
    g.fillStyle = `rgba(${60 + Math.random() * 40},${30 + Math.random() * 20},10,${Math.random() * 0.18})`;
    g.fillRect(Math.random() * size, Math.random() * size, 4 + Math.random() * 30, 2 + Math.random() * 10);
  }
  g.fillStyle = 'rgba(0,0,0,0.35)';
  g.fillRect(0, 0, size, 6);
  g.fillRect(0, size - 6, size, 6);
  return finish(c);
}

export function brickTexture() {
  const size = 256;
  const [c, g] = canvas(size);
  g.fillStyle = '#6d6058';
  g.fillRect(0, 0, size, size);
  const bh = 32, bw = 64;
  for (let y = 0; y < size; y += bh) {
    const off = (y / bh) % 2 ? bw / 2 : 0;
    for (let x = -bw; x < size; x += bw) {
      const l = 40 + Math.random() * 14;
      g.fillStyle = `hsl(18, 22%, ${l}%)`;
      g.fillRect(x + off + 2, y + 2, bw - 4, bh - 4);
    }
  }
  return finish(c);
}

export function asphaltTexture() {
  const size = 256;
  const [c, g] = canvas(size);
  g.fillStyle = '#5a5d61';
  g.fillRect(0, 0, size, size);
  const img = g.getImageData(0, 0, size, size);
  for (let i = 0; i < img.data.length; i += 4) {
    const n = (Math.random() - 0.5) * 26;
    img.data[i] += n; img.data[i + 1] += n; img.data[i + 2] += n;
  }
  g.putImageData(img, 0, 0);
  for (let i = 0; i < 6; i++) {
    g.strokeStyle = 'rgba(30,30,30,0.35)';
    g.lineWidth = 1 + Math.random() * 2;
    g.beginPath();
    let x = Math.random() * size, y = Math.random() * size;
    g.moveTo(x, y);
    for (let k = 0; k < 5; k++) { x += (Math.random() - 0.5) * 60; y += (Math.random() - 0.5) * 60; g.lineTo(x, y); }
    g.stroke();
  }
  return finish(c);
}

/** 바닥 글씨 */
export function textTexture(text, { color = '#ffffff', font = 'bold 72px Pretendard, "Malgun Gothic", sans-serif' } = {}) {
  const [c0, g0] = canvas(16);
  g0.font = font;
  const w = Math.ceil(g0.measureText(text).width) + 24;
  const [c, g] = canvas(w, 100);
  g.font = font;
  g.fillStyle = color;
  g.textBaseline = 'middle';
  g.fillText(text, 12, 52);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  t.userData.aspect = w / 100;
  return t;
}

/** 총구 화염 */
export function flashTexture() {
  const size = 128;
  const [c, g] = canvas(size);
  const cx = size / 2;
  const grd = g.createRadialGradient(cx, cx, 0, cx, cx, cx);
  grd.addColorStop(0, 'rgba(255,255,230,1)');
  grd.addColorStop(0.25, 'rgba(255,210,120,0.9)');
  grd.addColorStop(0.6, 'rgba(255,140,40,0.35)');
  grd.addColorStop(1, 'rgba(255,100,0,0)');
  g.fillStyle = grd;
  g.translate(cx, cx);
  for (let i = 0; i < 6; i++) {
    g.rotate(Math.PI / 3);
    g.beginPath();
    g.moveTo(0, -6); g.lineTo(cx * 0.95, 0); g.lineTo(0, 6);
    g.fill();
  }
  g.beginPath(); g.arc(0, 0, cx * 0.42, 0, Math.PI * 2); g.fill();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** 탄흔 */
export function decalTexture() {
  const size = 64;
  const [c, g] = canvas(size);
  const cx = size / 2;
  const grd = g.createRadialGradient(cx, cx, 0, cx, cx, cx);
  grd.addColorStop(0, 'rgba(10,10,10,1)');
  grd.addColorStop(0.3, 'rgba(25,25,25,0.95)');
  grd.addColorStop(0.55, 'rgba(40,40,40,0.4)');
  grd.addColorStop(1, 'rgba(40,40,40,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, size, size);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** 표적 가슴 원 */
export function ringTexture() {
  const size = 128;
  const [c, g] = canvas(size);
  g.fillStyle = '#f3efe6';
  g.fillRect(0, 0, size, size);
  const cx = size / 2;
  for (let i = 5; i >= 1; i--) {
    g.beginPath();
    g.arc(cx, cx, i * 12, 0, Math.PI * 2);
    g.fillStyle = i % 2 ? '#d8452f' : '#f3efe6';
    g.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// ─────────────── 디자인 시안 반영용 추가 텍스처 ───────────────
const rnd = (a, b) => a + Math.random() * (b - a);

/** 디지털/얼룩 위장 무늬 (옷감) */
export function camoTexture(colors, { size = 256, blobs = 70 } = {}) {
  const [c, g] = canvas(size);
  g.fillStyle = colors[0];
  g.fillRect(0, 0, size, size);
  for (let i = 0; i < blobs; i++) {
    g.fillStyle = colors[1 + (i % (colors.length - 1))];
    const x = Math.random() * size, y = Math.random() * size, r = rnd(6, 22);
    g.beginPath();
    for (let k = 0; k < 7; k++) {
      const a = (k / 7) * Math.PI * 2;
      const rr = r * rnd(0.6, 1.3);
      // 타일 경계에서도 이어지도록 9칸 복제
      if (k === 0) g.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
      else g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
    }
    g.closePath();
    for (const dx of [-size, 0, size]) for (const dy of [-size, 0, size]) { g.save(); g.translate(dx, dy); g.fill(); g.restore(); }
  }
  // 천 결
  const img = g.getImageData(0, 0, size, size);
  for (let i = 0; i < img.data.length; i += 4) {
    const p = (i / 4) | 0;
    const n = (Math.random() - 0.5) * 14 + (((p % size) + ((p / size) | 0)) % 4 === 0 ? -6 : 0);
    img.data[i] += n; img.data[i + 1] += n; img.data[i + 2] += n;
  }
  g.putImageData(img, 0, 0);
  return finish(c);
}

/** 얼룩·물자국이 있는 콘크리트 패널 */
export function concreteTexture({ base = '#9a9890', size = 512, panels = 2 } = {}) {
  const [c, g] = canvas(size);
  g.fillStyle = base;
  g.fillRect(0, 0, size, size);
  const img = g.getImageData(0, 0, size, size);
  for (let i = 0; i < img.data.length; i += 4) {
    const n = (Math.random() - 0.5) * 22;
    img.data[i] += n; img.data[i + 1] += n; img.data[i + 2] += n * 0.9;
  }
  g.putImageData(img, 0, 0);
  // 큰 얼룩
  for (let i = 0; i < 26; i++) {
    const x = Math.random() * size, y = Math.random() * size, r = rnd(20, 90);
    const grd = g.createRadialGradient(x, y, 0, x, y, r);
    const dark = Math.random() < 0.7;
    grd.addColorStop(0, dark ? 'rgba(40,36,30,0.16)' : 'rgba(255,250,235,0.10)');
    grd.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grd;
    g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  // 위에서 흘러내린 물자국
  for (let i = 0; i < 40; i++) {
    const x = Math.random() * size, len = rnd(30, size * 0.6);
    const grd = g.createLinearGradient(0, 0, 0, len);
    grd.addColorStop(0, 'rgba(30,28,24,0.28)');
    grd.addColorStop(1, 'rgba(30,28,24,0)');
    g.fillStyle = grd;
    g.fillRect(x, 0, rnd(2, 7), len);
  }
  // 패널 이음새 + 거푸집 구멍
  const step = size / panels;
  g.fillStyle = 'rgba(20,20,20,0.45)';
  for (let k = 0; k <= panels; k++) {
    g.fillRect(k * step - 2, 0, 3, size);
    g.fillRect(0, k * step - 2, size, 3);
  }
  for (let px = 0; px < panels; px++) for (let py = 0; py < panels; py++) {
    for (const [ox, oy] of [[0.2, 0.2], [0.8, 0.2], [0.2, 0.8], [0.8, 0.8]]) {
      g.beginPath();
      g.arc((px + ox) * step, (py + oy) * step, 4, 0, Math.PI * 2);
      g.fill();
    }
  }
  // 바닥 쪽 때
  const bot = g.createLinearGradient(0, size * 0.75, 0, size);
  bot.addColorStop(0, 'rgba(35,30,25,0)');
  bot.addColorStop(1, 'rgba(35,30,25,0.35)');
  g.fillStyle = bot;
  g.fillRect(0, size * 0.75, size, size * 0.25);
  return finish(c);
}

/** 건물 외벽 (층마다 창문). 한 장 = 가로 4칸 × 4층 */
export function facadeTexture({ base = '#8d8a82', win = '#2a3038', lit = 0.12, broken = 0.12, size = 512 } = {}) {
  const [c, g] = canvas(size);
  g.fillStyle = base;
  g.fillRect(0, 0, size, size);
  const img = g.getImageData(0, 0, size, size);
  for (let i = 0; i < img.data.length; i += 4) {
    const n = (Math.random() - 0.5) * 18;
    img.data[i] += n; img.data[i + 1] += n; img.data[i + 2] += n;
  }
  g.putImageData(img, 0, 0);
  const cell = size / 4;
  for (let fy = 0; fy < 4; fy++) {
    // 층 띠
    g.fillStyle = 'rgba(0,0,0,0.18)';
    g.fillRect(0, fy * cell + cell - 10, size, 6);
    for (let fx = 0; fx < 4; fx++) {
      const x = fx * cell + cell * 0.2, y = fy * cell + cell * 0.22, w = cell * 0.6, h = cell * 0.52;
      const r = Math.random();
      g.fillStyle = r < lit ? '#c9a86a' : r < lit + broken ? '#101215' : win;
      g.fillRect(x, y, w, h);
      if (r >= lit + broken) {
        const grd = g.createLinearGradient(x, y, x + w, y + h);
        grd.addColorStop(0, 'rgba(180,200,220,0.28)');
        grd.addColorStop(0.5, 'rgba(180,200,220,0.02)');
        grd.addColorStop(1, 'rgba(180,200,220,0.16)');
        g.fillStyle = grd;
        g.fillRect(x, y, w, h);
        g.fillStyle = 'rgba(0,0,0,0.5)';
        g.fillRect(x + w / 2 - 1, y, 2, h);
      }
      g.fillStyle = 'rgba(0,0,0,0.35)';
      g.fillRect(x - 3, y + h, w + 6, 4); // 창턱 그림자
      // 창 아래 물자국
      const st = g.createLinearGradient(0, y + h, 0, y + h + cell * 0.4);
      st.addColorStop(0, 'rgba(25,22,20,0.3)');
      st.addColorStop(1, 'rgba(25,22,20,0)');
      g.fillStyle = st;
      g.fillRect(x + 4, y + h + 4, w - 8, cell * 0.4);
    }
  }
  return finish(c);
}

/** 벽 스프레이 표식 (예: "A ←") */
export function sprayTexture(text, color = '#c8352c') {
  const [c, g] = canvas(512, 256);
  g.font = 'bold 210px Impact, "Arial Black", sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = color;
  g.shadowColor = color;
  g.shadowBlur = 10;
  g.globalAlpha = 0.85;
  g.fillText(text, 256, 132);
  // 흘러내림
  g.shadowBlur = 0;
  for (let i = 0; i < 9; i++) {
    g.fillRect(rnd(140, 372), rnd(150, 200), 3, rnd(20, 60));
  }
  // 긁힘
  g.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 400; i++) g.fillRect(Math.random() * 512, Math.random() * 256, 2, 2);
  return finish(c, false);
}

/** 광고판 (게임 로고) */
export function billboardTexture(title = 'PROJECT STRIKE', sub = 'ONLINE FPS') {
  const [c, g] = canvas(1024, 384);
  const bg = g.createLinearGradient(0, 0, 0, 384);
  bg.addColorStop(0, '#3a4048');
  bg.addColorStop(1, '#22262c');
  g.fillStyle = bg;
  g.fillRect(0, 0, 1024, 384);
  g.font = `italic 900 ${title.length > 11 ? 112 : 150}px "Arial Black", Impact, sans-serif`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const tg = g.createLinearGradient(0, 120, 0, 250);
  tg.addColorStop(0, '#f2f4f6');
  tg.addColorStop(0.5, '#9aa3ad');
  tg.addColorStop(0.52, '#5c646d');
  tg.addColorStop(1, '#c9d0d6');
  g.fillStyle = tg;
  g.fillText(title, 512, 175);
  g.font = 'bold 44px "Arial", sans-serif';
  g.fillStyle = '#e0a43a';
  g.fillText(sub, 512, 300);
  // 낡음
  for (let i = 0; i < 60; i++) {
    g.fillStyle = `rgba(20,18,15,${Math.random() * 0.25})`;
    g.fillRect(Math.random() * 1024, Math.random() * 384, rnd(10, 80), rnd(3, 30));
  }
  g.strokeStyle = '#15171a';
  g.lineWidth = 16;
  g.strokeRect(8, 8, 1008, 368);
  return finish(c, false);
}
