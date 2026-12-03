// 컨테이너 야드 — 네오포트 항만. 팀 데스매치 / 개인전용 중형 맵 (화이트박스 + 컨테이너 재질)
// 좌표: x -38~38 (레드 스폰 서쪽, 블루 스폰 동쪽), z -30~30
// 3 레인: 북쪽(창고 건물), 가운데(크레인 광장), 남쪽(창고 건물). 공정성을 위해 원점 기준 180° 대칭.

import { B } from '../collision.js';

const boxes = [];
const add = (...a) => boxes.push(B(...a));
/** 원점 대칭 쌍으로 추가 (x,z) ↔ (-x,-z) */
const S = (cx, cz, w, d, h, y0 = 0, mat = 'concrete') => {
  add(cx, cz, w, d, h, y0, mat);
  add(-cx, -cz, w, d, h, y0, mat);
};

const CL = 6.1;   // 컨테이너 길이
const CW = 2.45;  // 컨테이너 폭
const CH = 2.6;   // 컨테이너 높이

// 바닥 · 외곽 담장
add(0, 0, 80, 64, 1, -1, 'asphalt');
add(0, -30.5, 78, 1, 6, 0, 'wall');
add(0, 30.5, 78, 1, 6, 0, 'wall');
add(-38.5, 0, 1, 62, 6, 0, 'wall');
add(38.5, 0, 1, 62, 6, 0, 'wall');

// ── 스폰 구역 엄폐물 ──
S(-30, 7, 1.4, 1.4, 1.4, 0, 'crate');
S(-30, -6, 1.2, 3.5, 1.1, 0, 'concrete');
S(-33.5, 15, CW, CL, CH, 0, 'cont_g');
S(-33.5, 15, CW, CL, CH, CH, 'cont_r');

// ── 가운데 레인 / 북쪽 레인 사이 컨테이너 벽 (틈이 연결 통로) ──
S(-25, 11.2, CL, CW, CH * 2, 0, 'cont_r');
S(-15, 11.2, CL, CW, CH, 0, 'cont_b');
S(-15, 11.2, CL, CW, CH, CH, 'cont_y');
S(-3, 11.2, CL, CW, CH * 2, 0, 'cont_g');
S(9, 11.2, CL, CW, CH, 0, 'cont_y');
S(19, 11.2, CL, CW, CH * 2, 0, 'cont_b');

// ── 가운데 레인: 크레인 광장 ──
S(-5, 6, 0.9, 0.9, 10, 0, 'steel');     // 크레인 다리
S(5, 6, 0.9, 0.9, 10, 0, 'steel');
S(0, 6, 11, 0.9, 1.0, 9.5, 'steel');    // 크레인 상부 보
add(0, 0, 0.9, 12.9, 1.0, 10.5, 'steel');
S(-10, 2, CW, CL, CH, 0, 'cont_b');     // 세로로 놓인 컨테이너
S(-3, -1.5, 1.2, 1.2, 1.2, 0, 'crate');
S(-2.2, -0.3, 1.0, 1.0, 0.9, 0, 'crate');
S(-18, -4, 1.5, 1.5, 0.9, 0, 'crate');
S(-22, 3, 2, 2, 1.1, 0, 'crate');
S(-14, -6, 0.5, 4, 1.1, 0, 'concrete'); // 낮은 방벽 (앉으면 숨음)
S(-27, -1, 0.5, 4, 1.1, 0, 'concrete');

// ── 북쪽 레인: 창고 건물 (x -10~2, z 19~29) ──
S(-4, 28.8, 12, 0.4, 4, 0, 'brick');               // 북벽
S(-8, 19.2, 4, 0.4, 4, 0, 'brick');                 // 남벽 (문 x -6~-3)
S(-0.5, 19.2, 5, 0.4, 4, 0, 'brick');
S(-10, 20.5, 0.4, 3, 4, 0, 'brick');                // 서벽 (문 z 22~25)
S(-10, 27, 0.4, 4, 4, 0, 'brick');
S(2, 20.5, 0.4, 3, 4, 0, 'brick');                  // 동벽 (창문 z 22~25)
S(2, 27, 0.4, 4, 4, 0, 'brick');
S(2, 23.5, 0.4, 3, 1.1, 0, 'brick');
S(2, 23.5, 0.4, 3, 1.6, 2.4, 'brick');
S(-4.5, 19.2, 3, 0.4, 1.2, 2.8, 'brick');           // 문 위 상인방
S(-10, 23.5, 0.4, 3, 1.2, 2.8, 'brick');
S(-4, 24, 12.4, 10.2, 0.3, 4.0, 'roof');            // 지붕
S(-7, 26.5, 1.2, 1.2, 1.2, 0, 'crate');             // 내부 상자
S(-1, 22.2, 1.6, 1.6, 0.9, 0, 'crate');
S(-7.5, 21.5, 0.8, 0.8, 0.9, 0, 'crate');

// ── 북쪽 레인 야적장 ──
S(12, 20, CL, CW, CH, 0, 'cont_g');
S(20, 25, CW, CL, CH, 0, 'cont_y');
S(-22, 22, CW, CL, CH * 2, 0, 'cont_b');
S(26, 16, 1.2, 1.2, 1.2, 0, 'crate');
S(-28, 18.5, 1.5, 1.5, 0.9, 0, 'crate');
S(-16, 16.5, 1.3, 1.3, 1.3, 0, 'crate');
S(6.5, 15.5, 1.0, 3, 1.1, 0, 'concrete');
S(30, 22, 1.4, 1.4, 1.4, 0, 'crate');

const RED_YAW = -Math.PI / 2; // +X 를 봄
const BLUE_YAW = Math.PI / 2; // -X 를 봄

const spawns = {
  red: [-8, -4, 0, 4, 8].map((z) => ({ x: -35, z, yaw: RED_YAW })),
  blue: [8, 4, 0, -4, -8].map((z) => ({ x: 35, z, yaw: BLUE_YAW })),
  ffa: [
    { x: -35, z: 0, yaw: RED_YAW }, { x: 35, z: 0, yaw: BLUE_YAW },
    { x: -4, z: 24, yaw: 0 }, { x: 4, z: -24, yaw: Math.PI },
    { x: -20, z: -2, yaw: RED_YAW }, { x: 20, z: 2, yaw: BLUE_YAW },
    { x: 0, z: 16, yaw: RED_YAW }, { x: 0, z: -16, yaw: BLUE_YAW },
    { x: -30, z: 25, yaw: Math.PI }, { x: 30, z: -25, yaw: 0 },
    { x: -30, z: -24, yaw: 0 }, { x: 30, z: 24, yaw: Math.PI },
  ],
};

export const YARD_MAP = {
  id: 'yard',
  name: '컨테이너 야드',
  desc: '쌓인 컨테이너 사이 골목과 크레인 광장. 세 갈래 길이 만나는 항만.',
  modes: ['tdm', 'ffa'],
  bounds: { minX: -38, maxX: 38, minZ: -30, maxZ: 30 },
  boxes,
  spawns,
  labels: [
    { text: 'RED', x: -35, z: 12, size: 2.2, color: 'rgba(255,90,78,0.8)', yaw: RED_YAW },
    { text: 'BLUE', x: 35, z: -12, size: 2.2, color: 'rgba(78,162,255,0.8)', yaw: BLUE_YAW },
  ],
  // 벽 스프레이 표식 (A = 북쪽 레인, B = 크레인 광장, C = 남쪽 레인). 그림 전용, 판정과 무관.
  sprays: [
    { text: '← A', x: -15, y: 1.5, z: 9.96, yaw: Math.PI, size: 1.6, color: '#c8352c' },
    { text: 'C →', x: 15, y: 1.5, z: -9.96, yaw: 0, size: 1.6, color: '#c8352c' },
    { text: 'A', x: -28, y: 2.6, z: 29.98, yaw: Math.PI, size: 3, color: '#c8352c' },
    { text: 'A', x: 28, y: 2.6, z: 29.98, yaw: Math.PI, size: 3, color: '#c8352c' },
    { text: 'C', x: -28, y: 2.6, z: -29.98, yaw: 0, size: 3, color: '#c8352c' },
    { text: 'C', x: 28, y: 2.6, z: -29.98, yaw: 0, size: 3, color: '#c8352c' },
    { text: 'B', x: -37.98, y: 2.6, z: -2, yaw: Math.PI / 2, size: 3, color: '#e0a43a' },
    { text: 'B', x: 37.98, y: 2.6, z: 2, yaw: -Math.PI / 2, size: 3, color: '#e0a43a' },
  ],
  sky: '#c9d2d8',
  skyLook: { top: '#4f7aa6', horizon: '#cfd6da', ground: '#8f969b', sun: '#ffdcae' },
  sun: [30, 34, 18],
};
