// 캐릭터 이동 컨트롤러 — 결정적(고정 DT)이라 클라이언트 예측과 서버 결과가 일치한다.
// 위치(x,y,z)는 발바닥 중심. 충돌체는 가로 0.7m 의 AABB, 높이는 앉기 정도(crouch 0~1)에 따라 변함.

import { PLAYER, MOVE, BTN, DT, MOVE_STATE } from './constants.js';

export function createMover(x = 0, y = 0, z = 0) {
  return { x, y, z, vx: 0, vy: 0, vz: 0, onGround: false, crouch: 0, prevButtons: 0, airFrom: y };
}

export const heightOf = (c) => PLAYER.HEIGHT_STAND + (PLAYER.HEIGHT_CROUCH - PLAYER.HEIGHT_STAND) * c;
export const eyeOf = (c) => PLAYER.EYE_STAND + (PLAYER.EYE_CROUCH - PLAYER.EYE_STAND) * c;

const tmpA = [];
const tmpB = [];

function hits(world, s, h, out) {
  const R = PLAYER.RADIUS;
  return world.query(s.x - R, s.y, s.z - R, s.x + R, s.y + h, s.z + R, out);
}

/** 현재 이동 상태 (탄 퍼짐·발소리 판단용) */
export function moveStateOf(s) {
  if (!s.onGround) return MOVE_STATE.AIR;
  const sp = Math.hypot(s.vx, s.vz);
  if (sp < 0.3) return MOVE_STATE.STAND;
  if (sp > MOVE.WALK + 0.3) return MOVE_STATE.RUN;
  return MOVE_STATE.WALK;
}

/**
 * 한 틱 이동.
 * @param s       createMover() 상태 (직접 수정됨)
 * @param inp     { buttons, yaw }
 * @param world   CollisionWorld
 * @param speedMul 무기·조준에 따른 속도 배율
 * @returns ev    { jumped, landed, landSpeed, stepped, fallDamage }
 */
export function stepMovement(s, inp, world, dt = DT, speedMul = 1, ev = {}) {
  ev.jumped = false;
  ev.landed = false;
  ev.landSpeed = 0;
  ev.stepped = 0;
  ev.mantled = false;
  ev.fallDamage = 0;

  const b = inp.buttons | 0;
  const pressed = b & ~s.prevButtons;
  s.prevButtons = b;

  // 1) 앉기 — 일어설 때는 머리 위 공간 확인
  const target = b & BTN.CROUCH ? 1 : 0;
  if (s.crouch !== target) {
    const step = PLAYER.CROUCH_RATE * dt;
    let next = target > s.crouch ? Math.min(target, s.crouch + step) : Math.max(target, s.crouch - step);
    if (next < s.crouch && hits(world, s, heightOf(next), tmpA).length) next = s.crouch;
    s.crouch = next;
  }
  const h = heightOf(s.crouch);

  // 2) 원하는 이동 방향 (yaw 기준: 앞 = (-sin, -cos), 오른쪽 = (cos, -sin))
  let fz = 0;
  let fx = 0;
  if (b & BTN.FWD) fz += 1;
  if (b & BTN.BACK) fz -= 1;
  if (b & BTN.RIGHT) fx += 1;
  if (b & BTN.LEFT) fx -= 1;
  const sy = Math.sin(inp.yaw);
  const cy = Math.cos(inp.yaw);
  let wx = -sy * fz + cy * fx;
  let wz = -cy * fz - sy * fx;
  const wl = Math.hypot(wx, wz);
  if (wl > 0) { wx /= wl; wz /= wl; }

  let speed = s.crouch > 0.5 ? MOVE.CROUCH : b & BTN.WALK ? MOVE.WALK : MOVE.RUN;
  speed *= speedMul;

  // 3) 가속 — 지면에서는 빠르게 목표 속도로, 공중에서는 약하게(키를 놓으면 관성 유지)
  if (s.onGround || wl > 0) {
    const accel = s.onGround ? (wl > 0 ? MOVE.GROUND_ACCEL : MOVE.GROUND_DECEL) : MOVE.AIR_ACCEL;
    const tx = wx * speed;
    const tz = wz * speed;
    const dx = tx - s.vx;
    const dz = tz - s.vz;
    const dl = Math.hypot(dx, dz);
    const maxd = accel * dt;
    if (dl > maxd) { s.vx += (dx / dl) * maxd; s.vz += (dz / dl) * maxd; }
    else { s.vx = tx; s.vz = tz; }
  }

  // 4) 점프 (누르는 순간에만)
  if (pressed & BTN.JUMP && s.onGround) {
    s.vy = MOVE.JUMP_VELOCITY;
    s.onGround = false;
    ev.jumped = true;
  }

  s.vy = Math.max(s.vy - MOVE.GRAVITY * dt, -MOVE.MAX_FALL);

  // 5) 축별 이동 + 충돌 (빠를 때는 0.1m 단위로 쪼개서 벽 통과 방지)
  const wasGround = s.onGround;
  s.onGround = false;
  const mx = s.vx * dt;
  const my = s.vy * dt;
  const mz = s.vz * dt;
  const n = Math.max(1, Math.ceil(Math.max(Math.abs(mx), Math.abs(my), Math.abs(mz)) / 0.1));
  let bx = false, bz = false, byy = false;
  for (let i = 0; i < n; i++) {
    const canStep = wasGround || s.onGround;
    if (!bx) bx = moveH(s, 0, mx / n, h, world, canStep, ev);
    if (!bz) bz = moveH(s, 2, mz / n, h, world, canStep, ev);
    if (!byy) byy = moveV(s, my / n, h, world, ev, wasGround);
  }

  // 6) 계단·내리막에서 바닥에 붙이기 (점프 중이 아닐 때)
  if (wasGround && !s.onGround && s.vy <= 0) {
    const y0 = s.y;
    s.y -= PLAYER.STEP_HEIGHT;
    const hs = hits(world, s, h, tmpA);
    let top = -Infinity;
    for (const box of hs) if (box.max[1] <= y0 + 1e-3 && box.max[1] > top) top = box.max[1];
    if (top > -Infinity) {
      s.y = top;
      if (!hits(world, s, h, tmpB).length) { s.onGround = true; s.vy = 0; }
      else s.y = y0;
    } else s.y = y0;
  }

  // 도약 기준 높이 (모서리 잡기 한도 계산용): 땅에 있는 동안 발 높이를 기억
  if (s.onGround) s.airFrom = s.y;

  // 7) 착지 / 낙하 피해
  if (!wasGround && s.onGround) {
    ev.landed = true;
    if (ev.landSpeed > MOVE.FALL_DMG_SPEED) {
      ev.fallDamage = Math.round((ev.landSpeed - MOVE.FALL_DMG_SPEED) * MOVE.FALL_DMG_PER_MS);
    }
  }
  return ev;
}

function moveH(s, axis, d, h, world, canStep, ev) {
  if (d === 0) return false;
  const key = axis === 0 ? 'x' : 'z';
  const old = s[key];
  s[key] = old + d;
  const hs = hits(world, s, h, tmpA);
  if (!hs.length) return false;

  // 낮은 턱이면 올라간다
  if (canStep && s.vy <= 0) {
    let top = -Infinity;
    for (const b of hs) if (b.max[1] > top) top = b.max[1];
    const rise = top - s.y;
    if (rise > 0 && rise <= PLAYER.STEP_HEIGHT) {
      const y0 = s.y;
      s.y = top;
      if (!hits(world, s, h, tmpB).length) {
        ev.stepped += rise;
        s.onGround = true;
        return false;
      }
      s.y = y0;
    }
  }

  // 공중 모서리 잡기: 점프로 거의 닿은 상자·낮은 벽 위로 올라선다 (타이밍이 조금 어긋나도 넘어가게)
  if (!canStep) {
    let top = -Infinity;
    for (const b of hs) if (b.max[1] > top) top = b.max[1];
    const rise = top - s.y;
    if (rise > 0 && rise <= PLAYER.MANTLE_RISE && top - (s.airFrom ?? s.y) <= PLAYER.MANTLE_MAX + 1e-6) {
      const y0 = s.y;
      s.y = top;
      if (!hits(world, s, h, tmpB).length) {
        ev.stepped += rise; // 카메라는 계단처럼 부드럽게 따라 올라감
        ev.mantled = true;
        s.vy = Math.min(s.vy, 0);
        s.onGround = true;
        return false;
      }
      s.y = y0;
    }
  }

  // 막힌 면에 붙인다
  const R = PLAYER.RADIUS;
  let p;
  if (d > 0) {
    let m = Infinity;
    for (const b of hs) m = Math.min(m, b.min[axis]);
    p = Math.max(old, Math.min(old + d, m - R));
  } else {
    let m = -Infinity;
    for (const b of hs) m = Math.max(m, b.max[axis]);
    p = Math.min(old, Math.max(old + d, m + R));
  }
  s[key] = p;
  if (hits(world, s, h, tmpB).length) s[key] = old;
  if (axis === 0) s.vx = 0; else s.vz = 0;
  return true;
}

function moveV(s, d, h, world, ev, wasGround) {
  if (d === 0) return false;
  const old = s.y;
  const vyBefore = s.vy;
  s.y = old + d;
  const hs = hits(world, s, h, tmpA);
  if (!hs.length) return false;
  if (d < 0) {
    let top = -Infinity;
    for (const b of hs) top = Math.max(top, b.max[1]);
    s.y = Math.min(old, top);
    if (!wasGround) ev.landSpeed = -vyBefore;
    s.onGround = true;
  } else {
    let bot = Infinity;
    for (const b of hs) bot = Math.min(bot, b.min[1]);
    s.y = Math.max(old, bot - h);
  }
  if (hits(world, s, h, tmpB).length) s.y = old;
  s.vy = 0;
  return true;
}
