// 경기 화면: 공용 Match 를 30Hz 로 돌리고, 결과를 3D·HUD·사운드로 표현한다.
// 온라인(3단계)에서는 Match 가 서버로 옮겨가고, 여기는 입력 전송 + 스냅샷 보간으로 바뀐다.
import * as THREE from 'three';
import { DT, PLAYER, MOVE_STATE } from '../../shared/constants.js';
import { lerp, clamp, mulberry32 } from '../../shared/math.js';
import { Match } from '../../shared/match/Match.js';
import { MAPS, MODES } from '../../shared/maps/index.js';
import { eyeOf, moveStateOf } from '../../shared/movement.js';
import { curSlot, spreadOf } from '../../shared/arsenal.js';
import { rayEntity, crouchScale } from '../../shared/hitbox.js';
import { WEAPONS } from '../../shared/weapons.js';
import { botLoadout } from '../../shared/bots/Bot.js';
import { buildMapView } from '../render/MapView.js';
import { Effects } from '../render/Effects.js';
import { SoldierView, tickShield } from '../render/SoldierView.js';
import { ThrowFX } from '../render/ThrowFX.js';
import { DummyView } from '../range/TargetRange.js';

const MEDALS = { 2: '더블 킬', 3: '트리플 킬', 4: '쿼드라 킬', 5: '펜타 킬' };
const TEAM_COLOR = { red: '#ff5a4e', blue: '#4ea2ff', none: '#ff5a4e' };

export class MatchClient {
  /**
   * cfg: { mode, mapId, timeLimit, scoreLimit, human:{name,team,loadout,charId}, bots:[{name,team,difficulty,charId}] }
   */
  constructor(app, cfg) {
    this.app = app;
    this.cfg = cfg;
    const { sm, input, hud } = app;
    this.sm = sm; this.input = input; this.hud = hud; this.sfx = app.sfx; this.vm = app.vm;
    this.settings = app.settings;
    this.map = MAPS[cfg.mapId];
    this.mode = cfg.mode;
    const seed = (Math.random() * 2 ** 31) | 0;
    this.match = new Match({ map: this.map, mode: cfg.mode, timeLimit: cfg.timeLimit, scoreLimit: cfg.scoreLimit, seed });
    const rng = mulberry32(seed ^ 0x5bd1);
    this.me = this.match.addPlayer({ ...cfg.human, kind: 'human' });
    for (const b of cfg.bots || []) {
      const p = this.match.addPlayer({ ...b, kind: 'bot', loadout: botLoadout(rng) });
      p.level = b.level;
    }

    const world = sm.makeWorld(this.map);
    this.scene = world.scene;
    this.flashLight = world.flash;
    sm.setScene(this.scene);
    buildMapView(this.map, this.scene);
    this.effects = new Effects(this.scene);
    this.throwFX = new ThrowFX(this.scene, this.effects);
    this.shake = 0;               // 폭발 화면 흔들림
    this.sway = { y: 0, p: 0, t: 0, k: 0 }; // 저격 조준경 흔들림 (숨쉬기)
    this.views = new Map();
    for (const p of this.match.players) this.ensureView(p);

    this.prev = new Map();
    this.savePrev();
    this.acc = 0;
    this.fovCur = this.settings.fov;
    this.smoothY = null;
    this.flash = 0;
    this.scoped = false;
    this.tagHold = new Map(); // 적 이름표를 잠깐 유지 (조준선이 몸 가장자리를 오갈 때 깜빡임 방지)
    this.rangeStats = { shots: 0, hits: 0, heads: 0, kills: 0, lastTTK: null };
    this.firstHit = new Map();
    this.deathInfo = null;
    this.visibleEnemies = new Set();
    this.visT = 0;
    this.endT = -1;
    this.done = false;
    this.debug = false;
    this.paused = false;
    this._v = new THREE.Vector3();
    this._v2 = new THREE.Vector3();
    this._dir = new THREE.Vector3();

    hud.clear();
    hud.setMode(this.mode);
    hud.setCrosshairColor(this.settings.crosshair);
    hud.setWeapon(this.me.arsenal);
    this.input.yaw = this.me.yaw;
    this.input.pitch = 0;
    this.vm.setWeapon(curSlot(this.me.arsenal).def.id);
    sm.showVM = true;
    if (this.mode !== 'range') {
      hud.showNotice(`${MODES[this.mode].name} 시작 — 목표 ${cfg.scoreLimit}킬`, 'gold', 2.5);
      this.sfx.horn(true);
    }
  }

  ensureView(p) {
    if (p === this.me || this.views.has(p.id)) return;
    const rel = this.match.team && p.team === this.me.team ? 'ally' : 'enemy'; // 개인전은 모두 적
    this.views.set(p.id, p.kind === 'dummy' ? new DummyView(this.scene, p) : new SoldierView(this.scene, p, rel));
  }

  savePrev() {
    for (const p of this.match.players) {
      let s = this.prev.get(p.id);
      if (!s) { s = {}; this.prev.set(p.id, s); }
      s.x = p.x; s.y = p.y; s.z = p.z; s.yaw = p.yaw; s.pitch = p.pitch; s.crouch = p.crouch;
      s.rp = p.arsenal.recoilP; s.ry = p.arsenal.recoilY;
    }
  }

  onKey(code) {
    if (code === 'F3') this.debug = !this.debug;
    if (this.mode === 'range') {
      if (code === 'KeyN') {
        this.rangeStats.lastTTK = null;
        Object.assign(this.me.stats, { shots: 0, hits: 0, heads: 0, kills: 0, streak: 0 });
      }
      if (code === 'Backspace' && this.me.alive) this.match.spawn(this.me);
    }
  }

  // ───────────────────────── 시뮬레이션 ─────────────────────────
  tick() {
    const me = this.me;
    const a = me.arsenal;
    const locked = this.input.locked && !this.match.ended;
    const buttons = locked ? this.input.sampleButtons() : 0;
    const { slot, cmd } = this.input.takeSlot();
    const n = a.slots.length;
    let s = slot;
    if (cmd === 'last') s = a.last;
    else if (cmd === 'next') s = (a.cur + 1) % n;
    else if (cmd === 'prev') s = (a.cur - 1 + n) % n;
    me.input.buttons = me.alive ? buttons : 0;
    // 조준경 흔들림을 실제 조준 방향에 더한다 → 화면 가운데(레티클)와 탄착점이 항상 일치
    me.input.yaw = this.input.yaw + this.sway.y;
    me.input.pitch = this.input.pitch + this.sway.p;
    me.input.slot = me.alive ? s : -1;

    this.savePrev();
    this.throwFX.savePrev(this.match.grenades);
    const events = this.match.step();
    for (const e of events) this.handle(e);

    // 사격장: 예비 탄약 무한 + 체력 회복
    if (this.mode === 'range') {
      for (const sl of me.arsenal.slots) if (sl.def.mag && sl.reserve === 0) sl.reserve = sl.def.reserve;
      if (me.hp < 100 && this.match.time - (me.lastHitT || -99) > 4) me.hp = Math.min(100, me.hp + 50 * DT);
    }
    if (this.match.ended && this.endT < 0) this.endT = 0;
  }

  spatial(pos, range = 70) {
    const cam = this.sm.camera.position;
    const dx = pos.x - cam.x, dy = pos.y - cam.y, dz = pos.z - cam.z;
    const dist = Math.hypot(dx, dy, dz);
    const vol = Math.pow(clamp(1 - dist / range, 0, 1), 1.6);
    const yaw = this.input.yaw;
    const pan = dist > 0.5 ? clamp((dx * Math.cos(yaw) - dz * Math.sin(yaw)) / dist, -1, 1) * 0.85 : 0;
    return { vol, pan };
  }

  handle(e) {
    const m = this.match;
    const me = this.me;
    const P = (id) => m.byId.get(id);
    switch (e.type) {
      case 'shot': {
        const p = P(e.pid);
        const mine = p === me;
        const from = mine
          ? this.vm.muzzleWorld(this.sm.camera, this._v)
          : this.views.get(p.id)?.muzzleWorld(this._v) || this._v.set(e.from.x, e.from.y, e.from.z);
        if (mine) {
          const kind = WEAPONS[e.weapon]?.kind;
          this.hud.kickCross(kind === 'sniper' ? 16 : kind === 'shotgun' ? 12 : kind === 'pistol' ? 8 : 5);
          this.vm.onShot();
          this.sfx.shot(e.weapon);
          this.flash = 0.05;
          this.rangeStats.shots++;
        } else {
          this.views.get(p.id)?.onShot();
          this.sfx.shot(e.weapon, this.spatial(e.from));
        }
        e.ends.forEach((end, i) => {
          const pt = this._v2.set(end.x, end.y, end.z);
          // 조준경 상태에선 내 트레이서를 그리지 않는다: 숨겨진 총구(화면 옆)에서 나와 확대 화면을 가로지르며 번쩍임
          if ((i === 0 || i % 3 === 0) && !(mine && this.scoped)) this.effects.tracer(from, pt, mine);
          if (end.kind === 'world') {
            const nrm = this._dir.set(end.normal[0], end.normal[1], end.normal[2]);
            this.effects.decal(pt, nrm);
            this.effects.burst(pt, nrm, end.mat === 'metal' || end.mat === 'steel' || end.mat?.startsWith('cont') ? 'spark' : 'dust', 5);
          } else if (end.kind === 'entity') {
            const v = P(end.victim);
            this.effects.burst(pt, this._dir.set(-e.dir.x, -e.dir.y, -e.dir.z), v?.kind === 'dummy' ? 'dust' : 'hit', end.part === 'head' ? 12 : 6);
            if (v?.kind === 'dummy') this.views.get(v.id)?.hit();
          }
        });
        break;
      }
      case 'hit': {
        const vic = P(e.vic);
        if (e.att === me.id) {
          this.hud.hit(e.head, vic.hp <= 0);
          this.sfx.hit(e.head);
          this.hud.floatDamage(this._v.set(e.x, e.y, e.z), e.dmg, e.head);
          if (!this.firstHit.has(vic.id)) this.firstHit.set(vic.id, m.time);
        }
        if (vic === me) {
          const att = P(e.att);
          let ang = null;
          if (att) {
            const dx = att.x - me.x, dz = att.z - me.z;
            ang = -(Math.atan2(-dx, -dz) - this.input.yaw);
          }
          this.hud.hurt(ang);
          this.sfx.hurt();
        }
        break;
      }
      case 'kill': {
        const killer = P(e.killer);
        const vic = P(e.victim);
        const info = (p) => p && { name: p.name, team: this.match.team ? p.team : (p === me ? 'blue' : 'red'), me: p === me };
        if (vic.kind !== 'dummy') this.hud.addKill(killer && killer !== vic ? info(killer) : null, info(vic), e.weapon, e.head, e.backstab);
        if (killer === me && vic !== me) {
          this.sfx.kill();
          if (e.backstab) this.hud.showNotice('뒤찌르기!', 'gold');
          else this.hud.showNotice(e.head ? '헤드샷 처치' : `${vic.name} 처치`, e.head ? 'gold' : '');
          if (this.mode !== 'range' && (MEDALS[e.streak] || e.streak > 5)) this.hud.showMedal(MEDALS[e.streak] || `${e.streak} 연속 처치`);
          this.rangeStats.kills++;
          if (this.firstHit.has(vic.id)) this.rangeStats.lastTTK = m.time - this.firstHit.get(vic.id);
        }
        if (e.assist === me.id) this.hud.showNotice('도움 +1', '', 1);
        this.firstHit.delete(vic.id);
        if (vic === me) {
          this.deathInfo = { killer: killer && killer !== me ? killer : null, weapon: e.weapon, x: me.x, y: me.y, z: me.z, yaw: this.input.yaw, pitch: this.input.pitch };
          this.sm.showVM = false;
          this.sfx.cancelReload();
        }
        break;
      }
      case 'spawn': {
        const p = P(e.pid);
        this.ensureView(p);
        const pv = this.prev.get(p.id);
        if (pv) Object.assign(pv, { x: p.x, y: p.y, z: p.z, yaw: p.yaw, crouch: p.crouch });
        if (p === me) {
          this.input.yaw = p.yaw;
          this.input.pitch = 0;
          this.deathInfo = null;
          this.smoothY = null;
          this.sm.showVM = true;
          this.vm.setWeapon(curSlot(p.arsenal).def.id);
          this.hud.setWeapon(p.arsenal);
        }
        break;
      }
      case 'step': {
        const p = P(e.pid);
        if (p === me) this.sfx.step(this.groundMat(p));
        else this.sfx.step(this.groundMat(p), this.spatial({ x: p.x, y: p.y, z: p.z }, 24));
        break;
      }
      case 'land': {
        const p = P(e.pid);
        this.sfx.land(e.hard, p === me ? null : this.spatial({ x: p.x, y: p.y, z: p.z }, 24));
        break;
      }
      case 'melee': {
        const p = P(e.pid);
        if (p === me) { this.vm.onMelee(e.heavy); this.sfx.swing(e.heavy); }
        else this.sfx.swing(e.heavy, this.spatial({ x: p.x, y: p.y + 1.4, z: p.z }, 20));
        if (e.point) this.effects.burst(this._v.set(e.point.x, e.point.y, e.point.z), this._dir.set(...e.normal), 'dust', 5);
        break;
      }
      case 'reloadStart': if (e.pid === me.id) this.sfx.reload(e.time, e.weapon); break;
      case 'switch':
        if (e.pid === me.id) {
          this.sfx.cancelReload();
          this.sfx.draw();
          this.vm.setWeapon(curSlot(me.arsenal).def.id);
          this.hud.setWeapon(me.arsenal);
        }
        break;
      case 'dry': if (e.pid === me.id) this.sfx.dry(); break;
      // ── 수류탄 · 연막탄 ──
      case 'prime': if (e.pid === me.id) this.sfx.pin(); break;
      case 'throw': {
        const p = P(e.pid);
        if (p === me) { this.sfx.toss(); this.hud.setWeapon(me.arsenal); }
        else this.sfx.toss(this.spatial({ x: p.x, y: p.y + 1.4, z: p.z }, 25));
        break;
      }
      case 'bounce': this.sfx.bounce(e.speed, this.spatial(e, 30)); break;
      case 'explode': {
        this.throwFX.explode(e.x, e.y, e.z, e.radius);
        this.sfx.explode(this.spatial(e, 140));
        const d = Math.hypot(e.x - this.sm.camera.position.x, e.y - this.sm.camera.position.y, e.z - this.sm.camera.position.z);
        if (me.alive && d < 24) {
          this.shake = Math.max(this.shake, 1 - d / 24);
          // 섬광: 가깝고 폭발 쪽을 볼수록 강하게
          const c = this.sm.camera, fx = -Math.sin(c.rotation.y), fz = -Math.cos(c.rotation.y);
          const face = ((e.x - c.position.x) * fx + (e.z - c.position.z) * fz) / Math.max(0.5, d);
          const k = (1 - d / 24) ** 1.5 * (0.35 + 0.65 * Math.max(0, face));
          if (k > 0.05) this.hud.blast(k);
        }
        break;
      }
      case 'smoke': {
        const sm = m.smokes.find((s) => s.id === e.id);
        if (sm) this.throwFX.smoke(sm);
        this.sfx.smokePop(this.spatial(e, 40));
        break;
      }
      case 'end': {
        const r = this.resultFor();
        this.hud.showNotice(r === 'win' ? '승리!' : r === 'lose' ? '패배' : '무승부', r === 'win' ? 'gold big' : 'red big', 4);
        this.sfx.horn(r !== 'lose');
        break;
      }
      default: break;
    }
  }

  resultFor() {
    const w = this.match.winner;
    if (w === 'draw' || w == null) return 'draw';
    return this.match.team ? (w === this.me.team ? 'win' : 'lose') : (w === this.me.id ? 'win' : 'lose');
  }

  groundMat(p) {
    for (const b of this.match.world.boxes) {
      if (Math.abs(b.max[1] - p.y) < 0.02 && p.x >= b.min[0] && p.x <= b.max[0] && p.z >= b.min[2] && p.z <= b.max[2]) return b.mat;
    }
    return 'floor';
  }

  /** 경기 결과 요약 (결과 화면용) */
  summary() {
    const m = this.match;
    const all = m.ranking();
    const mvp = m.mvp();
    const row = (p) => ({
      id: p.id, name: p.name, team: p.team, me: p === this.me, bot: p.kind === 'bot', charId: p.charId,
      k: p.stats.kills, d: p.stats.deaths, a: p.stats.assists, level: p === this.me ? null : p.level,
      xp: 40 + p.stats.kills * 12 + p.stats.assists * 5 + ((m.team ? m.winner === p.team : m.winner === p.id) ? 80 : 0),
      weapon: p.loadout[0],
    });
    return {
      mode: this.mode, mapId: this.map.id, mapName: this.map.name, team: m.team,
      winner: m.winner, scores: { ...m.scores }, result: this.resultFor(),
      players: all.map(row), mvp: mvp && row(mvp),
      me: { ...this.me.stats }, myTeam: this.me.team, duration: m.time,
      scoreLimit: this.cfg.scoreLimit,
    };
  }

  // ───────────────────────── 렌더링 ─────────────────────────
  frame(dt) {
    this.paused = !this.input.locked && !this.match.ended;
    if (!this.paused) {
      this.acc += dt;
      let n = 0;
      while (this.acc >= DT && n < 5) { this.tick(); this.acc -= DT; n++; }
      if (n === 5) this.acc = 0;
    }
    if (this.endT >= 0) {
      this.endT += dt;
      if (this.endT > 3.5 && !this.done) {
        this.done = true;
        this.app.onMatchEnd(this.summary());
        return;
      }
    }
    this.render(dt, this.paused ? 1 : this.acc / DT);
  }

  render(dt, alpha) {
    const me = this.me, a = me.arsenal, m = this.match;
    const slot = curSlot(a);
    const def = slot.def;
    const cam = this.sm.camera;
    const pv = this.prev.get(me.id);
    const tabHeld = this.input.keys.has('Tab') || this.match.ended;

    if (me.alive) {
      const x = lerp(pv.x, me.x, alpha), y = lerp(pv.y, me.y, alpha), z = lerp(pv.z, me.z, alpha);
      const camY = y + eyeOf(lerp(pv.crouch, me.crouch, alpha));
      if (this.smoothY == null || !me.mover.onGround || Math.abs(camY - this.smoothY) > 0.6) this.smoothY = camY;
      else this.smoothY += (camY - this.smoothY) * (1 - Math.exp(-dt * 20));
      const rp = lerp(pv.rp, a.recoilP, alpha), ry = lerp(pv.ry, a.recoilY, alpha);
      // 조준경 흔들림: 숨쉬듯 천천히 8자. 앉으면 절반, 움직이면 크게
      const sw = this.sway;
      const wantK = this.scoped ? 1 : 0;
      sw.k += (wantK - sw.k) * (1 - Math.exp(-dt * 6));
      sw.t += dt;
      const amp = 0.0024 * sw.k * (me.crouch > 0.5 ? 0.45 : 1) * (Math.hypot(me.mover.vx, me.mover.vz) > 0.5 ? 2.4 : 1) * (me.mover.onGround ? 1 : 3);
      sw.y = amp * (Math.sin(sw.t * 0.83) + 0.35 * Math.sin(sw.t * 2.1));
      sw.p = amp * 0.8 * (Math.sin(sw.t * 1.17 + 1) + 0.3 * Math.sin(sw.t * 2.7));
      // 폭발 흔들림
      let shx = 0, shy = 0;
      if (this.shake > 0.001) {
        const s = this.shake * this.shake;
        shx = (Math.random() - 0.5) * 0.085 * s; shy = (Math.random() - 0.5) * 0.085 * s + 0.02 * s; // 위로 튀는 느낌 조금
        this.shake *= Math.exp(-dt * 4);
      }
      cam.position.set(x, this.smoothY, z);
      cam.rotation.set(clamp(this.input.pitch + rp + sw.p + shy, -1.55, 1.55), this.input.yaw - ry + sw.y + shx, 0);
    } else if (this.deathInfo) {
      // 사망 시점: 그 자리에서 천천히 내려가며 처치한 적을 바라봄
      const d = this.deathInfo;
      const k = d.killer;
      cam.position.set(d.x, d.y + Math.max(0.5, 1.6 - (3.5 - me.respawnT) * 0.6), d.z);
      if (k) {
        const tyaw = Math.atan2(-(k.x - d.x), -(k.z - d.z));
        let dy = tyaw - d.yaw;
        while (dy > Math.PI) dy -= Math.PI * 2;
        while (dy < -Math.PI) dy += Math.PI * 2;
        d.yaw += dy * (1 - Math.exp(-dt * 4));
        d.pitch += (Math.atan2(k.y + 1.2 - cam.position.y, Math.hypot(k.x - d.x, k.z - d.z)) - d.pitch) * (1 - Math.exp(-dt * 4));
      }
      cam.rotation.set(d.pitch, d.yaw, 0.12);
    }

    const ads = me.alive && a.ads && def.kind !== 'melee';
    const scoped = ads && def.scope && this.vm.adsAmount > 0.8;
    this.scoped = scoped;
    // 조준경: 확대 배율을 조준 진행도에 따라 연속으로 올린다 (0.8 을 넘는 순간 한 번에 확 줄던 튐 제거)
    let zoom = 1;
    if (ads && def.scope) {
      const u = Math.min(1, Math.max(0, (this.vm.adsAmount - 0.55) / 0.4));
      zoom = 1.2 * Math.pow(def.adsFov / 1.2, u * u * (3 - 2 * u));
    } else if (ads) zoom = def.adsFov;
    const fovTarget = this.settings.fov / zoom;
    this.fovCur += (fovTarget - this.fovCur) * (1 - Math.exp(-dt * (def.scope ? 30 : 16)));
    if (Math.abs(cam.fov - this.fovCur) > 0.01) { cam.fov = this.fovCur; cam.updateProjectionMatrix(); }
    this.input.sensMul = ads ? this.settings.adsSens / def.adsFov : 1;
    cam.updateMatrixWorld();

    // 다른 플레이어
    for (const p of m.players) {
      if (p === me) continue;
      const v = this.views.get(p.id);
      if (!v) continue;
      const s = this.prev.get(p.id);
      this._v.set(lerp(s.x, p.x, alpha), lerp(s.y, p.y, alpha), lerp(s.z, p.z, alpha));
      if (p.kind === 'dummy') v.update(dt, this._v);
      else {
        let dyaw = p.yaw - s.yaw;
        while (dyaw > Math.PI) dyaw -= Math.PI * 2;
        while (dyaw < -Math.PI) dyaw += Math.PI * 2;
        v.update(dt, this._v, s.yaw + dyaw * alpha, lerp(s.pitch, p.pitch, alpha), lerp(s.crouch, p.crouch, alpha),
          Math.hypot(p.mover.vx, p.mover.vz), p.alive, curSlot(p.arsenal).def.id);
      }
    }

    // 뷰모델
    const look = this.input.takeLook();
    this.vm.setWeapon(def.id);
    this.vm.setVisible(me.alive && !scoped);
    this.vm.update(dt, {
      ads, speed: Math.hypot(me.mover.vx, me.mover.vz), onGround: me.mover.onGround, vy: me.mover.vy,
      lookDX: look.dx, lookDY: look.dy,
      state: a.state, timer: a.timer, drawTime: def.drawTime, reloadTime: def.reloadTime, kind: def.kind,
      recoverTime: def.recoverTime,
      // 저격총 노리쇠: 쏜 뒤 쿨다운 85%→35% 구간에서 한 번 당김
      bolt: def.kind === 'sniper' && a.cooldown > 0 ? clamp((a.cooldown / (60 / def.rpm) - 0.35) / 0.5, 0, 1) : 0,
    });
    this.hud.setScope(scoped);

    this.flash = Math.max(0, this.flash - dt);
    this.flashLight.position.copy(cam.position);
    this.flashLight.intensity = this.flash > 0 ? (this.scoped ? 1.2 : 6) : 0; // 조준경에선 주변 전체가 번쩍이지 않게
    this.effects.update(dt);
    this.throwFX.sync(m.grenades, alpha, dt);
    this.throwFX.update(dt, m.time + (this.paused ? 0 : alpha * DT), cam.position);
    tickShield(performance.now() / 1000);
    this.hud.smoke(m.smokes.length ? m.smokeAt(cam.position) : 0);

    // HUD
    const ms = moveStateOf(me.mover);
    const spread = spreadOf(a, { moveState: ms, crouch: me.crouch });
    this.hud.crosshair(def.kind === 'melee' ? 0.004 : spread, cam, ads || !me.alive, dt);
    const left = Math.max(0, m.timeLimit - m.time);
    if (m.team) this.hud.scoreTeam(m.scores.red, m.scores.blue, left, m.scoreLimit);
    else if (this.mode === 'ffa') {
      const lead = m.ranking()[0];
      this.hud.scoreFFA(me.stats.kills, lead?.stats.kills ?? 0, lead?.name ?? '-', left, m.scoreLimit);
    }
    this.updateVisibility(dt);
    if (this.mode !== 'range') this.hud.minimap(this.map, cam.position, me.alive ? this.input.yaw : cam.rotation.y, this.minimapDots());
    this.hud.nameTags(this.tagList(cam), cam);
    this.hud.crosshairTarget(this.aimAt);
    this.hud.showDeath(!me.alive && !m.ended, this.deathInfo?.killer?.name, this.deathInfo?.weapon, me.respawnT);
    this.hud.scoreboard(tabHeld && this.mode !== 'range', this.boardData());
    this.hud.update(dt, {
      hp: Math.ceil(me.hp), slot, state: a.state, timer: a.timer, camera: cam,
      stats: this.mode === 'range' ? { ...me.stats, lastTTK: this.rangeStats.lastTTK } : null,
      protect: me.alive && me.protectT > 0 && this.mode !== 'range', protectT: me.protectT,
      debugText: this.debug ? [
        `FPS ${this.app.fps.toFixed(0)}  봇 ${m.players.filter((p) => p.bot).length}`,
        `위치 ${me.x.toFixed(2)}, ${me.y.toFixed(2)}, ${me.z.toFixed(2)}`,
        `속도 ${Math.hypot(me.mover.vx, me.mover.vz).toFixed(2)} m/s  ${['정지', '걷기', '달리기', '공중'][ms]}${me.crouch > 0.5 ? ' · 앉기' : ''}`,
        `탄 퍼짐 ${(spread * 57.3).toFixed(2)}°  반동 ${(a.recoilP * 57.3).toFixed(2)}°`,
      ].join('\n') : '',
    });
    this.sm.render();
  }

  /** 시야에 보이는 적 (미니맵·이름표용) — 0.15초마다 */
  updateVisibility(dt) {
    this.visT -= dt;
    if (this.visT > 0) return;
    this.visT = 0.15;
    const me = this.me, m = this.match;
    this.visibleEnemies.clear();
    if (!me.alive) return;
    const eye = { x: me.x, y: me.y + eyeOf(me.crouch), z: me.z };
    for (const p of m.players) {
      if (!p.alive || p.kind === 'dummy' || !m.isEnemy(me, p)) continue;
      const dx = p.x - eye.x, dy = p.y + 1.2 * crouchScale(p.crouch) - eye.y, dz = p.z - eye.z;
      const d = Math.hypot(dx, dy, dz);
      if (d > 90) continue;
      if (!m.world.raycast(eye, { x: dx / d, y: dy / d, z: dz / d }, d) && !m.smokeBlocks(eye, { x: p.x, y: p.y + 1.2, z: p.z })) this.visibleEnemies.add(p.id);
    }
  }

  minimapDots() {
    const me = this.me, m = this.match, dots = [];
    for (const p of m.players) {
      if (p === me || !p.alive || p.kind === 'dummy') continue;
      if (m.team && p.team === me.team) dots.push({ x: p.x, z: p.z, color: TEAM_COLOR[p.team] });
      else if (this.visibleEnemies.has(p.id) || m.time - p.lastFireT < 1.2) dots.push({ x: p.x, z: p.z, color: '#ff3b30', r: 8 });
    }
    return dots;
  }

  tagList(cam) {
    const me = this.me, m = this.match, list = [];
    this.aimAt = null; // 조준선이 겨눈 대상: 'enemy' | 'ally' | null
    // 조준선에 걸린 적
    const dir = this._dir.set(0, 0, -1).applyQuaternion(cam.quaternion);
    const o = { x: cam.position.x, y: cam.position.y, z: cam.position.z };
    const d = { x: dir.x, y: dir.y, z: dir.z };
    const wall = m.world.raycast(o, d, 120);
    const maxT = wall ? wall.t : 120;
    for (const p of m.players) {
      if (p === me || !p.alive || p.kind === 'dummy') continue;
      const head = { x: p.x, y: p.y + 1.95 * crouchScale(p.crouch), z: p.z };
      const ally = m.team && p.team === me.team;
      const aimed = me.alive && rayEntity(o, d, p, maxT) && !m.smokeBlocks(o, head); // 연막 너머 적은 이름표 없음
      if (ally) {
        // 아군: 벽 너머에서도 머리 위 ▼ 표시 + 이름 (팀전)
        if (Math.hypot(p.x - me.x, p.z - me.z) < 120) list.push({ id: p.id, name: p.name, team: 'ally', hp: p.hp, ally: true, pos: this._tmpVec(p.id, head) });
        if (aimed) this.aimAt = 'ally';
      } else {
        if (aimed) { this.aimAt = 'enemy'; this.tagHold.set(p.id, m.time + 0.35); }
        if ((this.tagHold.get(p.id) ?? -1) > m.time) list.push({ id: p.id, name: p.name, team: 'enemy', pos: this._tmpVec(p.id, head) });
      }
    }
    return list;
  }

  _tmpVec(id, h) {
    this._tv ||= new Map();
    let v = this._tv.get(id);
    if (!v) { v = new THREE.Vector3(); this._tv.set(id, v); }
    return v.set(h.x, h.y, h.z);
  }

  boardData() {
    const m = this.match, me = this.me;
    const row = (p) => ({ name: p.name, me: p === me, bot: p.kind === 'bot', alive: p.alive, k: p.stats.kills, d: p.stats.deaths, a: p.stats.assists, ping: p === me ? 0 : 0 });
    if (m.team) {
      return {
        team: true, title: `${MODES[this.mode].name} · ${this.map.name} · 목표 ${m.scoreLimit}`,
        scores: m.scores, red: m.ranking('red').map(row), blue: m.ranking('blue').map(row),
      };
    }
    return { team: false, title: `${MODES[this.mode].name} · ${this.map.name} · 목표 ${m.scoreLimit}`, all: m.ranking().map(row) };
  }

  dispose() {
    this.throwFX.dispose();
    for (const v of this.views.values()) v.remove?.();
    this.views.clear();
    this.hud.clear();
    this.sfx.cancelReload();
    this.sm.showVM = false;
  }
}
