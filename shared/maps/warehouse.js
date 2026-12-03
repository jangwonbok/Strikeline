// 웨어하우스 — 사용자 디자인 시안의 맵. 베이지 콘크리트 창고 건물 · 파란 컨테이너 · 나무 상자 · A/B 구역.
// 동선(3 레인, 원점 대칭)은 검증된 컨테이너 야드 배치를 그대로 쓰고, 재질과 소품만 시안에 맞춰 바꾼다.
// 좌표: x -38~38 (레드 서쪽, 블루 동쪽), z -30~30
import { B } from '../collision.js';
import { YARD_MAP } from './yard.js';

// 야드 재질 → 웨어하우스 재질
const REMAP = {
  asphalt: 'ground',
  wall: 'cwall',
  brick: 'cwall',
  roof: 'iron',
  concrete: 'cwall_low',
  cont_r: 'bldg',       // 높이 2단 컨테이너 자리 → 콘크리트 건물 벽
  cont_g: 'bldg',
  cont_y: 'cont_b',
  cont_b: 'cont_b',
  crate: 'crate',
  steel: 'cwall',
};

const boxes = [];
for (const b of YARD_MAP.boxes) {
  // 크레인 상부 보는 빼고 다리는 콘크리트 기둥으로
  if (b.mat === 'steel' && b.min[1] > 5) continue;
  boxes.push({ min: [...b.min], max: [...b.max], mat: REMAP[b.mat] || b.mat });
}

// 단층 컨테이너 일부는 녹슨 빨간 컨테이너로 (시안 배경의 색 포인트)
let flip = 0;
for (const b of boxes) if (b.mat === 'cont_b' && b.min[1] === 0 && (flip++ % 3 === 2)) b.mat = 'cont_r';

const add = (...a) => boxes.push(B(...a));
const S = (cx, cz, w, d, h, y0 = 0, mat) => { add(cx, cz, w, d, h, y0, mat); add(-cx, -cz, w, d, h, y0, mat); };

// 소품 (실제 3D 모델로 그림): 긴 나무 상자 · 콘크리트 방벽 · 드럼통. 크기는 모델 비율에 맞춤
const CRATE = [0.8, 0.66, 1.75];      // 폭, 높이, 길이
const BARRIER = [1.55, 0.82, 0.64];
const BARREL = [0.56, 0.87];
S(-31.5, 2.0, CRATE[0], CRATE[2], CRATE[1], 0, 'm_crate');
S(-31.5, 2.0, CRATE[0], CRATE[2], CRATE[1], CRATE[1], 'm_crate');
S(-6.5, 3.2, BARRIER[0], BARRIER[2], BARRIER[1], 0, 'm_barrier');
S(-12, 6.6, BARRIER[0], BARRIER[2], BARRIER[1], 0, 'm_barrier');
S(-20.5, 8.6, BARREL[0], BARREL[0], BARREL[1], 0, 'm_barrel');
S(-19.8, 8.9, BARREL[0], BARREL[0], BARREL[1], 0, 'm_barrel');
S(-26, 26.5, CRATE[2], CRATE[0], CRATE[1], 0, 'm_crate');
S(14, 26, BARREL[0], BARREL[0], BARREL[1], 0, 'm_barrel');
S(-12.5, 22.5, BARRIER[0], BARRIER[2], BARRIER[1], 0, 'm_barrier');

// 실사 소품의 충돌 상자 (그림은 client/render/AlleyDecor.js 가 같은 자리에 모델로 그림). mat 'prop' = 상자는 안 그림
S(-34.2, -22, 1.79, 4.38, 1.41, 0, 'prop');        // 덮개 씌운 차
S(-16.5, 29.785, 0.92, 0.43, 1.12, 0, 'prop');     // 분전함 (북쪽 담장)
S(-37.785, -17.5, 0.43, 0.92, 1.12, 0, 'prop');    // 분전함 (서쪽 담장)
S(-11.415, 2, 0.43, 0.92, 1.12, 0, 'prop');        // 분전함 (컨테이너 옆)

const RED_YAW = -Math.PI / 2;
const BLUE_YAW = Math.PI / 2;

export const WAREHOUSE_MAP = {
  id: 'warehouse',
  name: '웨어하우스',
  desc: '컨테이너와 창고를 활용한 전투 맵',
  modes: ['tdm', 'ffa'],
  bounds: YARD_MAP.bounds,
  boxes,
  spawns: YARD_MAP.spawns,
  labels: [
    { text: 'RED', x: -35, z: 12, size: 2.2, color: 'rgba(255,90,78,0.7)', yaw: RED_YAW },
    { text: 'BLUE', x: 35, z: -12, size: 2.2, color: 'rgba(78,162,255,0.7)', yaw: BLUE_YAW },
  ],
  // 벽 스프레이 (A = 북쪽 창고, B = 남쪽 창고). 그림 전용.
  sprays: [
    { text: '← A', x: -15, y: 1.6, z: 9.96, yaw: Math.PI, size: 1.8, color: '#b8322a' },
    { text: 'B →', x: 15, y: 1.6, z: -9.96, yaw: 0, size: 1.8, color: '#b8322a' },
    { text: 'A', x: -28, y: 2.8, z: 29.98, yaw: Math.PI, size: 3.2, color: '#b8322a' },
    { text: 'A', x: 28, y: 2.8, z: 29.98, yaw: Math.PI, size: 3.2, color: '#b8322a' },
    { text: 'B', x: -28, y: 2.8, z: -29.98, yaw: 0, size: 3.2, color: '#b8322a' },
    { text: 'B', x: 28, y: 2.8, z: -29.98, yaw: 0, size: 3.2, color: '#b8322a' },
    { text: 'A →', x: -37.98, y: 2.0, z: 8, yaw: Math.PI / 2, size: 2, color: '#b8322a' },
    { text: '← B', x: 37.98, y: 2.0, z: -8, yaw: -Math.PI / 2, size: 2, color: '#b8322a' },
  ],
  sky: '#c6d2dc',
  skyLook: { top: '#5b8fc4', horizon: '#d9dcd6', ground: '#a59a86', sun: '#ffe2b8' },
  sun: [26, 40, 16],
  city: { palette: 'beige' },
  // 방 대기실 미리보기 카메라 (시안처럼 창고 골목을 눈높이에서)
  preview: { pos: [-31, 2.4, -6], look: [-10, 3.2, 2] },
};
