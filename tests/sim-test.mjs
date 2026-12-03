// 공용 로직 테스트: 이동 · 충돌 · 무기 · 판정
// 실행: npm test
import assert from 'node:assert/strict';
import { CollisionWorld, B } from '../shared/collision.js';
import { createMover, stepMovement, heightOf } from '../shared/movement.js';
import { BTN, DT, MOVE } from '../shared/constants.js';
import { createArsenal, stepArsenal, curSlot } from '../shared/arsenal.js';
import { WEAPONS, shotDamage, meleeDamage } from '../shared/weapons.js';
import { traceShot } from '../shared/combat.js';
import { RANGE_MAP } from '../shared/maps/range.js';

let passed = 0;
function test(name, fn) {
  try { fn(); passed++; console.log('  ✓', name); }
  catch (e) { console.error('  ✗', name); console.error(e); process.exitCode = 1; }
}

const flat = (extra = []) => new CollisionWorld([B(0, 0, 200, 200, 1, -1, 'floor'), ...extra]);
const run = (s, world, buttons, yaw, ticks, speedMul = 1, onTick) => {
  for (let i = 0; i < ticks; i++) {
    const ev = stepMovement(s, { buttons: typeof buttons === 'function' ? buttons(i, s) : buttons, yaw }, world, DT, speedMul);
    onTick?.(ev, i, s);
  }
};

console.log('이동 / 충돌');

test('달리기 최고 속도 5.0m/s 에 0.2초 안에 도달', () => {
  const w = flat(); const s = createMover(0, 0, 0);
  run(s, w, 0, 0, 3);
  run(s, w, BTN.FWD, 0, 6);
  assert.ok(Math.abs(Math.hypot(s.vx, s.vz) - MOVE.RUN) < 1e-6);
  assert.ok(s.vz < 0, 'yaw 0 에서 앞 = -Z');
});

test('걷기 2.6m/s, 앉아서 1.8m/s', () => {
  const w = flat(); const s = createMover();
  run(s, w, BTN.FWD | BTN.WALK, 0, 20);
  assert.ok(Math.abs(Math.hypot(s.vx, s.vz) - MOVE.WALK) < 1e-6);
  run(s, w, BTN.FWD | BTN.CROUCH, 0, 20);
  assert.ok(Math.abs(Math.hypot(s.vx, s.vz) - MOVE.CROUCH) < 1e-6);
});

test('대각선 이동도 같은 속도', () => {
  const w = flat(); const s = createMover();
  run(s, w, BTN.FWD | BTN.RIGHT, 0.3, 20);
  assert.ok(Math.abs(Math.hypot(s.vx, s.vz) - MOVE.RUN) < 1e-6);
});

test('벽을 통과하지 못하고 벽에 붙음', () => {
  const w = flat([B(0, -5, 10, 1, 3)]); const s = createMover(0, 0, 0);
  run(s, w, BTN.FWD, 0, 90);
  assert.ok(Math.abs(s.z - (-4.5 + 0.35)) < 1e-6, `z=${s.z}`);
});

test('벽을 비스듬히 밀면 미끄러짐', () => {
  const w = flat([B(0, -5, 40, 1, 3)]); const s = createMover(0, 0, -4);
  run(s, w, BTN.FWD, -0.5, 30); // 오른쪽 앞으로
  assert.ok(s.x > 1, `x=${s.x}`);
  assert.ok(s.z >= -4.15 - 1e-6);
});

test('0.4m 턱은 걸어서 올라감', () => {
  const w = flat([B(0, -7, 4, 10, 0.4, 0, 'crate')]); const s = createMover(0, 0, 0);
  run(s, w, BTN.FWD, 0, 30);
  assert.ok(Math.abs(s.y - 0.4) < 1e-6, `y=${s.y}`);
});

test('점프로 0.9~1.4m 상자는 넘고 1.6m 담장은 못 넘음', () => {
  for (const [h, ok] of [[0.9, true], [1.1, true], [1.2, true], [1.4, true], [1.6, false], [2.6, false]]) {
    const w = flat([B(0, -7, 4, 10, h, 0, 'crate')]); const s = createMover(0, 0, 0);
    let jumped = false;
    run(s, w, (i, st) => {
      let b = BTN.FWD;
      if (!jumped && st.z < -1.2) { b |= BTN.JUMP; jumped = true; }
      return b;
    }, 0, 60);
    assert.equal(Math.abs(s.y - h) < 1e-6, ok, `h=${h} y=${s.y}`);
  }
});

test('천장 1.3m 터널: 서서는 못 들어가고 앉으면 통과, 안에서는 못 일어섬', () => {
  const walls = [B(-1.1, -6, 0.4, 8, 1.3), B(1.1, -6, 0.4, 8, 1.3), B(0, -6, 2.6, 8, 0.4, 1.3)];
  const w = flat(walls);
  const s1 = createMover(0, 0, 0);
  run(s1, w, BTN.FWD, 0, 60);
  assert.ok(s1.z > -2.1, `서서 진입함 z=${s1.z}`);
  const s2 = createMover(0, 0, 0);
  run(s2, w, BTN.FWD | BTN.CROUCH, 0, 110);
  assert.ok(s2.z < -4, `앉아서 통과 못함 z=${s2.z}`);
  run(s2, w, 0, 0, 10); // 안에서 Ctrl 놓기
  // 천장 높이까지만 일어설 수 있음 (머리가 천장을 뚫으면 안 됨)
  assert.ok(s2.crouch > 0.5, `터널 안에서 다 일어섬 crouch=${s2.crouch}`);
  assert.ok(heightOf(s2.crouch) <= 1.3, `머리가 천장을 뚫음 h=${heightOf(s2.crouch)}`);
});

test('훈련장 계단으로 3m 발판에 올라감', () => {
  const w = new CollisionWorld(RANGE_MAP.boxes); const s = createMover(27, 0, 8);
  run(s, w, BTN.FWD, 0, 55);
  assert.ok(Math.abs(s.y - 3) < 1e-6, `y=${s.y}`);
});

test('3m 낙하는 피해 없음, 6m 낙하는 피해', () => {
  for (const [h, hurt] of [[3, false], [6, true]]) {
    const w = flat(); const s = createMover(0, h, 0);
    let dmg = 0;
    run(s, w, 0, 0, 60, 1, (ev) => { dmg += ev.fallDamage; });
    assert.equal(dmg > 0, hurt, `h=${h} dmg=${dmg}`);
  }
});

console.log('무기 / 판정');

test('VK-9 피해: 헤드 136(즉사) / 몸 34 / 팔다리 26 / 80m 몸 20', () => {
  const d = WEAPONS.vk9;
  assert.equal(shotDamage(d, 'head', 10), 136);
  assert.equal(shotDamage(d, 'body', 10), 34);
  assert.equal(shotDamage(d, 'legs', 10), 26);
  assert.equal(shotDamage(d, 'body', 80), 20);
});

test('칼 뒤찌르기 2배', () => {
  const d = WEAPONS.knife;
  assert.equal(meleeDamage(d, false, 0, 0), 100);
  assert.equal(meleeDamage(d, false, 0, Math.PI), 50);
});

const ctx = { yaw: 0, pitch: 0, moveState: 0, crouch: 0, seed: 42 };
const fireFor = (a, ticks, buttons = BTN.FIRE) => {
  const shots = [];
  for (let i = 0; i < ticks; i++) {
    for (const e of stepArsenal(a, { buttons: typeof buttons === 'function' ? buttons(i) : buttons, slot: -1 }, ctx, DT)) if (e.type === 'shot') shots.push(e);
  }
  return shots;
};

test('VK-9 연사 600RPM: 1초에 10발', () => {
  const a = createArsenal(['vk9']);
  fireFor(a, 20, 0); // 꺼내기 끝날 때까지
  const shots = fireFor(a, 30);
  assert.ok(shots.length === 10 || shots.length === 11, `shots=${shots.length}`);
});

test('반동은 위로 올라가고, 같은 시드면 탄 방향이 같음', () => {
  const a1 = createArsenal(['vk9']); const a2 = createArsenal(['vk9']);
  fireFor(a1, 20, 0); fireFor(a2, 20, 0);
  const s1 = fireFor(a1, 24); const s2 = fireFor(a2, 24);
  assert.deepEqual(s1.map((s) => s.dir), s2.map((s) => s.dir));
  assert.ok(s1.at(-1).dir.y > s1[0].dir.y + 0.03, '탄이 위로 올라가야 함');
});

test('P-7 반자동: 누르고 있어도 1발', () => {
  const a = createArsenal(['p7']);
  fireFor(a, 20, 0);
  assert.equal(fireFor(a, 30).length, 1);
  fireFor(a, 1, 0);
  assert.equal(fireFor(a, 30, (i) => (i % 6 < 3 ? BTN.FIRE : 0)).length, 5);
});

test('탄창을 다 쓰면 자동 재장전 (2.4초)', () => {
  const a = createArsenal(['vk9']);
  fireFor(a, 20, 0);
  fireFor(a, 100);
  assert.equal(a.state, 'reload');
  fireFor(a, Math.ceil(2.4 / DT) + 1, 0);
  assert.equal(curSlot(a).ammo, 30);
  assert.equal(curSlot(a).reserve, 60);
});

test('벽 뒤 표적은 맞지 않음, 머리를 겨누면 헤드샷', () => {
  const target = { x: 0, y: 0, z: -10, yaw: Math.PI, crouch: 0, alive: true };
  const eye = { x: 0, y: 1.6, z: 0 };
  const toHead = norm({ x: 0, y: 1.58 - 1.6, z: -10 });
  const open = flat();
  const r1 = traceShot(open, [target], eye, toHead);
  assert.equal(r1.kind, 'entity'); assert.equal(r1.part, 'head');
  const toLegs = norm({ x: 0, y: 0.5 - 1.6, z: -10 });
  assert.equal(traceShot(open, [target], eye, toLegs).part, 'legs');
  const walled = flat([B(0, -5, 4, 0.5, 3)]);
  assert.equal(traceShot(walled, [target], eye, toHead).kind, 'world');
});

test('앉은 표적은 머리 위치가 낮아짐', () => {
  const target = { x: 0, y: 0, z: -10, yaw: 0, crouch: 1, alive: true };
  const eye = { x: 0, y: 1.6, z: 0 };
  const r = traceShot(flat(), [target], eye, norm({ x: 0, y: 1.58 - 1.6, z: -10 }));
  assert.ok(!r || r.kind !== 'entity' || r.part !== 'head');
  const r2 = traceShot(flat(), [target], eye, norm({ x: 0, y: 1.04 - 1.6, z: -10 }));
  assert.equal(r2.part, 'head');
});

function norm(v) { const l = Math.hypot(v.x, v.y, v.z); return { x: v.x / l, y: v.y / l, z: v.z / l }; }


test('상자 앞 어느 거리에서 뛰어도 1.2m 낮은 벽을 넘음 (타이밍 관대)', () => {
  // 벽 앞면 z=-2, 몸이 닿는 위치 z=-1.65. 닿기 3m 전부터 붙은 상태까지 여러 시점에 점프
  for (const at of [1.3, 0.8, 0.2, -0.4, -1.0, -1.6]) {
    const w = flat([B(0, -7, 4, 10, 1.2, 0, 'cwall_low')]); const s = createMover(0, 0, 3);
    let jumped = false;
    run(s, w, (i, st) => {
      let b = BTN.FWD;
      if (!jumped && st.z < at) { b |= BTN.JUMP; jumped = true; }
      return b;
    }, 0, 70);
    assert.ok(Math.abs(s.y - 1.2) < 1e-6, `at=${at} y=${s.y}`);
  }
});
console.log(`\n${passed} passed${process.exitCode ? ', 실패 있음' : ''}`);
