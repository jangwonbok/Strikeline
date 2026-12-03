// 무기 데이터 — 수치 조정은 이 파일에서만 한다. 이름은 사용자 디자인 시안(실존 총기명)을 따른다.
// price: 상점 가격(코인). 0 이면 기본 지급.
// spread: 기본 탄 퍼짐(도), recoil: 발사 순서별 반동 [위(도), 오른쪽(도)]

const SPREAD_MUL = { stand: 1, walk: 1.8, run: 4, air: 9, crouch: 0.7, ads: 0.5 };

function pattern(n, fn) {
  const p = [];
  for (let i = 0; i < n; i++) p.push(fn(i));
  return p;
}

export const CATEGORIES = [
  { id: 'all', name: '전체' },
  { id: 'rifle', name: '돌격소총' },
  { id: 'smg', name: '기관단총' },
  { id: 'sniper', name: '저격소총' },
  { id: 'shotgun', name: '산탄총' },
  { id: 'pistol', name: '권총' },
  { id: 'melee', name: '근접무기' },
];

export const WEAPONS = {
  vk9: {
    id: 'vk9', name: 'AK-47', short: 'AK-47', kind: 'rifle', slot: 0, price: 0,
    desc: '높은 공격력을 가진 전설적인 돌격소총. 헤드샷 한 방, 반동은 강한 편.',
    auto: true, damage: 34, rpm: 600, mag: 30, reserve: 90,
    reloadTime: 2.4, drawTime: 0.6,
    headMul: 4, bodyMul: 1, limbMul: 0.75,
    rangeStart: 30, rangeEnd: 80, rangeMin: 0.6,
    spread: 0.22, spreadMul: SPREAD_MUL, firstShotMul: 0.4,
    bloom: 0.06, bloomMax: 0.9, bloomDecay: 4,
    recoil: pattern(30, (i) => [i < 10 ? 0.62 - i * 0.03 : 0.14, i < 5 ? 0.02 : Math.sin((i - 5) * 0.55) * 0.32]),
    recoilMax: 9, recoverDelay: 0.1, recoverRate: 14, resetTime: 0.32,
    moveMul: 0.95, adsMoveMul: 0.8, adsFov: 1.3,
    look: { body: '#2a2c2f', accent: '#1fcab9', furniture: '#7a4a2a', wood: true, style: 'ak', length: 1 },
  },
  ark: {
    id: 'ark', name: 'M4A1', short: 'M4A1', kind: 'rifle', slot: 0, price: 0,
    desc: '빠른 연사와 약한 반동의 표준 돌격소총. 한 발 피해는 낮다.',
    auto: true, damage: 31, rpm: 680, mag: 30, reserve: 90,
    reloadTime: 2.2, drawTime: 0.55,
    headMul: 4, bodyMul: 1, limbMul: 0.75,
    rangeStart: 25, rangeEnd: 70, rangeMin: 0.6,
    spread: 0.2, spreadMul: SPREAD_MUL, firstShotMul: 0.4,
    bloom: 0.05, bloomMax: 0.8, bloomDecay: 4.5,
    recoil: pattern(30, (i) => [i < 10 ? 0.48 - i * 0.025 : 0.1, i < 4 ? -0.02 : Math.sin((i - 4) * 0.6) * -0.26]),
    recoilMax: 7, recoverDelay: 0.09, recoverRate: 15, resetTime: 0.3,
    moveMul: 0.96, adsMoveMul: 0.8, adsFov: 1.3,
    look: { body: '#2c2f33', accent: '#4ea2ff', furniture: '#232527', length: 0.95 },
  },
  hornet: {
    id: 'hornet', name: 'MP5', short: 'MP5', kind: 'smg', slot: 0, price: 0,
    desc: '근거리 제압용 기관단총. 이동이 빠르고 연사가 매우 빠르다.',
    auto: true, damage: 26, rpm: 850, mag: 35, reserve: 105,
    reloadTime: 2.0, drawTime: 0.45,
    headMul: 3, bodyMul: 1, limbMul: 0.8,
    rangeStart: 12, rangeEnd: 40, rangeMin: 0.5,
    spread: 0.38, spreadMul: { ...SPREAD_MUL, run: 2.2, walk: 1.4, air: 5 }, firstShotMul: 0.6,
    bloom: 0.05, bloomMax: 1.2, bloomDecay: 4,
    recoil: pattern(35, (i) => [i < 8 ? 0.36 : 0.12, Math.sin(i * 0.9) * 0.22]),
    recoilMax: 6, recoverDelay: 0.08, recoverRate: 16, resetTime: 0.28,
    moveMul: 1.0, adsMoveMul: 0.85, adsFov: 1.2,
    look: { body: '#303338', accent: '#ffc94a', furniture: '#202224', length: 0.7, short: true },
  },
  lr50: {
    id: 'lr50', name: 'M24', short: 'M24', kind: 'sniper', slot: 0, price: 4000,
    desc: '몸통 한 방 저격소총. 조준경 없이 쏘면 탄이 크게 퍼진다.',
    auto: false, damage: 105, rpm: 45, mag: 5, reserve: 20,
    reloadTime: 3.3, drawTime: 0.8,
    headMul: 2.5, bodyMul: 1, limbMul: 0.85,
    rangeStart: 200, rangeEnd: 300, rangeMin: 1,
    spread: 2.6, spreadMul: { stand: 1, walk: 1.5, run: 2.5, air: 4, crouch: 0.9, ads: 0.006 }, firstShotMul: 1,
    bloom: 0, bloomMax: 0, bloomDecay: 1,
    recoil: [[3.2, 0.3]],
    recoilMax: 6, recoverDelay: 0.2, recoverRate: 8, resetTime: 1,
    moveMul: 0.85, adsMoveMul: 0.6, adsFov: 4, scope: true,
    look: { body: '#6b6450', accent: '#9be36b', furniture: '#6b6450', length: 1.25, scope: true },
  },
  sg12: {
    id: 'sg12', name: 'M870', short: 'M870', kind: 'shotgun', slot: 0, price: 2000,
    desc: '산탄 8발. 근거리에서는 한 방, 멀어지면 급격히 약해진다.',
    auto: false, damage: 18, pellets: 8, rpm: 70, mag: 7, reserve: 28,
    reloadTime: 2.8, drawTime: 0.6,
    headMul: 2, bodyMul: 1, limbMul: 0.8,
    rangeStart: 6, rangeEnd: 22, rangeMin: 0.15,
    spread: 3.4, spreadMul: { stand: 1, walk: 1.05, run: 1.15, air: 1.4, crouch: 0.95, ads: 0.8 }, firstShotMul: 1,
    bloom: 0, bloomMax: 0, bloomDecay: 1,
    recoil: [[4.5, 0.4]],
    recoilMax: 8, recoverDelay: 0.15, recoverRate: 12, resetTime: 0.8,
    moveMul: 0.95, adsMoveMul: 0.85, adsFov: 1.15,
    look: { body: '#26282b', accent: '#ff7a45', furniture: '#6a4228', length: 0.95, pump: true },
  },
  p7: {
    id: 'p7', name: 'M9', short: 'M9', kind: 'pistol', slot: 1, price: 0,
    desc: '반자동 권총. 빠른 꺼내기, 헤드샷 한 방.',
    auto: false, damage: 30, rpm: 360, mag: 12, reserve: 48,
    reloadTime: 1.8, drawTime: 0.4,
    headMul: 4, bodyMul: 1, limbMul: 0.75,
    rangeStart: 15, rangeEnd: 50, rangeMin: 0.55,
    spread: 0.35, spreadMul: { ...SPREAD_MUL, run: 2.5, air: 6 }, firstShotMul: 0.5,
    bloom: 0.25, bloomMax: 1.4, bloomDecay: 3.5,
    recoil: pattern(12, (i) => [1.5, i % 2 ? -0.25 : 0.25]),
    recoilMax: 8, recoverDelay: 0.06, recoverRate: 22, resetTime: 0.3,
    moveMul: 1.0, adsMoveMul: 0.85, adsFov: 1.15,
    look: { body: '#2e3034', accent: '#1fcab9' },
  },
  m9r: {
    id: 'm9r', name: '93R', short: '93R', kind: 'pistol', slot: 1, price: 1500,
    desc: '3점사 권총. 근거리 화력이 높지만 반동이 크다.',
    auto: true, damage: 24, rpm: 900, burst: 3, burstDelay: 0.32, mag: 18, reserve: 54,
    reloadTime: 2.0, drawTime: 0.45,
    headMul: 3.5, bodyMul: 1, limbMul: 0.75,
    rangeStart: 10, rangeEnd: 35, rangeMin: 0.5,
    spread: 0.45, spreadMul: { ...SPREAD_MUL, run: 2.2, air: 5 }, firstShotMul: 0.6,
    bloom: 0.2, bloomMax: 1.4, bloomDecay: 4,
    recoil: pattern(18, (i) => [0.9, i % 3 === 2 ? -0.3 : 0.2]),
    recoilMax: 7, recoverDelay: 0.08, recoverRate: 18, resetTime: 0.3,
    moveMul: 1.0, adsMoveMul: 0.85, adsFov: 1.15,
    look: { body: '#8a7d62', accent: '#ff5a4e' },
  },
  knife: {
    id: 'knife', name: '전술 나이프', short: 'KNIFE', kind: 'melee', slot: 2, price: 0,
    desc: '좌클릭 베기, 우클릭 찌르기. 등 뒤에서 공격하면 2배 피해.',
    damage: 50, heavyDamage: 70, backstabMul: 2,
    range: 1.8, rate: 0.45, heavyRate: 1.0,
    drawTime: 0.3, moveMul: 1.05, adsMoveMul: 1,
    look: { body: '#c9d0d6', accent: '#1fcab9' },
  },
};

// 시안의 돌격소총 라인업: AK-47 · M4A1 · SCAR-L · FAMAS · AUG · K2
const variant = (base, over) => ({ ...base, ...over, look: { ...base.look, ...(over.look || {}) } });
WEAPONS.scar = variant(WEAPONS.vk9, {
  id: 'scar', name: 'SCAR-L', short: 'SCAR-L', price: 3000,
  desc: '묵직한 한 발과 안정적인 반동의 현대식 돌격소총.',
  damage: 33, rpm: 625, reloadTime: 2.5,
  recoil: pattern(30, (i) => [i < 10 ? 0.54 - i * 0.025 : 0.12, i < 5 ? 0.0 : Math.sin((i - 5) * 0.5) * 0.24]),
  look: { body: '#9b8a69', furniture: '#2a2b2d', style: 'scar', wood: false, length: 1 },
});
WEAPONS.famas = variant(WEAPONS.ark, {
  id: 'famas', name: 'FAMAS', short: 'FAMAS', price: 2500,
  desc: '매우 빠른 연사의 불펍 소총. 탄창이 25발로 작다.',
  damage: 29, rpm: 900, mag: 25, reserve: 75, reloadTime: 2.6,
  recoil: pattern(25, (i) => [i < 8 ? 0.5 - i * 0.02 : 0.16, Math.sin(i * 0.7) * 0.3]),
  look: { body: '#2b2d30', furniture: '#2b2d30', style: 'famas', length: 0.9 },
});
WEAPONS.aug = variant(WEAPONS.ark, {
  id: 'aug', name: 'AUG', short: 'AUG', price: 3500,
  desc: '광학 조준경이 달린 불펍 소총. 조준 시 확대되고 정확하다.',
  damage: 31, rpm: 640, reloadTime: 2.7, adsFov: 1.8, spread: 0.18,
  look: { body: '#4b5a3f', furniture: '#4b5a3f', style: 'aug', length: 0.9 },
});
WEAPONS.k2 = variant(WEAPONS.ark, {
  id: 'k2', name: 'K2', short: 'K2', price: 2500,
  desc: '접이식 개머리판의 국산 돌격소총. 반동이 적고 다루기 쉽다.',
  damage: 32, rpm: 700, reloadTime: 2.3,
  recoil: pattern(30, (i) => [i < 10 ? 0.46 - i * 0.02 : 0.1, i < 4 ? 0.02 : Math.sin((i - 4) * 0.6) * 0.22]),
  look: { body: '#232528', furniture: '#232528', style: 'k2', length: 0.95 },
});

export const PRIMARY_IDS = ['vk9', 'ark', 'scar', 'famas', 'aug', 'k2', 'hornet', 'lr50', 'sg12'];
export const SECONDARY_IDS = ['p7', 'm9r'];
export const DEFAULT_LOADOUT = ['vk9', 'p7', 'knife'];

/** 보관함 화면용 능력치 (0~1) */
export function weaponStats(d) {
  if (d.kind === 'melee') return { 공격력: 0.55, 연사속도: 0.4, 정확도: 1, 반동: 0, 사거리: 0.02 };
  const dps = (d.damage * (d.pellets || 1) * d.rpm) / 60;
  const rec = (d.recoil || []).slice(0, 10).reduce((s, r) => s + r[0], 0);
  return {
    공격력: Math.min(1, (d.damage * (d.pellets || 1)) / 120),
    연사속도: Math.min(1, d.rpm / 900),
    정확도: Math.max(0.05, 1 - (d.spread * (d.spreadMul?.ads ?? 1)) / 1.2),
    반동: Math.min(1, rec / 16),
    사거리: Math.min(1, d.rangeEnd / 150),
    dps,
  };
}

/** 거리·부위 반영 피해량 */
export function shotDamage(def, part, dist) {
  let dmg = def.damage;
  if (dist > def.rangeStart) {
    const t = Math.min(1, (dist - def.rangeStart) / (def.rangeEnd - def.rangeStart));
    dmg *= 1 - (1 - def.rangeMin) * t;
  }
  const mul = part === 'head' ? def.headMul : part === 'body' ? def.bodyMul : def.limbMul;
  return Math.round(dmg * mul);
}

/** 칼: 상대 등 뒤에서 찌르면 2배. 공격자가 보는 방향과 상대가 보는 방향이 비슷하면 '뒤' */
export function meleeDamage(def, heavy, attackerYaw, targetYaw) {
  const base = heavy ? def.heavyDamage : def.damage;
  const dot = Math.cos(attackerYaw - targetYaw);
  return dot > 0.5 ? Math.round(base * def.backstabMul) : base;
}
