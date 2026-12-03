// 공용 수학 유틸 (결정적 난수 포함)

export const DEG = Math.PI / 180;
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const approach = (v, target, step) =>
  v < target ? Math.min(target, v + step) : Math.max(target, v - step);

/** 시드 기반 난수 (클라이언트·서버가 같은 탄 퍼짐을 계산하기 위해 사용) */
export function mulberry32(seed) {
  let a = seed | 0;
  return function () {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hash32(...nums) {
  let h = 2166136261;
  for (const n of nums) {
    h ^= n | 0;
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/**
 * 시점 각도 → 방향 벡터.
 * yaw=0 이면 -Z 방향을 보고, yaw 가 커지면 왼쪽으로 돈다 (Three.js 카메라 'YXZ' 회전과 동일).
 * pitch 가 양수면 위를 본다.
 */
export function dirFromAngles(yaw, pitch, out = { x: 0, y: 0, z: 0 }) {
  const cp = Math.cos(pitch);
  out.x = -Math.sin(yaw) * cp;
  out.y = Math.sin(pitch);
  out.z = -Math.cos(yaw) * cp;
  return out;
}
