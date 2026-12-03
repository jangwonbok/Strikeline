// 수류탄 · 연막탄 · 부활 무적 테스트 (화면 없이 공용 Match 로)
// 실행: node tests/nade-test.mjs
import assert from 'node:assert/strict';
import { Match } from '../shared/match/Match.js';
import { THROWABLES, heDamage } from '../shared/throwables.js';
import { curSlot } from '../shared/arsenal.js';
import { BTN, DT } from '../shared/constants.js';

let passed = 0;
function test(name, fn) {
  try { fn(); passed++; console.log('  ✓', name); }
  catch (e) { console.error('  ✗', name); console.error(e); process.exitCode = 1; }
}

// 평평한 시험장: 바닥 + (선택) 벽
const B = (x, z, w, d, h, y = 0, mat = 'concrete') => ({ min: [x - w / 2, y, z - d / 2], max: [x + w / 2, y + h, z + d / 2], mat });
function arena(extra = []) {
  return {
    id: 'test', name: '시험장', bounds: { minX: -40, maxX: 40, minZ: -40, maxZ: 40 },
    boxes: [B(0, 0, 80, 80, 1, -1, 'ground'), ...extra],
    spawns: { red: [{ x: 0, z: 0, yaw: 0 }], blue: [{ x: 0, z: -30, yaw: Math.PI }], ffa: [{ x: 0, z: 0, yaw: 0 }] },
    targets: [],
  };
}
function setup(extra = [], mode = 'tdm') {
  const m = new Match({ map: arena(extra), mode, seed: 3 });
  const me = m.addPlayer({ name: 'me', team: 'red', kind: 'human' });
  const foe = m.addPlayer({ name: 'foe', team: 'blue', kind: 'human' });
  me.protectT = 0; foe.protectT = 0;
  return { m, me, foe };
}
const place = (m, p, x, z, yaw = 0, pitch = 0) => {
  p.mover.x = x; p.mover.z = z; p.mover.y = 0; p.mover.onGround = true;
  p.input.yaw = yaw; p.input.pitch = pitch; m.sync(p);
};
const tick = (m, n = 1) => { const evs = []; for (let i = 0; i < n; i++) evs.push(...m.step().map((e) => ({ ...e }))); return evs; };
/** 슬롯 i 로 바꾸고 꺼낼 때까지 기다림 */
function equip(m, p, i) {
  p.input.slot = i; tick(m, 1);
  tick(m, Math.ceil(0.5 / DT));
  assert.equal(p.arsenal.cur, i);
  assert.equal(p.arsenal.state, 'ready');
}
/** 누르고(hold 초) 떼서 던짐 */
function throwIt(m, p, btn = BTN.FIRE, hold = 0.1) {
  const evs = [];
  p.input.buttons = btn; evs.push(...tick(m, Math.max(1, Math.round(hold / DT))));
  p.input.buttons = 0; evs.push(...tick(m, Math.ceil(0.4 / DT)));
  return evs;
}

console.log('수류탄 · 연막탄 · 부활 무적');

test('모든 병사에게 슬롯 4 수류탄 · 5 연막탄 1개씩', () => {
  const { me } = setup();
  const ids = me.arsenal.slots.map((s) => s.def.id);
  assert.deepEqual(ids.slice(3), ['he', 'smoke']);
  assert.equal(me.arsenal.slots[3].ammo, 1);
  assert.equal(me.arsenal.slots[4].ammo, 1);
});

test('수류탄: 핀 뽑고 던지면 포물선으로 날아가 바닥에 떨어진 뒤 1.8초에 폭발', () => {
  const { m, me } = setup();
  place(m, me, 0, 20, 0, 0.15);
  equip(m, me, 3);
  const evs = throwIt(m, me);
  assert.ok(evs.some((e) => e.type === 'throw'), '던짐 이벤트 없음');
  assert.equal(m.grenades.length, 1);
  const n = m.grenades[0];
  let maxY = n.y, exploded = null;
  for (let i = 0; i < 90 && !exploded; i++) {
    for (const e of tick(m)) if (e.type === 'explode') exploded = e;
    if (m.grenades[0]) maxY = Math.max(maxY, m.grenades[0].y);
  }
  assert.ok(exploded, '폭발 안 함');
  assert.ok(maxY > 1.9, `포물선 최고점 ${maxY}`);
  assert.ok(exploded.y >= -0.01 && exploded.y < 0.3, `바닥 위에서 폭발해야 함 y=${exploded.y}`);
  assert.ok(exploded.z < 20 - 8, `앞으로 충분히 날아가야 함 z=${exploded.z}`);
  // 다 던지면 이전 무기로 돌아감
  tick(m, 15);
  assert.notEqual(curSlot(me.arsenal).def.kind, 'throw');
});

test('우클릭은 짧게 던짐 (좌클릭보다 가까이)', () => {
  const far = setup(); place(far.m, far.me, 0, 20, 0, 0.1); equip(far.m, far.me, 3); throwIt(far.m, far.me, BTN.FIRE);
  const near = setup(); place(near.m, near.me, 0, 20, 0, 0.1); equip(near.m, near.me, 3); throwIt(near.m, near.me, BTN.ADS);
  tick(far.m, 20); tick(near.m, 20);
  const fz = far.m.grenades[0].z, nz = near.m.grenades[0].z;
  assert.ok(20 - nz < (20 - fz) * 0.7, `짧게 ${20 - nz}m, 멀리 ${20 - fz}m`);
});

test('벽에 맞으면 튕겨 나옴', () => {
  const { m, me } = setup([B(0, 14, 10, 1, 4)]);
  place(m, me, 0, 20, 0, 0);
  equip(m, me, 3);
  const evs = throwIt(m, me);
  for (let i = 0; i < 20; i++) evs.push(...tick(m));
  assert.ok(evs.some((e) => e.type === 'bounce'), '튕김 없음');
  assert.ok(m.grenades.length === 0 || m.grenades[0].z > 14.4, `벽을 뚫음 z=${m.grenades[0]?.z}`);
});

test('수류탄 피해: 거리별 차등, 반경 밖·벽 뒤는 피해 없음', () => {
  const he = THROWABLES.he;
  assert.equal(heDamage(he, 0.5), he.damageMax);
  assert.ok(heDamage(he, 3) < he.damageMax && heDamage(he, 3) > heDamage(he, 6));
  assert.equal(heDamage(he, he.radius + 0.1), 0);
  for (const [dist, wall, expect] of [[2, false, 'hit'], [5.5, false, 'hit'], [8, false, 'none'], [3, true, 'none']]) {
    const { m, me, foe } = setup(wall ? [B(0, -1.5, 6, 0.4, 3)] : []);
    place(m, me, 30, 30);
    place(m, foe, 0, -dist);
    m.grenades.push({ id: 99, type: 'he', def: he, owner: me.id, x: 0, y: 0.05, z: 0, vx: 0, vy: 0, vz: 0, t: he.fuse - DT * 0.5, rest: true });
    const hp0 = foe.hp;
    tick(m);
    if (expect === 'hit') assert.ok(foe.hp < hp0, `거리 ${dist}m 피해 없음`);
    else assert.equal(foe.hp, hp0, `거리 ${dist}m 벽 ${wall} 인데 피해`);
  }
});

test('수류탄: 아군은 피해 없음, 가까운 적은 즉사', () => {
  const { m, me, foe } = setup();
  const ally = m.addPlayer({ name: 'ally', team: 'red', kind: 'human' });
  ally.protectT = 0;
  place(m, me, 30, 30); place(m, foe, 1, 0); place(m, ally, -1, 0);
  m.grenades.push({ id: 98, type: 'he', def: THROWABLES.he, owner: me.id, x: 0, y: 0.05, z: 0, vx: 0, vy: 0, vz: 0, t: 5, rest: true });
  const evs = tick(m);
  assert.equal(ally.hp, 100);
  assert.equal(foe.alive, false);
  assert.ok(evs.some((e) => e.type === 'kill' && e.weapon === 'he'));
});

test('연막: 퍼진 뒤 시야를 가리고, 시간이 지나면 사라짐', () => {
  const { m, me } = setup();
  place(m, me, 0, 20, 0, 0.05);
  equip(m, me, 4);
  throwIt(m, me);
  let popped = false;
  for (let i = 0; i < 120 && !popped; i++) popped = tick(m).some((e) => e.type === 'smoke');
  assert.ok(popped, '연막 안 터짐');
  const s = m.smokes[0];
  tick(m, Math.ceil(2 / DT)); // 다 퍼질 때까지
  const a = { x: s.x - 10, y: 1.5, z: s.z }, b = { x: s.x + 10, y: 1.5, z: s.z };
  assert.ok(m.smokeBlocks(a, b), '연막을 가로지르는 시야가 막히지 않음');
  assert.ok(!m.smokeBlocks({ x: s.x - 10, y: 1.5, z: s.z + 9 }, { x: s.x + 10, y: 1.5, z: s.z + 9 }), '연막 옆 시야까지 막힘');
  assert.ok(m.smokeAt({ x: s.x, y: 1.5, z: s.z }) > 0.9, '연막 속인데 안개 아님');
  tick(m, Math.ceil((THROWABLES.smoke.duration + THROWABLES.smoke.fadeTime + 1) / DT));
  assert.equal(m.smokes.length, 0, '연막이 사라지지 않음');
  assert.ok(!m.smokeBlocks(a, b));
});

test('연막 너머의 적은 봇이 보지 못함', () => {
  const { m, foe } = setup([], 'tdm');
  const bot = m.addPlayer({ name: 'bot', team: 'red', kind: 'bot', loadout: ['vk9', 'p7', 'knife'] });
  place(m, bot, 0, 10, 0); place(m, foe, 0, -10);
  assert.ok(bot.bot.los(0, 1.6, 10, foe), '연막 전에도 안 보임');
  m.smokes.push({ id: 1, x: 0, y: 0, z: 0, t0: m.time - 3, def: THROWABLES.smoke });
  assert.ok(!bot.bot.los(0, 1.6, 10, foe), '연막 너머가 보임');
});

test('부활 무적 3초: 총·수류탄 피해 없음, 무적 중에도 사격 가능, 3초 뒤 해제', () => {
  const { m, me, foe } = setup();
  m.spawn(foe);
  place(m, foe, 0, -2);
  assert.ok(foe.protectT > 2.9 && foe.protectT <= 3);
  m.damage(me, foe, 50, 'body', 'vk9');
  assert.equal(foe.hp, 100, '무적인데 총 피해');
  m.grenades.push({ id: 97, type: 'he', def: THROWABLES.he, owner: me.id, x: 0, y: 0.05, z: -1, vx: 0, vy: 0, vz: 0, t: 5, rest: true });
  tick(m);
  assert.equal(foe.hp, 100, '무적인데 수류탄 피해');
  // 무적 중 사격해도 무적 유지
  foe.input.buttons = BTN.FIRE;
  const evs = tick(m, Math.ceil(0.8 / DT));
  foe.input.buttons = 0;
  assert.ok(evs.some((e) => e.type === 'shot' && e.pid === foe.id), '무적 중 사격 불가');
  assert.ok(foe.protectT > 0, '사격하자 무적 풀림');
  tick(m, Math.ceil(2.5 / DT));
  assert.ok(foe.protectT <= 0, '3초 뒤에도 무적');
  m.damage(me, foe, 30, 'body', 'vk9');
  assert.equal(foe.hp, 70);
});

console.log(`\n${passed} passed${process.exitCode ? ', 실패 있음' : ''}`);
