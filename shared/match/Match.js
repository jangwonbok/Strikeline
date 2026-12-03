// 한 경기의 전체 시뮬레이션 — 서버 권한 판정을 그대로 옮길 수 있게 Three.js·DOM 없이 작성.
// 지금은 브라우저에서 실행 (봇 대전 / 훈련장). 3단계에서 서버 Room 이 같은 클래스를 실행한다.

import { DT, PLAYER, MOVE_STATE } from '../constants.js';
import { mulberry32, hash32 } from '../math.js';
import { CollisionWorld } from '../collision.js';
import { NavGrid } from '../nav.js';
import { createMover, stepMovement, eyeOf, moveStateOf } from '../movement.js';
import { createArsenal, stepArsenal, curSlot, speedMulOf } from '../arsenal.js';
import { WEAPONS, shotDamage, meleeDamage } from '../weapons.js';
import { traceShot, MAX_SHOT_DIST } from '../combat.js';
import { Bot } from '../bots/Bot.js';
import { THROWABLES, THROW_IDS, GRENADE, heDamage, smokeRadius, segmentBlockedBySmoke } from '../throwables.js';

const RESPAWN_TIME = 3.5;
const DUMMY_RESPAWN = 2.5;
const SPAWN_PROTECT = 3; // 부활 후 무적 (초). 무적 중에도 공격 가능, 모든 피해 무시
const STEP_DIST = 2.1;
const ASSIST_MIN = 20;

export class Match {
  /**
   * @param opts { map, mode:'tdm'|'ffa'|'range', timeLimit(초), scoreLimit, seed }
   */
  constructor({ map, mode = 'tdm', timeLimit = 600, scoreLimit = 50, seed = 1 }) {
    this.map = map;
    this.mode = mode;
    this.team = mode === 'tdm';
    this.timeLimit = timeLimit;
    this.scoreLimit = scoreLimit;
    this.seed = seed | 0;
    this.rng = mulberry32(this.seed);
    this.world = new CollisionWorld(map.boxes);
    this.nav = mode === 'range' ? null : new NavGrid(this.world, map.bounds);
    this.players = [];
    this.byId = new Map();
    this.time = 0;
    this.tickNo = 0;
    this.scores = { red: 0, blue: 0 };
    this.ended = false;
    this.winner = null;
    this.events = [];
    this.nextId = 1;
    this.grenades = []; // 날아가는 수류탄·연막탄
    this.smokes = [];   // 퍼진 연막
    this.nadeId = 1;
    if (mode === 'range') {
      map.targets.forEach((t, i) => this.addPlayer({ name: `표적 ${i + 1}`, kind: 'dummy', dummy: t }));
    }
  }

  addPlayer({ name, team = null, kind = 'human', loadout = ['vk9', 'p7', 'knife'], difficulty = 'normal', charId = 0, dummy = null }) {
    const id = this.nextId++;
    const p = {
      id, name, team, kind, charId, loadout: [...loadout], difficulty,
      mover: createMover(), arsenal: createArsenal(loadout),
      x: 0, y: 0, z: 0, yaw: 0, pitch: 0, crouch: 0,
      hp: PLAYER.MAX_HP, alive: false, respawnT: 0, protectT: 0,
      input: { buttons: 0, yaw: 0, pitch: 0, slot: -1 },
      stats: { kills: 0, deaths: 0, assists: 0, shots: 0, hits: 0, heads: 0, damage: 0, streak: 0, bestStreak: 0 },
      damagers: new Map(), lastFireT: -99, lastHitBy: 0, lastHitT: -99, stepDist: 0,
      dummy, moveState: 0,
    };
    p.bot = kind === 'bot' ? new Bot(this, p, difficulty) : null;
    this.players.push(p);
    this.byId.set(id, p);
    this.spawn(p);
    return p;
  }

  removePlayer(id) {
    const p = this.byId.get(id);
    if (!p) return;
    this.players.splice(this.players.indexOf(p), 1);
    this.byId.delete(id);
  }

  isEnemy(a, b) {
    if (a === b) return false;
    if (a.kind === 'dummy' || b.kind === 'dummy') return true;
    return !this.team || a.team !== b.team;
  }

  // ───────────── 스폰 ─────────────
  spawn(p) {
    let sp;
    if (p.dummy) sp = { x: p.dummy.x, z: p.dummy.z, yaw: p.dummy.yaw };
    else sp = this.pickSpawn(p);
    p.mover = createMover(sp.x, sp.y ?? 0, sp.z);
    p.mover.onGround = true;
    p.crouch = p.dummy?.crouch || 0;
    p.mover.crouch = p.crouch;
    p.arsenal = createArsenal(p.dummy ? p.loadout : [...p.loadout, ...THROW_IDS]);
    p.hp = PLAYER.MAX_HP;
    p.alive = true;
    p.protectT = p.dummy ? 0 : SPAWN_PROTECT;
    p.input.yaw = p.yaw = sp.yaw;
    p.input.pitch = p.pitch = 0;
    p.input.buttons = 0;
    p.damagers.clear();
    p.dummyPhase = this.rng() * Math.PI * 2;
    this.sync(p);
    p.bot?.onSpawn();
    this.events.push({ type: 'spawn', pid: p.id });
  }

  pickSpawn(p) {
    const list = this.team ? this.map.spawns[p.team] : this.map.spawns.ffa;
    const enemies = this.players.filter((o) => o.alive && o.kind !== 'dummy' && this.isEnemy(p, o));
    const others = this.players.filter((o) => o.alive && o !== p);
    let best = list[0], bestScore = -Infinity;
    for (const s of list) {
      let minE = 60;
      for (const e of enemies) minE = Math.min(minE, Math.hypot(e.x - s.x, e.z - s.z));
      let blocked = false;
      for (const o of others) if (Math.hypot(o.x - s.x, o.z - s.z) < 1.2) blocked = true;
      const score = minE + this.rng() * 6 - (blocked ? 1000 : 0);
      if (score > bestScore) { bestScore = score; best = s; }
    }
    return best;
  }

  sync(p) {
    const m = p.mover;
    p.x = m.x; p.y = m.y; p.z = m.z; p.crouch = m.crouch;
  }

  // ───────────── 틱 ─────────────
  step() {
    this.events.length = 0;
    if (this.ended) return this.events;
    for (const p of this.players) if (p.bot && p.alive) p.bot.think(DT);
    for (const p of this.players) {
      if (!p.alive) {
        p.respawnT -= DT;
        if (p.respawnT <= 0) this.spawn(p);
        continue;
      }
      if (p.kind === 'dummy') { this.stepDummy(p); continue; }
      this.simulate(p);
    }
    this.stepGrenades();
    this.time += DT;
    this.tickNo++;
    if (this.mode !== 'range' && this.time >= this.timeLimit) this.finish();
    return this.events;
  }

  stepDummy(p) {
    const mv = p.dummy.move;
    if (!mv) return;
    const A = (mv.to - mv.from) / 2;
    const c = (mv.to + mv.from) / 2;
    p.dummyPhase += (DT * mv.speed) / A;
    p.mover.x = c + A * Math.sin(p.dummyPhase);
    this.sync(p);
  }

  simulate(p) {
    const inp = p.input;
    const a = p.arsenal;
    const m = p.mover;
    if (p.protectT > 0) p.protectT -= DT;

    const ev = stepMovement(m, inp, this.world, DT, speedMulOf(a));
    this.sync(p);
    p.yaw = inp.yaw;
    p.pitch = inp.pitch;
    if (ev.landed && ev.landSpeed > 4) this.events.push({ type: 'land', pid: p.id, hard: ev.landSpeed > 9 });
    if (ev.fallDamage > 0) this.damage(null, p, ev.fallDamage, 'legs', 'fall');
    if (m.y < -20 && p.alive) this.kill(p, null, 'fall', false);
    if (!p.alive) return;

    const ms = moveStateOf(m);
    p.moveState = ms;
    if (ms === MOVE_STATE.RUN) {
      p.stepDist += Math.hypot(m.vx, m.vz) * DT;
      if (p.stepDist >= STEP_DIST) { p.stepDist = 0; this.events.push({ type: 'step', pid: p.id }); }
    } else if (ms !== MOVE_STATE.AIR) p.stepDist = STEP_DIST * 0.6;

    const ctx = { yaw: inp.yaw, pitch: inp.pitch, moveState: ms, crouch: m.crouch, seed: hash32(this.seed, p.id) };
    const evs = stepArsenal(a, inp, ctx, DT);
    inp.slot = -1;
    const eye = { x: m.x, y: m.y + eyeOf(m.crouch), z: m.z };
    for (const e of evs) {
      if (e.type === 'shot') this.fire(p, e, eye);
      else if (e.type === 'melee') this.melee(p, e, eye);
      else if (e.type === 'throw') this.throwNade(p, e, eye);
      else this.events.push({ ...e, pid: p.id, weapon: curSlot(a).def.id });
    }
  }

  targetsFor(p) {
    return this.players.filter((o) => o !== p && o.alive && this.isEnemy(p, o));
  }

  fire(p, e, eye) {
    const def = WEAPONS[e.weapon];
    p.stats.shots++;
    p.lastFireT = this.time;
    const targets = this.targetsFor(p);
    const ends = [];
    const hits = new Map(); // victim → { dmg, head }
    for (const d of e.dirs) {
      const r = traceShot(this.world, targets, eye, d, MAX_SHOT_DIST);
      const t = r ? r.t : MAX_SHOT_DIST;
      const end = { x: eye.x + d.x * t, y: eye.y + d.y * t, z: eye.z + d.z * t, kind: r ? r.kind : 'none' };
      if (r?.kind === 'world') { end.normal = r.normal; end.mat = r.box.mat; }
      if (r?.kind === 'entity') {
        const h = hits.get(r.entity) || { dmg: 0, head: false, part: r.part };
        h.dmg += shotDamage(def, r.part, r.t);
        if (r.part === 'head') { h.head = true; h.part = 'head'; }
        hits.set(r.entity, h);
        end.victim = r.entity.id;
        end.part = r.part;
      }
      ends.push(end);
    }
    this.events.push({ type: 'shot', pid: p.id, weapon: def.id, from: eye, dir: e.dir, ends });
    if (hits.size) {
      p.stats.hits++;
      if ([...hits.values()].some((h) => h.head)) p.stats.heads++;
    }
    for (const [v, h] of hits) this.damage(p, v, h.dmg, h.part, def.id, h.head);
  }

  melee(p, e, eye) {
    const def = WEAPONS.knife;
    p.lastFireT = this.time;
    const r = traceShot(this.world, this.targetsFor(p), eye, e.dir, def.range);
    const ev = { type: 'melee', pid: p.id, heavy: e.heavy, hit: r?.kind || null };
    if (r?.kind === 'world') {
      ev.point = { x: eye.x + e.dir.x * r.t, y: eye.y + e.dir.y * r.t, z: eye.z + e.dir.z * r.t };
      ev.normal = r.normal;
    }
    this.events.push(ev);
    if (r?.kind === 'entity') {
      const dmg = meleeDamage(def, e.heavy, p.yaw, r.entity.yaw);
      this.damage(p, r.entity, dmg, r.part, 'knife', false, dmg >= 100);
    }
  }

  damage(att, vic, dmg, part, weapon, head = false, backstab = false) {
    if (!vic.alive || this.ended) return;
    if (vic.protectT > 0) return; // 부활 무적: 총·칼·수류탄·낙하 모두 무시
    vic.hp -= dmg;
    if (att) {
      vic.damagers.set(att.id, (vic.damagers.get(att.id) || 0) + dmg);
      att.stats.damage += dmg;
      vic.lastHitBy = att.id;
      vic.lastHitT = this.time;
    }
    this.events.push({
      type: 'hit', att: att?.id ?? 0, vic: vic.id, dmg, part, head, weapon, backstab,
      x: vic.x, y: vic.y + (head ? 1.58 : 1.15) * (1 - 0.34 * vic.crouch), z: vic.z,
    });
    if (vic.hp <= 0) this.kill(vic, att, weapon, head, backstab);
  }

  kill(vic, killer, weapon, head, backstab = false) {
    vic.alive = false;
    vic.hp = 0;
    vic.respawnT = vic.kind === 'dummy' ? DUMMY_RESPAWN : RESPAWN_TIME;
    vic.deathYaw = vic.yaw;
    if (vic.kind !== 'dummy') {
      vic.stats.deaths++;
      vic.stats.streak = 0;
    }
    let assist = null;
    if (killer && killer !== vic) {
      const ks = killer.stats;
      ks.kills++;
      ks.streak++;
      ks.bestStreak = Math.max(ks.bestStreak, ks.streak);
      if (this.team && vic.kind !== 'dummy') this.scores[killer.team]++;
      for (const [id, d] of vic.damagers) {
        if (id === killer.id || d < ASSIST_MIN) continue;
        const ap = this.byId.get(id);
        if (ap && (!this.team || ap.team === killer.team)) { ap.stats.assists++; assist = ap.id; }
      }
    } else if (vic.kind !== 'dummy') {
      // 자살(낙하): 개인전은 킬 -1 하지 않음, 팀전은 상대 팀 점수 없음
    }
    vic.damagers.clear();
    this.events.push({
      type: 'kill', killer: killer?.id ?? 0, victim: vic.id, weapon, head, backstab, assist,
      streak: killer ? killer.stats.streak : 0, x: vic.x, z: vic.z,
    });
    this.checkScore(killer);
  }

  // ───────────── 수류탄 · 연막탄 ─────────────
  throwNade(p, e, eye) {
    const def = THROWABLES[e.weapon];
    const sp = e.lob ? def.lobSpeed : def.throwSpeed;
    const d = e.dir;
    // 눈앞 조금 아래에서 출발, 살짝 위로 던짐 (+ 던지는 사람의 이동 속도 일부)
    const o = { x: eye.x + d.x * 0.4, y: eye.y - 0.1 + d.y * 0.4, z: eye.z + d.z * 0.4 };
    // 벽에 붙어서 던지면 손이 벽을 뚫지 않게 눈 위치에서 시작
    if (this.world.raycast(eye, d, 0.45)) { o.x = eye.x; o.y = eye.y - 0.1; o.z = eye.z; }
    const n = {
      id: this.nadeId++, type: def.type, def, owner: p.id,
      x: o.x, y: o.y, z: o.z,
      vx: d.x * sp + p.mover.vx * 0.5,
      vy: d.y * sp + sp * GRENADE.UP_BIAS + Math.max(0, p.mover.vy) * 0.5,
      vz: d.z * sp + p.mover.vz * 0.5,
      t: 0, rest: false,
    };
    this.grenades.push(n);
    p.lastFireT = this.time;
    this.events.push({ type: 'throw', pid: p.id, id: n.id, nade: def.type, lob: e.lob });
  }

  stepGrenades() {
    const g = GRENADE.GRAVITY;
    for (let i = this.grenades.length - 1; i >= 0; i--) {
      const n = this.grenades[i];
      n.t += DT;
      if (!n.rest) {
        n.vy -= g * DT;
        // 빠르면 쪼개서 움직이며 벽·바닥에 튕김
        const steps = Math.max(1, Math.ceil(Math.hypot(n.vx, n.vy, n.vz) * DT / 0.25));
        const h = DT / steps;
        for (let s = 0; s < steps && !n.rest; s++) {
          let rem = h;
          for (let k = 0; k < 3 && rem > 1e-5; k++) {
            const sp = Math.hypot(n.vx, n.vy, n.vz);
            if (sp < 1e-4) break;
            const dir = { x: n.vx / sp, y: n.vy / sp, z: n.vz / sp };
            const dist = sp * rem;
            const hit = this.world.raycast(n, dir, dist + 0.06);
            if (!hit || hit.t > dist + 0.06) { n.x += n.vx * rem; n.y += n.vy * rem; n.z += n.vz * rem; break; }
            const tt = Math.max(0, hit.t - 0.06);
            n.x += dir.x * tt; n.y += dir.y * tt; n.z += dir.z * tt;
            rem -= tt / sp;
            const [nx, ny, nz] = hit.normal;
            const vn = n.vx * nx + n.vy * ny + n.vz * nz;
            const impact = -vn;
            // 법선 성분은 반사·감쇠, 면 성분은 마찰
            n.vx = (n.vx - vn * nx) * GRENADE.FRICTION - vn * nx * GRENADE.BOUNCE;
            n.vy = (n.vy - vn * ny) * GRENADE.FRICTION - vn * ny * GRENADE.BOUNCE;
            n.vz = (n.vz - vn * nz) * GRENADE.FRICTION - vn * nz * GRENADE.BOUNCE;
            if (impact > 2) this.events.push({ type: 'bounce', id: n.id, nade: n.type, x: n.x, y: n.y, z: n.z, speed: impact });
            if (ny > 0.7 && Math.hypot(n.vx, n.vy, n.vz) < GRENADE.REST) { n.rest = true; n.vx = n.vy = n.vz = 0; }
          }
        }
        if (n.y < -20) n.rest = true;
      }
      const def = n.def;
      const due = n.type === 'smoke' ? n.t >= def.fuse && (n.rest || n.t >= def.fuse + 1.5) : n.t >= def.fuse;
      if (due) {
        this.grenades.splice(i, 1);
        if (n.type === 'he') this.explode(n);
        else this.popSmoke(n);
      }
    }
    for (let i = this.smokes.length - 1; i >= 0; i--) {
      const sm = this.smokes[i];
      if (this.time - sm.t0 > sm.def.duration + sm.def.fadeTime) this.smokes.splice(i, 1);
    }
  }

  explode(n) {
    const def = n.def;
    const att = this.byId.get(n.owner) || null;
    const c = { x: n.x, y: n.y + 0.15, z: n.z };
    this.events.push({ type: 'explode', id: n.id, x: n.x, y: n.y, z: n.z, owner: n.owner, radius: def.radius });
    for (const v of [...this.players]) {
      if (!v.alive) continue;
      const self = att && v === att;
      if (att && !self && !this.isEnemy(att, v)) continue; // 아군 피해 없음
      // 몸 가운데·머리 중 가까운 곳 기준, 벽에 가리면 피해 없음
      let best = Infinity;
      for (const hy of [0.9, 1.5]) {
        const tx = v.x, ty = v.y + hy * (1 - 0.34 * v.crouch), tz = v.z;
        const dx = tx - c.x, dy = ty - c.y, dz = tz - c.z;
        const d = Math.hypot(dx, dy, dz);
        if (d >= def.radius) continue;
        if (d > 0.05 && this.world.raycast(c, { x: dx / d, y: dy / d, z: dz / d }, d)) continue;
        best = Math.min(best, d);
      }
      if (best === Infinity) continue;
      let dmg = heDamage(def, best);
      if (self) dmg = Math.round(dmg * def.selfMul);
      if (dmg > 0) this.damage(att, v, dmg, 'body', 'he');
    }
  }

  popSmoke(n) {
    const sm = { id: n.id, x: n.x, y: n.y, z: n.z, t0: this.time, def: n.def };
    this.smokes.push(sm);
    this.events.push({ type: 'smoke', id: n.id, x: n.x, y: n.y, z: n.z });
  }

  /** 두 점 사이 시야가 연막에 막히는지 (봇 감지·이름표·미니맵) */
  smokeBlocks(a, b) {
    return this.smokes.length > 0 && segmentBlockedBySmoke(this.smokes, a, b, this.time);
  }

  /** 점이 연막 속에 있는지 (화면 안개용) — 0~1 */
  smokeAt(p) {
    let k = 0;
    for (const sm of this.smokes) {
      const r = smokeRadius(sm, this.time);
      if (r < 0.5) continue;
      const d = Math.hypot(p.x - sm.x, (p.y - (sm.y + r * 0.45)) * 1.35, p.z - sm.z);
      k = Math.max(k, Math.min(1, (r - d) / (r * 0.35)));
    }
    return Math.max(0, k);
  }

  checkScore(killer) {
    if (this.mode === 'range' || this.ended) return;
    if (this.team) {
      if (this.scores.red >= this.scoreLimit || this.scores.blue >= this.scoreLimit) this.finish();
    } else if (killer && killer.stats.kills >= this.scoreLimit) this.finish();
  }

  finish() {
    if (this.ended) return;
    this.ended = true;
    if (this.team) {
      const { red, blue } = this.scores;
      this.winner = red > blue ? 'red' : blue > red ? 'blue' : 'draw';
    } else {
      const ranked = this.ranking();
      this.winner = ranked.length > 1 && ranked[0].stats.kills === ranked[1].stats.kills ? 'draw' : ranked[0]?.id;
    }
    this.events.push({ type: 'end', winner: this.winner });
  }

  /** 킬 → 데스(적을수록) → 도움 순 */
  ranking(team = null) {
    return this.players
      .filter((p) => p.kind !== 'dummy' && (!team || p.team === team))
      .sort((a, b) => b.stats.kills - a.stats.kills || a.stats.deaths - b.stats.deaths || b.stats.assists - a.stats.assists);
  }

  mvp() {
    const all = this.ranking();
    let best = null, bs = -Infinity;
    for (const p of all) {
      const s = p.stats.kills * 100 + p.stats.assists * 40 + p.stats.heads * 15 - p.stats.deaths * 30;
      if (s > bs) { bs = s; best = p; }
    }
    return best;
  }
}
