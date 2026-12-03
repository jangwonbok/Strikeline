// 투척 무기 (수류탄·연막탄) — 규칙·수치는 여기서만 조정한다. Three.js 의존 없음.
// 무기 슬롯 4(세열 수류탄)·5(연막탄)로 모든 병사에게 지급된다 (보관함·상점 목록과는 별개).
// 조작: 좌클릭을 누르면 안전핀을 뽑고, 떼면 던진다(멀리). 우클릭은 낮게 굴리듯 짧게 던진다.

export const THROWABLES = {
  he: {
    id: 'he', name: '세열 수류탄', short: 'HE', kind: 'throw', type: 'he', slot: 3, price: 0,
    desc: '일정 시간 뒤 폭발. 가까울수록 큰 피해, 벽 뒤는 안전.',
    count: 1,          // 목숨당 지급 개수
    drawTime: 0.45,    // 꺼내기
    pinTime: 0.3,      // 핀 뽑는 최소 시간 (이보다 빨리 떼도 이 시간 뒤에 던짐)
    recoverTime: 0.45, // 던진 뒤 손을 거두는 시간
    throwSpeed: 18,    // 좌클릭 던지기 초속 (m/s)
    lobSpeed: 8,       // 우클릭 짧게 던지기
    fuse: 1.8,         // 던진 뒤 폭발까지 (초)
    radius: 7,         // 피해 반경 (m)
    innerRadius: 1.5,  // 이 안은 최대 피해
    damageMax: 110,
    damageMin: 8,      // 반경 끝 피해
    selfMul: 0.5,      // 자기 수류탄에 맞으면 피해 배율
    moveMul: 1.0, adsMoveMul: 1.0,
  },
  smoke: {
    id: 'smoke', name: '연막탄', short: 'SMOKE', kind: 'throw', type: 'smoke', slot: 4, price: 0,
    desc: '터지면 큰 연막이 퍼져 시야를 가린다.',
    count: 1,
    drawTime: 0.45, pinTime: 0.3, recoverTime: 0.45,
    throwSpeed: 16, lobSpeed: 7.5,
    fuse: 1.5,         // 던진 뒤 연막이 나오기까지 (굴러가는 중이면 멈출 때까지 최대 +1.5초)
    radius: 5.2,       // 다 퍼졌을 때 연막 반경 (m) — 범위 조절
    density: 0.9,      // 연막 짙기 0~1 — 화면 표현 불투명도, 1 이면 완전히 가림 (시야 차단 판정은 반경 안이면 차단)
    growTime: 1.6,     // 퍼지는 시간
    duration: 15,      // 연막 유지 (퍼짐 포함, 사라짐 제외)
    fadeTime: 2.5,     // 옅어지며 사라지는 시간
    moveMul: 1.0, adsMoveMul: 1.0,
  },
};

export const THROW_IDS = ['he', 'smoke'];

// 날아가는 수류탄 물리
export const GRENADE = {
  GRAVITY: 15,      // 게임감 위해 실제(9.8)보다 조금 크게 — 포물선이 짧고 또렷
  BOUNCE: 0.4,      // 튕길 때 법선 방향 속도 유지 비율
  FRICTION: 0.7,    // 튕길 때 면 방향 속도 유지 비율
  REST: 0.8,        // 이보다 느리게 바닥에 닿으면 멈춤 (m/s)
  UP_BIAS: 0.12,    // 던질 때 살짝 위로 (라디안 근사)
};

/** 폭발 중심에서 dist 만큼 떨어진 대상의 피해 (가림 판정은 Match 에서) */
export function heDamage(def, dist) {
  if (dist >= def.radius) return 0;
  if (dist <= def.innerRadius) return def.damageMax;
  const t = (dist - def.innerRadius) / (def.radius - def.innerRadius);
  return Math.round(def.damageMax + (def.damageMin - def.damageMax) * Math.pow(t, 0.8));
}

/** 연막의 현재 반경 (0 이면 아직/이미 없음). sm = { t0, def } */
export function smokeRadius(sm, time) {
  const d = sm.def;
  const age = time - sm.t0;
  if (age < 0 || age > d.duration + d.fadeTime) return 0;
  const grow = Math.min(1, age / d.growTime);
  const r = d.radius * (1 - Math.pow(1 - grow, 2.2));
  // 사라질 때는 반경이 줄면서 옅어짐 (마지막 1/3 은 판정상 더 이상 가리지 않음)
  if (age > d.duration) return r * Math.max(0, 1 - (age - d.duration) / (d.fadeTime * 0.66));
  return r;
}

/** 선분 a→b 가 연막 구 안을 지나는지 (시야 차단). 연막 중심은 바닥에서 조금 위. */
export function segmentBlockedBySmoke(smokes, a, b, time) {
  for (const sm of smokes) {
    const r = smokeRadius(sm, time) * 0.92;
    if (r < 0.8) continue;
    const cx = sm.x, cy = sm.y + r * 0.45, cz = sm.z;
    const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z;
    const len2 = dx * dx + dy * dy + dz * dz || 1e-6;
    let t = ((cx - a.x) * dx + (cy - a.y) * dy + (cz - a.z) * dz) / len2;
    t = Math.max(0, Math.min(1, t));
    const px = a.x + dx * t - cx, py = (a.y + dy * t - cy) * 1.35, pz = a.z + dz * t - cz; // 위아래로 납작한 타원체
    if (px * px + py * py + pz * pz < r * r) return true;
  }
  return false;
}
