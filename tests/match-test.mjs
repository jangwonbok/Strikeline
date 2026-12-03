// 봇 대전 헤드리스 테스트: 화면 없이 경기를 돌려서 봇이 움직이고 싸우는지, 벽에 끼지 않는지 확인
// 실행: node tests/match-test.mjs
import assert from 'node:assert/strict';
import { Match } from '../shared/match/Match.js';
import { YARD_MAP } from '../shared/maps/yard.js';
import { RANGE_MAP } from '../shared/maps/range.js';
import { WAREHOUSE_MAP } from '../shared/maps/warehouse.js';
import { botLoadout } from '../shared/bots/Bot.js';
import { mulberry32 } from '../shared/math.js';
import { DT, PLAYER } from '../shared/constants.js';
import { heightOf } from '../shared/movement.js';

let passed = 0;
function test(name, fn) {
  try { fn(); passed++; console.log('  ✓', name); }
  catch (e) { console.error('  ✗', name); console.error(e); process.exitCode = 1; }
}

console.log('봇 대전');

test('내비 격자: 레드 스폰에서 블루 스폰까지 경로가 있음', () => {
  const m = new Match({ map: YARD_MAP, mode: 'tdm', seed: 1 });
  const nav = m.nav;
  assert.ok(nav.walkable.length > 2500, `walkable=${nav.walkable.length}`);
  const path = nav.findPath(-35, 0, 35, 0);
  assert.ok(path && path.length > 0, '경로 없음');
  // 세 레인 모두 통과 가능
  for (const z of [24, 0, -24]) assert.ok(nav.findPath(-30, z, 30, z), `z=${z} 레인 막힘`);
});

for (const [mode, diff, MAP] of [['tdm', 'normal', YARD_MAP], ['ffa', 'hard', YARD_MAP], ['tdm', 'hard', WAREHOUSE_MAP]]) {
  test(`${MAP.name} ${mode} 봇 8명 3분: 교전이 일어나고 벽에 끼지 않음`, () => {
    const rng = mulberry32(7);
    const m = new Match({ map: MAP, mode, timeLimit: 180, scoreLimit: 999, seed: 42 });
    for (let i = 0; i < 8; i++) {
      m.addPlayer({ name: `BOT_${i}`, team: mode === 'tdm' ? (i % 2 ? 'blue' : 'red') : null, kind: 'bot', loadout: botLoadout(rng), difficulty: diff });
    }
    let shots = 0, kills = 0, maxStuck = 0;
    const lastMove = new Map();
    const t0 = performance.now();
    const ticks = Math.round(180 / DT);
    const tmp = [];
    for (let i = 0; i < ticks && !m.ended; i++) {
      for (const e of m.step()) {
        if (e.type === 'shot') shots++;
        if (e.type === 'kill') kills++;
      }
      for (const p of m.players) {
        if (!p.alive) continue;
        const R = PLAYER.RADIUS - 0.01;
        const inWall = m.world.query(p.x - R, p.y + 0.01, p.z - R, p.x + R, p.y + heightOf(p.crouch) - 0.01, p.z + R, tmp).length;
        assert.equal(inWall, 0, `${p.name} 벽 안에 있음 (${p.x.toFixed(2)}, ${p.y.toFixed(2)}, ${p.z.toFixed(2)})`);
        const lm = lastMove.get(p) || { x: p.x, z: p.z, t: m.time };
        if (Math.hypot(p.x - lm.x, p.z - lm.z) > 1.5) lastMove.set(p, { x: p.x, z: p.z, t: m.time });
        else { lastMove.set(p, lm); maxStuck = Math.max(maxStuck, m.time - lm.t); }
      }
      for (const e of m.events) if (e.type === 'spawn') lastMove.delete(m.byId.get(e.pid));
    }
    const ms = performance.now() - t0;
    const top = m.ranking().slice(0, 3).map((p) => `${p.name} ${p.stats.kills}/${p.stats.deaths}`).join(', ');
    console.log(`    발사 ${shots} · 처치 ${kills} · 점수 ${JSON.stringify(m.scores)} · 최장 정지 ${maxStuck.toFixed(1)}s · 계산 ${ms.toFixed(0)}ms (실시간의 ${((ms / 180000) * 100).toFixed(2)}%)`);
    console.log(`    상위: ${top}`);
    assert.ok(kills >= 10, `처치가 너무 적음: ${kills}`);
    assert.ok(maxStuck < 25, `한 자리에 너무 오래 있음: ${maxStuck.toFixed(1)}s`);
  });
}

test('팀전 목표 점수에 도달하면 경기 종료 + 승리 팀', () => {
  const rng = mulberry32(3);
  const m = new Match({ map: YARD_MAP, mode: 'tdm', timeLimit: 900, scoreLimit: 10, seed: 9 });
  for (let i = 0; i < 6; i++) m.addPlayer({ name: `B${i}`, team: i % 2 ? 'blue' : 'red', kind: 'bot', loadout: botLoadout(rng), difficulty: 'hard' });
  for (let i = 0; i < 900 / DT && !m.ended; i++) m.step();
  assert.ok(m.ended, '경기가 끝나지 않음');
  assert.ok(['red', 'blue'].includes(m.winner));
  assert.equal(Math.max(m.scores.red, m.scores.blue), 10);
});

test('웨어하우스: 세 레인 모두 통과 가능', () => {
  const m = new Match({ map: WAREHOUSE_MAP, mode: 'tdm', seed: 1 });
  assert.ok(m.nav.findPath(-35, 0, 35, 0), '스폰 간 경로 없음');
  for (const z of [24, 0, -24]) assert.ok(m.nav.findPath(-30, z, 30, z), `z=${z} 레인 막힘`);
});

test('훈련장: 표적 12개, 사람 1명 스폰', () => {
  const m = new Match({ map: RANGE_MAP, mode: 'range', seed: 1 });
  const me = m.addPlayer({ name: '나', kind: 'human' });
  assert.equal(m.players.filter((p) => p.kind === 'dummy').length, 12);
  assert.equal(me.z, 22);
  for (let i = 0; i < 30; i++) m.step();
  assert.ok(me.alive);
});

console.log(`\n${passed} passed${process.exitCode ? ', 실패 있음' : ''}`);
