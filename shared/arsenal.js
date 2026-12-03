// 플레이어 무기 상태: 무기 교체, 재장전, 연사, 탄 퍼짐, 반동
// 결정적: 같은 입력·시드면 클라이언트와 서버가 같은 탄 방향을 계산한다.

import { WEAPONS } from './weapons.js';
import { THROWABLES } from './throwables.js';

/** 총·칼·투척 무기 정의 찾기 */
export const itemDef = (id) => WEAPONS[id] || THROWABLES[id];
import { BTN, MOVE_STATE } from './constants.js';
import { DEG, approach, mulberry32, hash32, dirFromAngles } from './math.js';

export function createArsenal(ids) {
  const slots = ids.map((id) => {
    const def = itemDef(id);
    return { def, ammo: def.kind === 'throw' ? def.count : def.mag ?? 0, reserve: def.reserve ?? 0 };
  });
  return {
    slots, cur: 0, last: Math.min(1, slots.length - 1),
    state: 'draw', timer: slots[0].def.drawTime,
    cooldown: 0, recoilP: 0, recoilY: 0, shotIndex: 0, sinceShot: 99,
    bloom: 0, shotNo: 0, ads: false, prevButtons: 0, burstLeft: 0,
  };
}

export const curSlot = (a) => a.slots[a.cur];

export function switchTo(a, i) {
  if (i < 0 || i >= a.slots.length || i === a.cur) return false;
  if (a.slots[i].def.kind === 'throw' && a.slots[i].ammo <= 0) return false; // 다 던진 투척 무기는 못 고름
  if (a.state === 'prime') return false; // 핀 뽑은 채로는 못 바꿈
  a.last = a.cur;
  a.cur = i;
  a.state = 'draw';
  a.timer = a.slots[i].def.drawTime;
  a.shotIndex = 0;
  a.bloom = 0;
  a.ads = false;
  a.burstLeft = 0;
  return true;
}

/** 현재 탄 퍼짐 (라디안, 원뿔 반각) */
export function spreadOf(a, ctx) {
  const d = curSlot(a).def;
  if (!d.spread) return 0;
  const m = d.spreadMul;
  const ms = ctx.moveState;
  let k = ms === MOVE_STATE.AIR ? m.air : ms === MOVE_STATE.RUN ? m.run : ms === MOVE_STATE.WALK ? m.walk : m.stand;
  if (ctx.crouch > 0.5 && ms !== MOVE_STATE.AIR) k *= m.crouch;
  if (a.ads) k *= m.ads;
  return (d.spread * k + a.bloom) * DEG;
}

export function speedMulOf(a) {
  const d = curSlot(a).def;
  if (d.kind === 'throw') return d.moveMul;
  return d.moveMul * (a.ads ? d.adsMoveMul : 1);
}

/**
 * 한 틱 진행.
 * @param inp { buttons, slot(-1 = 변경 없음) }
 * @param ctx { yaw, pitch, moveState, crouch, seed }
 * @returns 이벤트 배열: switch / reloadStart / reloadEnd / shot / melee / dry
 */
export function stepArsenal(a, inp, ctx, dt, out = []) {
  out.length = 0;
  const b = inp.buttons | 0;
  const pressed = b & ~a.prevButtons;
  a.prevButtons = b;

  if (inp.slot >= 0 && switchTo(a, inp.slot)) out.push({ type: 'switch', slot: a.cur });
  const w = curSlot(a);
  const d = w.def;

  a.cooldown -= dt;

  // 꺼내기 / 재장전 / 투척 후 진행 ('prime' = 핀 뽑고 쥐고 있는 중: 버튼을 뗄 때까지)
  if (a.state !== 'ready' && a.state !== 'prime') {
    a.timer -= dt;
    if (a.timer <= 0) {
      if (a.state === 'reload') {
        const take = Math.min(d.mag - w.ammo, w.reserve);
        w.ammo += take;
        w.reserve -= take;
        out.push({ type: 'reloadEnd' });
      }
      a.state = 'ready';
      a.timer = 0;
      // 마지막 투척 무기를 던졌으면 이전 무기로
      if (d.kind === 'throw' && w.ammo <= 0) {
        const back = a.slots[a.last] && a.slots[a.last].def.kind !== 'throw' ? a.last : 0;
        if (switchTo(a, back)) out.push({ type: 'switch', slot: a.cur });
        return out;
      }
    }
  }

  if (d.kind === 'throw') { stepThrow(a, w, d, b, pressed, ctx, dt, out); return out; }

  a.ads = !!(b & BTN.ADS) && a.state !== 'reload' && d.kind !== 'melee';

  // 재장전: R 키, 또는 탄창이 비면 자동
  if (d.mag && a.state === 'ready' && w.ammo < d.mag && w.reserve > 0) {
    if (pressed & BTN.RELOAD || (w.ammo === 0 && a.cooldown <= 1e-6)) {
      a.state = 'reload';
      a.timer = d.reloadTime;
      a.ads = false;
      out.push({ type: 'reloadStart', time: d.reloadTime });
    }
  }

  let firing = false;
  if (d.kind === 'melee') {
    const light = b & BTN.FIRE;
    const heavy = !light && b & BTN.ADS;
    if ((light || heavy) && a.state === 'ready') {
      firing = true;
      if (a.cooldown <= 1e-6) {
        a.cooldown = heavy ? d.heavyRate : d.rate;
        out.push({ type: 'melee', heavy: !!heavy, dir: dirFromAngles(ctx.yaw, ctx.pitch) });
      }
    }
  } else if (d.burst) {
    // 점사: 한 번 누르면 정해진 발수를 연속 발사
    if (pressed & BTN.FIRE && a.state === 'ready' && a.burstLeft === 0 && a.cooldown <= 1e-6) {
      if (w.ammo <= 0) out.push({ type: 'dry' });
      else a.burstLeft = d.burst;
    }
    if (a.burstLeft > 0) {
      firing = true;
      while (a.burstLeft > 0 && a.cooldown <= 1e-6 && w.ammo > 0 && a.state === 'ready') {
        fireOne(a, w, d, ctx, out);
        a.burstLeft--;
        a.cooldown += a.burstLeft > 0 ? 60 / d.rpm : d.burstDelay;
      }
      if (w.ammo <= 0 || a.state !== 'ready') a.burstLeft = 0;
    } else if (b & BTN.FIRE) firing = true;
  } else {
    const trig = d.auto ? b & BTN.FIRE : pressed & BTN.FIRE;
    if (trig && a.state === 'ready') {
      if (w.ammo <= 0) {
        if (pressed & BTN.FIRE) out.push({ type: 'dry' });
      } else {
        firing = true;
        while (a.cooldown <= 1e-6 && w.ammo > 0) {
          fireOne(a, w, d, ctx, out);
          a.cooldown += 60 / d.rpm;
          if (!d.auto) break;
        }
      }
    } else if (!d.auto && b & BTN.FIRE) {
      firing = true; // 반자동: 누르고 있는 동안 쿨다운 유지
    }
  }
  if (!firing && a.cooldown < 0) a.cooldown = 0;

  // 반동 회복 · 탄 퍼짐 회복
  a.sinceShot += dt;
  if (d.recoil) {
    if (a.sinceShot > d.recoverDelay) {
      const r = d.recoverRate * DEG * dt;
      a.recoilP = approach(a.recoilP, 0, r);
      a.recoilY = approach(a.recoilY, 0, r * 0.6);
    }
    if (a.sinceShot > d.resetTime) a.shotIndex = 0;
    a.bloom = Math.max(0, a.bloom - d.bloomDecay * dt);
  } else {
    a.recoilP = approach(a.recoilP, 0, 20 * DEG * dt);
    a.recoilY = approach(a.recoilY, 0, 20 * DEG * dt);
  }
  return out;
}

/** 투척: 누르면 핀 뽑기(prime) → 떼면 던짐. 좌클릭 = 멀리, 우클릭 = 짧게 */
function stepThrow(a, w, d, b, pressed, ctx, dt, out) {
  a.ads = false;
  const HOLD = BTN.FIRE | BTN.ADS;
  if (a.state === 'ready' && w.ammo > 0 && pressed & HOLD) {
    a.state = 'prime';
    a.timer = 0;
    a.lob = !(b & BTN.FIRE);
    out.push({ type: 'prime' });
  }
  if (a.state === 'prime') {
    a.timer += dt;
    if (!(b & HOLD) && a.timer >= d.pinTime) {
      w.ammo--;
      out.push({ type: 'throw', weapon: d.id, lob: !!a.lob, dir: dirFromAngles(ctx.yaw, ctx.pitch) });
      a.state = 'throw';
      a.timer = d.recoverTime;
    }
  }
  a.recoilP = approach(a.recoilP, 0, 20 * DEG * dt);
  a.recoilY = approach(a.recoilY, 0, 20 * DEG * dt);
}

function fireOne(a, w, d, ctx, out) {
  let sp = spreadOf(a, ctx);
  if (a.shotIndex === 0 && ctx.moveState === MOVE_STATE.STAND) sp *= d.firstShotMul ?? 1;
  const rng = mulberry32(hash32(ctx.seed | 0, a.shotNo));
  const dirs = [];
  const pellets = d.pellets || 1;
  for (let i = 0; i < pellets; i++) {
    // 산탄은 원뿔 안에 고르게, 단발은 가운데로 몰리게
    const r = sp * (pellets > 1 ? Math.sqrt(rng()) : Math.sqrt(rng()) * rng() * 1.3);
    const th = rng() * Math.PI * 2;
    const pitch = ctx.pitch + a.recoilP + r * Math.cos(th);
    const yaw = ctx.yaw - a.recoilY + (r * Math.sin(th)) / Math.max(0.2, Math.cos(pitch));
    dirs.push(dirFromAngles(yaw, pitch));
  }
  out.push({ type: 'shot', weapon: d.id, shotNo: a.shotNo, dir: dirs[0], dirs });

  w.ammo--;
  a.shotNo++;
  const k = d.recoil[Math.min(a.shotIndex, d.recoil.length - 1)];
  a.recoilP = Math.min(a.recoilP + k[0] * DEG, d.recoilMax * DEG);
  a.recoilY += k[1] * DEG;
  a.shotIndex++;
  a.sinceShot = 0;
  a.bloom = Math.min(a.bloom + d.bloom, d.bloomMax);
}
