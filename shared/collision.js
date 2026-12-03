// 맵 충돌: 축 정렬 상자(AABB) 목록 + 레이캐스트
// 박스 형식: { min:[x,y,z], max:[x,y,z], mat }
// 상자 수가 수백 개 이하라 전체 순회로 충분하다. 맵이 커지면 격자 분할을 여기에 추가.

const EPS = 1e-4;

export class CollisionWorld {
  constructor(boxes) {
    this.boxes = boxes;
  }

  /** 주어진 AABB 와 '겹치는' 상자 목록 (면이 맞닿기만 한 경우는 제외) */
  query(minX, minY, minZ, maxX, maxY, maxZ, out = []) {
    out.length = 0;
    for (const b of this.boxes) {
      if (
        minX < b.max[0] - EPS && maxX > b.min[0] + EPS &&
        minY < b.max[1] - EPS && maxY > b.min[1] + EPS &&
        minZ < b.max[2] - EPS && maxZ > b.min[2] + EPS
      ) out.push(b);
    }
    return out;
  }

  /** 가장 가까운 상자와의 교차. 없으면 null */
  raycast(o, d, maxDist) {
    let best = null;
    let bestT = maxDist;
    const hit = { axis: 0, sign: 0 };
    for (const b of this.boxes) {
      const t = rayAABB(o, d, b.min, b.max, bestT, hit);
      if (t >= 0 && t < bestT) {
        bestT = t;
        const n = [0, 0, 0];
        n[hit.axis] = hit.sign;
        best = { t, box: b, normal: n };
      }
    }
    return best;
  }
}

/**
 * 레이-AABB 교차 (slab 방식). 교차 거리 t 를 반환, 없으면 -1.
 * hitOut.axis / hitOut.sign 에 들어간 면의 법선을 기록. 레이 시작점이 상자 안이면 -1.
 */
export function rayAABB(o, d, min, max, maxT, hitOut) {
  const O = [o.x, o.y, o.z];
  const D = [d.x, d.y, d.z];
  let tmin = 0;
  let tmax = maxT;
  let axis = -1;
  let sign = 0;
  for (let i = 0; i < 3; i++) {
    if (Math.abs(D[i]) < 1e-12) {
      if (O[i] < min[i] || O[i] > max[i]) return -1;
      continue;
    }
    const inv = 1 / D[i];
    let t1 = (min[i] - O[i]) * inv;
    let t2 = (max[i] - O[i]) * inv;
    let s = -1; // min 면으로 들어감 → 법선 -축
    if (t1 > t2) { const tt = t1; t1 = t2; t2 = tt; s = 1; }
    if (t1 > tmin) { tmin = t1; axis = i; sign = s; }
    if (t2 < tmax) tmax = t2;
    if (tmin > tmax) return -1;
  }
  if (axis === -1) return -1;
  if (hitOut) { hitOut.axis = axis; hitOut.sign = sign; }
  return tmin;
}

/** 맵 정의용 도우미: 중심 x,z / 크기 w(x) d(z) h(y) / 바닥 높이 y0 */
export function B(cx, cz, w, d, h, y0 = 0, mat = 'concrete') {
  return {
    min: [cx - w / 2, y0, cz - d / 2],
    max: [cx + w / 2, y0 + h, cz + d / 2],
    mat,
  };
}
