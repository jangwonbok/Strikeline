// 캐릭터 히트박스 — 모든 캐릭터 동일. 발바닥 기준 로컬 좌표, 앞쪽 = -Z (yaw 0 일 때)
// 앉으면 높이 방향으로만 줄어든다 (HEIGHT_CROUCH / HEIGHT_STAND 비율).

import { PLAYER } from './constants.js';
import { rayAABB } from './collision.js';

export const HIT_PARTS = [
  { part: 'head', type: 'sphere', c: [0, 1.58, 0], r: 0.15 },
  { part: 'body', type: 'box', min: [-0.25, 0.86, -0.16], max: [0.25, 1.46, 0.16] },
  { part: 'legs', type: 'box', min: [-0.2, 0, -0.14], max: [0.2, 0.86, 0.14] },
  // 팔은 몸통 옆 (피해 배율은 다리와 같음)
  { part: 'legs', type: 'box', min: [-0.38, 0.9, -0.1], max: [-0.25, 1.42, 0.1] },
  { part: 'legs', type: 'box', min: [0.25, 0.9, -0.1], max: [0.38, 1.42, 0.1] },
];

export const crouchScale = (c) => 1 + (PLAYER.HEIGHT_CROUCH / PLAYER.HEIGHT_STAND - 1) * c;

const tmpMin = [0, 0, 0];
const tmpMax = [0, 0, 0];

/**
 * 레이가 엔티티 {x,y,z,yaw,crouch} 의 히트박스에 맞는지 검사.
 * @returns { t, part } 또는 null (maxT 보다 먼 것은 무시)
 */
export function rayEntity(o, d, e, maxT) {
  // 빠른 제외: 엔티티 중심에서 레이까지 거리가 1.3m 넘으면 패스
  const cx = e.x - o.x, cy = e.y + 0.9 - o.y, cz = e.z - o.z;
  const along = cx * d.x + cy * d.y + cz * d.z;
  if (along < -1.5 || along > maxT + 1.5) return null;
  const px = cx - d.x * along, py = cy - d.y * along, pz = cz - d.z * along;
  if (px * px + py * py + pz * pz > 1.3 * 1.3) return null;

  // 엔티티 로컬 좌표로 변환 (yaw 역회전)
  const c = Math.cos(e.yaw), s = Math.sin(e.yaw);
  const rx = o.x - e.x, ry = o.y - e.y, rz = o.z - e.z;
  const lo = { x: rx * c - rz * s, y: ry, z: rx * s + rz * c };
  const ld = { x: d.x * c - d.z * s, y: d.y, z: d.x * s + d.z * c };
  const k = crouchScale(e.crouch || 0);

  let best = null;
  let bestT = maxT;
  for (const p of HIT_PARTS) {
    let t;
    if (p.type === 'sphere') {
      t = raySphere(lo, ld, p.c[0], p.c[1] * k, p.c[2], p.r);
    } else {
      tmpMin[0] = p.min[0]; tmpMin[1] = p.min[1] * k; tmpMin[2] = p.min[2];
      tmpMax[0] = p.max[0]; tmpMax[1] = p.max[1] * k; tmpMax[2] = p.max[2];
      t = rayAABB(lo, ld, tmpMin, tmpMax, bestT, null);
    }
    if (t >= 0 && t < bestT) { bestT = t; best = p.part; }
  }
  return best ? { t: bestT, part: best } : null;
}

function raySphere(o, d, cx, cy, cz, r) {
  const ox = o.x - cx, oy = o.y - cy, oz = o.z - cz;
  const b = ox * d.x + oy * d.y + oz * d.z;
  const c = ox * ox + oy * oy + oz * oz - r * r;
  const disc = b * b - c;
  if (disc < 0) return -1;
  const t = -b - Math.sqrt(disc);
  return t >= 0 ? t : -1;
}
