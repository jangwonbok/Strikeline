// 봇 AI — 매 틱 사람과 같은 형태의 입력(버튼 + 시점 각도)을 만든다. 서버에서도 그대로 실행 가능.
// 상태: 순찰(내비 격자 경로) → 적 발견(시야각 + 벽 확인) → 반응 지연 후 조준·점사·좌우 이동 → 놓치면 마지막 위치 수색

import { BTN, PLAYER } from '../constants.js';
import { DEG, mulberry32, hash32, clamp } from '../math.js';
import { curSlot } from '../arsenal.js';
import { crouchScale } from '../hitbox.js';
import { PRIMARY_IDS } from '../weapons.js';

export const DIFFICULTY = {
  easy: { name: '쉬움', react: 0.65, turn: 200, aimErr: 4.0, errDecay: 1.2, head: 0.08, fov: 100, burst: [0.2, 0.45], pause: [0.4, 0.8], strafe: 0.35, comp: 0.25, crouch: 0, range: 45 },
  normal: { name: '보통', react: 0.38, turn: 320, aimErr: 2.6, errDecay: 2.0, head: 0.22, fov: 120, burst: [0.3, 0.6], pause: [0.25, 0.5], strafe: 0.7, comp: 0.55, crouch: 0.15, range: 60 },
  hard: { name: '어려움', react: 0.22, turn: 520, aimErr: 1.6, errDecay: 3.0, head: 0.42, fov: 140, burst: [0.4, 0.8], pause: [0.15, 0.32], strafe: 1, comp: 0.85, crouch: 0.3, range: 75 },
  expert: { name: '전문가', react: 0.15, turn: 720, aimErr: 1.0, errDecay: 4.0, head: 0.6, fov: 160, burst: [0.5, 1.0], pause: [0.1, 0.22], strafe: 1, comp: 0.95, crouch: 0.4, range: 90 },
  insane: { name: '악몽', react: 0.09, turn: 950, aimErr: 0.6, errDecay: 6.0, head: 0.8, fov: 180, burst: [0.6, 1.2], pause: [0.06, 0.15], strafe: 1, comp: 1, crouch: 0.5, range: 110 },
};
export const DIFF_ORDER = ['easy', 'normal', 'hard', 'expert', 'insane'];

/** 봇 무기 고르기 (돌격소총 위주) */
export function botLoadout(rng) {
  const r = rng();
  const primary = r < 0.38 ? 'vk9' : r < 0.66 ? 'ark' : r < 0.84 ? 'hornet' : r < 0.93 ? 'sg12' : 'lr50';
  return [PRIMARY_IDS.includes(primary) ? primary : 'vk9', rng() < 0.7 ? 'p7' : 'm9r', 'knife'];
}

const wrap = (a) => {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
};
const range = (rng, [a, b]) => a + (b - a) * rng();

export class Bot {
  constructor(match, p, difficulty) {
    this.match = match;
    this.p = p;
    this.cfg = DIFFICULTY[difficulty] || DIFFICULTY.normal;
    this.rng = mulberry32(hash32(match.seed, p.id, 77));
    this.onSpawn();
  }

  onSpawn() {
    this.path = null;
    this.pathIdx = 0;
    this.goal = null;
    this.repathT = 0;
    this.target = null;
    this.visible = false;
    this.seenT = 0;
    this.lastSeen = null;
    this.lastSeenT = -99;
    this.heard = null;
    this.heardT = -99;
    this.fireHold = 0;
    this.firePause = 0;
    this.toggle = false;
    this.strafe = 1;
    this.strafeT = 0;
    this.strafing = false;
    this.crouching = false;
    this.aimHead = false;
    this.off = { y: 0, p: 0 };
    this.senseT = this.rng() * 0.1;
    this.stuckT = 0;
    this.lastPos = { x: this.p.x, z: this.p.z };
    this.yaw = this.p.input.yaw;
    this.pitch = 0;
    this.idleLook = 0;
  }

  // ───────── 감지 ─────────
  sense() {
    const m = this.match, p = this.p, cfg = this.cfg;
    const eyeY = p.y + PLAYER.EYE_STAND * crouchScale(p.crouch);
    let best = null, bestD = Infinity;
    const keep = this.target;
    let keepVisible = false;
    for (const o of m.players) {
      if (!o.alive || o.kind === 'dummy' || !m.isEnemy(p, o)) continue;
      const dx = o.x - p.x, dz = o.z - p.z;
      const dist = Math.hypot(dx, dz);
      if (dist > cfg.range) continue;
      // 총소리 듣기
      if (m.time - o.lastFireT < 0.4 && dist < 35) { this.heard = { x: o.x, z: o.z }; this.heardT = m.time; }
      const ang = Math.abs(wrap(Math.atan2(-dx, -dz) - this.yaw));
      const shotBy = p.lastHitBy === o.id && m.time - p.lastHitT < 1.2;
      if (ang > (cfg.fov * DEG) / 2 && dist > 6 && !shotBy) continue;
      if (!this.los(p.x, eyeY, p.z, o)) continue;
      if (o === keep) keepVisible = true;
      if (dist < bestD) { bestD = dist; best = o; }
    }
    if (keepVisible) best = keep;
    if (best !== this.target) {
      this.target = best;
      this.seenT = 0;
      this.aimHead = this.rng() < cfg.head;
      this.crouching = this.rng() < cfg.crouch;
      this.strafing = this.rng() < cfg.strafe;
      const a = this.rng() * Math.PI * 2;
      this.off = { y: Math.cos(a), p: Math.sin(a) * 0.6 };
    }
    this.visible = !!best;
    if (!best && p.lastHitBy && m.time - p.lastHitT < 0.6) {
      // 맞았는데 안 보이면 맞은 쪽을 본다
      const att = m.byId.get(p.lastHitBy);
      if (att?.alive) { this.lastSeen = { x: att.x, z: att.z }; this.lastSeenT = m.time; }
    }
  }

  los(x, y, z, o) {
    const w = this.match.world;
    const k = crouchScale(o.crouch);
    for (const hy of [1.55 * k, 1.1 * k]) {
      const dx = o.x - x, dy = o.y + hy - y, dz = o.z - z;
      const d = Math.hypot(dx, dy, dz);
      const hit = w.raycast({ x, y, z }, { x: dx / d, y: dy / d, z: dz / d }, d);
      // 연막 너머는 안 보임
      if (!hit && !this.match.smokeBlocks({ x, y, z }, { x: o.x, y: o.y + hy, z: o.z })) return true;
    }
    return false;
  }

  // ───────── 판단 ─────────
  think(dt) {
    const m = this.match, p = this.p, cfg = this.cfg, inp = p.input;
    this.senseT -= dt;
    if (this.senseT <= 0) { this.senseT = 0.1; this.sense(); }

    let buttons = 0;
    let wantYaw = this.yaw, wantPitch = 0;
    let moveDir = null;
    const a = p.arsenal;
    const slot = curSlot(a);
    const def = slot.def;
    inp.slot = -1;
    const t = this.target?.alive ? this.target : null;

    // 주무기 탄이 다 떨어졌거나 칼을 들고 있으면 주무기로
    if (a.cur !== 0 && a.slots[0].ammo + a.slots[0].reserve > 0) inp.slot = 0;

    if (t && this.visible) {
      this.seenT += dt;
      const k = crouchScale(t.crouch);
      const eyeY = p.y + PLAYER.EYE_STAND * crouchScale(p.crouch);
      const tx = t.x + (t.mover.vx * 0.05), tz = t.z + (t.mover.vz * 0.05);
      const dx = tx - p.x, dz = tz - p.z;
      const dy = t.y + (this.aimHead ? 1.56 : 1.12) * k - eyeY;
      const hd = Math.hypot(dx, dz);
      const err = (cfg.aimErr * Math.exp(-this.seenT * cfg.errDecay) + 0.25) * DEG;
      const baseYaw = Math.atan2(-dx, -dz);
      const basePitch = Math.atan2(dy, hd);
      wantYaw = baseYaw + this.off.y * err;
      wantPitch = basePitch + this.off.p * err - a.recoilP * cfg.comp;

      const aimErr = Math.hypot(wrap(this.yaw - baseYaw), (this.pitch + a.recoilP) - basePitch);
      const tol = Math.max(2.5 * DEG, Math.atan2(0.35, hd));
      const inRange = def.kind === 'shotgun' ? hd < 16 : def.kind === 'melee' ? hd < 1.6 : true;
      const scoped = def.scope;
      if (scoped || (def.kind === 'rifle' && hd > 28)) buttons |= BTN.ADS;
      const ready = this.seenT > cfg.react + (scoped ? 0.35 : 0) && aimErr < tol && inRange;

      if (ready) {
        if (this.fireHold > 0) {
          this.fireHold -= dt;
          if (def.auto && !def.burst) buttons |= BTN.FIRE;
          else { this.toggle = !this.toggle; if (this.toggle) buttons |= BTN.FIRE; }
          if (this.fireHold <= 0) this.firePause = range(this.rng, cfg.pause) * (hd > 30 ? 1.5 : 1);
        } else if (this.firePause > 0) this.firePause -= dt;
        else this.fireHold = range(this.rng, cfg.burst) * (hd < 12 ? 1.8 : 1);
      }
      // 전투 중 이동: 좌우 흔들기, 가끔 앉기, 멀면 접근 / 산탄총은 돌진
      this.strafeT -= dt;
      if (this.strafeT <= 0) { this.strafe = this.rng() < 0.5 ? -1 : 1; this.strafeT = 0.35 + this.rng() * 0.8; }
      if (this.crouching && ready && def.kind !== 'shotgun') buttons |= BTN.CROUCH;
      else if (this.strafing) buttons |= this.strafe > 0 ? BTN.RIGHT : BTN.LEFT;
      if (hd > 35 || (def.kind === 'shotgun' && hd > 8) || def.kind === 'melee') moveDir = { x: dx, z: dz };
      this.lastSeen = { x: t.x, z: t.z };
      this.lastSeenT = m.time;
      this.goal = null;
    } else {
      this.seenT = 0;
      this.fireHold = 0;
      // 재장전 (적이 없을 때)
      if (def.mag && slot.ammo < def.mag * 0.4 && slot.reserve > 0 && a.state === 'ready') buttons |= BTN.RELOAD;
      // 목표 정하기: 마지막 목격 위치 → 총소리 → 순찰
      if (this.lastSeen && m.time - this.lastSeenT < 5) this.setGoal(this.lastSeen.x, this.lastSeen.z, 'chase');
      else if (this.heard && m.time - this.heardT < 4) this.setGoal(this.heard.x, this.heard.z, 'heard');
      else if (!this.goal) this.patrol();
      moveDir = this.follow(dt);
      if (moveDir) {
        wantYaw = Math.atan2(-moveDir.x, -moveDir.z);
        // 가끔 옆을 살핀다
        this.idleLook += dt;
        wantYaw += Math.sin(this.idleLook * 0.9) * 0.35;
      }
      wantPitch = 0;
    }

    // 이동 버튼 (시점 기준 8방향)
    if (moveDir) {
      const len = Math.hypot(moveDir.x, moveDir.z) || 1;
      const sy = Math.sin(this.yaw), cy = Math.cos(this.yaw);
      const fwd = (moveDir.x * -sy + moveDir.z * -cy) / len;
      const right = (moveDir.x * cy + moveDir.z * -sy) / len;
      if (fwd > 0.38) buttons |= BTN.FWD; else if (fwd < -0.38) buttons |= BTN.BACK;
      if (right > 0.38) buttons |= BTN.RIGHT; else if (right < -0.38) buttons |= BTN.LEFT;
    }

    // 끼임 감지 → 점프 + 경로 다시 찾기
    const moved = Math.hypot(p.x - this.lastPos.x, p.z - this.lastPos.z);
    if (buttons & (BTN.FWD | BTN.BACK | BTN.LEFT | BTN.RIGHT) && moved < 0.02) {
      this.stuckT += dt;
      if (this.stuckT > 0.6) { buttons |= BTN.JUMP; this.repathT = 0; }
      if (this.stuckT > 1.6) { this.goal = null; this.stuckT = 0; }
    } else this.stuckT = 0;
    this.lastPos.x = p.x; this.lastPos.z = p.z;

    // 부드럽게 회전 (사람처럼 회전 속도 제한)
    const maxTurn = cfg.turn * DEG * dt;
    this.yaw += clamp(wrap(wantYaw - this.yaw), -maxTurn, maxTurn);
    this.pitch += clamp(wantPitch - this.pitch, -maxTurn, maxTurn);
    this.pitch = clamp(this.pitch, -1.4, 1.4);
    inp.yaw = this.yaw;
    inp.pitch = this.pitch;
    inp.buttons = buttons;
  }

  setGoal(x, z, kind) {
    if (this.goal && this.goal.kind === kind && Math.hypot(this.goal.x - x, this.goal.z - z) < 3) return;
    this.goal = { x, z, kind };
    this.path = null;
  }

  patrol() {
    const m = this.match, p = this.p;
    // 팀전: 60% 확률로 상대 진영 쪽, 나머지는 맵 전체
    const enemySide = m.team && this.rng() < 0.6 ? (p.team === 'red' ? 1 : -1) : 0;
    const k = m.nav.randomCell(this.rng, (c) => (enemySide ? c.x * enemySide > 0 : true) && Math.hypot(c.x - p.x, c.z - p.z) > 12);
    const c = m.nav.center(k);
    this.goal = { x: c.x, z: c.z, kind: 'patrol' };
    this.path = null;
  }

  follow(dt) {
    const p = this.p, nav = this.match.nav;
    if (!this.goal) return null;
    this.repathT -= dt;
    if (!this.path || this.repathT <= 0) {
      this.path = nav.findPath(p.x, p.z, this.goal.x, this.goal.z);
      this.pathIdx = 0;
      this.repathT = 3;
      if (!this.path) { this.goal = null; return null; }
    }
    while (this.pathIdx < this.path.length) {
      const w = this.path[this.pathIdx];
      if (Math.hypot(w.x - p.x, w.z - p.z) < 0.6) this.pathIdx++;
      else break;
    }
    if (this.pathIdx >= this.path.length) {
      if (this.goal.kind === 'chase' || this.goal.kind === 'heard') { this.lastSeen = null; this.heard = null; }
      this.goal = null;
      this.path = null;
      return null;
    }
    const w = this.path[this.pathIdx];
    return { x: w.x - p.x, z: w.z - p.z };
  }
}
