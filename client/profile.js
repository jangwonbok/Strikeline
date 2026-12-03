// 플레이어 프로필 · 전적 (브라우저 저장. 4단계 이후 서버 계정으로 옮길 수 있게 형식을 단순하게 유지)
import { DEFAULT_LOADOUT, PRIMARY_IDS, SECONDARY_IDS, WEAPONS } from '../shared/weapons.js';

/** 캐릭터 가격 (코인). 0 = 기본 지급 */
export const CHAR_PRICES = [0, 3000, 3000, 4500, 0];
/** 처음부터 가진 캐릭터 (4 = 세라, 시안의 로비 주인공) */
const FREE_CHARS = [0, 4];
// 기본 지급: 가격 0 무기 + 저격총 M24 (저격 조준경을 처음부터 써 볼 수 있게)
const FREE_WEAPONS = () => [...Object.values(WEAPONS).filter((w) => !w.price).map((w) => w.id), 'lr50'];

const KEY = 'strikeline.profile.v1';
export const XP_PER_LEVEL = 600;

const BLANK = () => ({
  name: '',
  xp: 0,
  charId: 0, // 기본 캐릭터 = 레이븐
  loadout: [...DEFAULT_LOADOUT],
  coins: 12500,
  gems: 250,
  owned: { weapons: FREE_WEAPONS(), chars: [...FREE_CHARS] },
  records: { matches: 0, wins: 0, losses: 0, draws: 0, kills: 0, deaths: 0, assists: 0, shots: 0, hits: 0, heads: 0, bestStreak: 0, recent: [] },
});

export function loadProfile() {
  let p = BLANK();
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const s = JSON.parse(raw);
      p = { ...p, ...s, records: { ...p.records, ...(s.records || {}) }, owned: { ...p.owned, ...(s.owned || {}) } };
    }
  } catch { /* 저장 불가 환경 */ }
  if (!PRIMARY_IDS.includes(p.loadout[0])) p.loadout[0] = DEFAULT_LOADOUT[0];
  if (!SECONDARY_IDS.includes(p.loadout[1])) p.loadout[1] = DEFAULT_LOADOUT[1];
  p.loadout[2] = 'knife';
  // 기본 지급 무기는 항상 보유, 장착 중인 무기·캐릭터도 보유로 (이전 저장 데이터 호환)
  p.owned.weapons = [...new Set([...p.owned.weapons, ...FREE_WEAPONS(), ...p.loadout])];
  // 기본 캐릭터를 레이븐으로 (이전에 세라로 맞춰진 프로필도 한 번만 레이븐으로)
  if (!p.ravenV1) { p.charId = 0; p.ravenV1 = true; }
  p.owned.chars = [...new Set([...p.owned.chars, ...FREE_CHARS, p.charId])];
  return p;
}

export function saveProfile(p) {
  try { localStorage.setItem(KEY, JSON.stringify(p)); } catch { /* 무시 */ }
}

export const levelOf = (xp) => 1 + Math.floor(xp / XP_PER_LEVEL);
export const levelProgress = (xp) => (xp % XP_PER_LEVEL) / XP_PER_LEVEL;

/** 경기 결과 반영 → 얻은 경험치 */
export function recordMatch(p, { result, stats, mode, map, scoreText }) {
  const r = p.records;
  r.matches++;
  if (result === 'win') r.wins++; else if (result === 'lose') r.losses++; else r.draws++;
  r.kills += stats.kills; r.deaths += stats.deaths; r.assists += stats.assists;
  r.shots += stats.shots; r.hits += stats.hits; r.heads += stats.heads;
  r.bestStreak = Math.max(r.bestStreak, stats.bestStreak);
  const xp = 40 + stats.kills * 12 + stats.assists * 5 + (result === 'win' ? 80 : result === 'draw' ? 30 : 0);
  const before = levelOf(p.xp);
  p.xp += xp;
  // 코인 보상 + 레벨이 오르면 다이아
  const coins = 100 + stats.kills * 20 + stats.assists * 8 + (result === 'win' ? 150 : result === 'draw' ? 50 : 0);
  const gems = (levelOf(p.xp) - before) * 10;
  p.coins += coins;
  p.gems += gems;
  p.lastReward = { xp, coins, gems };
  r.recent.unshift({ at: Date.now(), result, mode, map, k: stats.kills, d: stats.deaths, a: stats.assists, score: scoreText, xp });
  r.recent = r.recent.slice(0, 12);
  saveProfile(p);
  return xp;
}

/** 상점 구매: kind 'weapon' | 'char'. 성공하면 true */
export function buy(p, kind, id) {
  const price = kind === 'weapon' ? WEAPONS[id]?.price : CHAR_PRICES[id];
  if (price == null || p.coins < price) return false;
  const list = kind === 'weapon' ? p.owned.weapons : p.owned.chars;
  if (list.includes(id)) return false;
  p.coins -= price;
  list.push(id);
  saveProfile(p);
  return true;
}
