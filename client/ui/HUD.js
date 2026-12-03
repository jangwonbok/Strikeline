// 인게임 HUD: 점수/시간, 미니맵, 킬피드, 크로스헤어, 체력, 탄약, 점수판(Tab), 사망 화면, 피격 방향
import * as THREE from 'three';
import { ICON, weaponIcon } from './icons.js';

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmtTime = (s) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

export class HUD {
  constructor(root) {
    this.root = root;
    root.innerHTML = `
      <div id="smoke-fog"></div>
      <div id="damage-flash"></div>
      <div id="blast-flash"></div>
      <div id="scope"><div class="reticle"></div></div>
      <div id="dmg-dir"></div>
      <div id="crosshair"><i class="t"></i><i class="b"></i><i class="l"></i><i class="r"></i><i class="dot"></i><div id="hitmarker"></div></div>
      <div id="tags"></div>
      <div id="dmg-layer"></div>
      <div id="scorebar"></div>
      <div id="minimap"><canvas width="360" height="360"></canvas><span class="n">N</span></div>
      <div id="killfeed"></div>
      <div id="notice"></div>
      <div id="medal"></div>
      <div id="stats"></div>
      <div id="protect"><b>무적</b> <span>3.0</span></div>
      <div id="protect-glow"></div>
      <div id="reload-bar"><span>재장전</span><div><i></i></div></div>
      <div id="hp-box">${ICON.soldier}<div class="hp-txt"><small>HP</small><b id="hp-val">100</b></div><div class="bar"><i id="hp-bar"></i></div></div>
      <div id="ammo-box"><div id="w-slots"></div><div id="w-name"></div>
        <div class="ammo"><span id="ammo-mag"></span><span id="ammo-res"></span><span id="ammo-ticks"></span></div></div>
      <div id="death"><div class="by"></div><div class="cnt"></div></div>
      <div id="scoreboard"></div>
      <div id="debug"></div>`;
    const $ = (s) => root.querySelector(s);
    this.cross = $('#crosshair');
    this.hitmarker = $('#hitmarker');
    this.dmgFlash = $('#damage-flash');
    this.dmgDir = $('#dmg-dir');
    this.scope = $('#scope');
    this.tags = $('#tags');
    this.dmgLayer = $('#dmg-layer');
    this.scorebar = $('#scorebar');
    this.mm = $('#minimap canvas');
    this.mmCtx = this.mm.getContext('2d');
    this.minimapEl = $('#minimap');
    this.killfeed = $('#killfeed');
    this.notice = $('#notice');
    this.medal = $('#medal');
    this.stats = $('#stats');
    this.protect = $('#protect');
    this.protectTxt = $('#protect span');
    this.protectGlow = $('#protect-glow');
    this.smokeFog = $('#smoke-fog');
    this.blastFlash = $('#blast-flash');
    this.crossKick = 0;
    this.reloadBar = $('#reload-bar');
    this.reloadFill = $('#reload-bar i');
    this.hpVal = $('#hp-val');
    this.hpBar = $('#hp-bar');
    this.hpBox = $('#hp-box');
    this.wSlots = $('#w-slots');
    this.wName = $('#w-name');
    this.ammoMag = $('#ammo-mag');
    this.ammoRes = $('#ammo-res');
    this.ammoTicks = $('#ammo-ticks');
    this.death = $('#death');
    this.board = $('#scoreboard');
    this.debug = $('#debug');
    this.hitT = 0; this.noticeT = 0; this.medalT = 0;
    this.floaters = [];
    this.feed = [];
    this.last = {};
    this.tagEls = new Map();
    this._v = new THREE.Vector3();
  }

  setCrosshairColor(c) { this.cross.style.setProperty('--ch', c); }

  setMode(mode) {
    this.root.dataset.mode = mode;
    this.minimapEl.style.display = mode === 'range' ? 'none' : '';
    this.stats.style.display = mode === 'range' ? '' : 'none';
    this.scorebar.style.display = mode === 'range' ? 'none' : '';
  }

  /** 조준선: 탄 퍼짐만큼 벌어지고, 쏠 때마다 순간적으로 더 벌어졌다 모인다 (kickCross) */
  crosshair(spreadRad, camera, hidden, dt = 0.016) {
    const h = window.innerHeight;
    this.crossKick *= Math.exp(-dt * 11);
    const gap = 5 + (Math.tan(spreadRad) / Math.tan((camera.fov * Math.PI) / 360)) * (h / 2) + this.crossKick;
    const g = Math.min(gap, 140).toFixed(1);
    if (g !== this._gap) { this.cross.style.setProperty('--gap', `${g}px`); this._gap = g; }
    this.cross.classList.toggle('hidden', hidden);
  }

  /** 사격 반동: 총 종류별로 조준선이 벌어지는 양 (px) */
  kickCross(px) { this.crossKick = Math.min(26, this.crossKick + px); }

  /** 가까운 폭발 섬광 (k 0~1: 거리·바라보는 방향에 따라) */
  blast(k) {
    const el = this.blastFlash;
    el.style.transition = 'none';
    el.style.opacity = (0.85 * k).toFixed(2);
    void el.offsetWidth;
    el.style.transition = 'opacity 0.45s ease-out';
    el.style.opacity = '0';
  }

  /** 연막 속 화면 안개 (0~1) */
  smoke(k) {
    const v = k.toFixed(2);
    if (v !== this._smoke) { this.smokeFog.style.opacity = v; this._smoke = v; }
  }

  setScope(on) { this.scope.classList.toggle('on', on); }

  /** 조준선이 겨눈 대상에 따라 색: 적 빨강, 아군 초록 */
  crosshairTarget(kind) {
    if (this._aim === kind) return;
    this._aim = kind;
    this.cross.classList.toggle('enemy', kind === 'enemy');
    this.cross.classList.toggle('ally', kind === 'ally');
  }

  hit(head, kill) {
    this.hitT = 0.18;
    this.hitmarker.className = `show${head ? ' head' : ''}${kill ? ' kill' : ''}`;
  }

  showNotice(text, cls = '', t = 1.3) {
    this.notice.textContent = text;
    this.notice.className = `show ${cls}`;
    this.noticeT = t;
  }

  showMedal(text) {
    this.medal.innerHTML = `<b>${esc(text)}</b>`;
    this.medal.className = 'show';
    this.medalT = 1.6;
  }

  /** 피격: 화면 붉어짐 + 공격자 방향 표시 (angle: 화면 기준 라디안, 0 = 위) */
  hurt(angle) {
    this.dmgFlash.classList.remove('on');
    void this.dmgFlash.offsetWidth;
    this.dmgFlash.classList.add('on');
    if (angle != null) {
      const el = document.createElement('i');
      el.style.transform = `rotate(${angle}rad)`;
      this.dmgDir.appendChild(el);
      setTimeout(() => el.remove(), 900);
    }
  }

  floatDamage(pos, dmg, head) {
    const el = document.createElement('div');
    el.className = `dmg${head ? ' head' : ''}`;
    el.textContent = dmg;
    this.dmgLayer.appendChild(el);
    this.floaters.push({ el, pos: pos.clone(), t: 0, dx: (Math.random() - 0.5) * 30 });
  }

  /** 킬피드: killer/victim = { name, team, me } */
  addKill(killer, victim, weapon, head, backstab) {
    const el = document.createElement('div');
    el.className = `kf${killer?.me || victim.me ? ' me' : ''}`;
    const nm = (p) => `<span class="t-${p.team || 'none'}${p.me ? ' self' : ''}">${esc(p.name)}</span>`;
    el.innerHTML = `${killer ? nm(killer) : ''}${weaponIcon(weapon)}${head ? `<span class="hs">${ICON.headshot}</span>` : ''}${backstab ? '<span class="bs">뒤</span>' : ''}${nm(victim)}`;
    this.killfeed.prepend(el);
    this.feed.push({ el, t: 6 });
    while (this.killfeed.children.length > 6) this.killfeed.lastChild.remove();
  }

  setWeapon(arsenal) {
    const html = arsenal.slots.map((s, i) => {
      const nade = s.def.kind === 'throw';
      const cls = `slot${i === arsenal.cur ? ' on' : ''}${nade ? ` nade ${s.def.type}` : ''}${nade && s.ammo <= 0 ? ' empty' : ''}`;
      return `<div class="${cls}"><b>${i + 1}</b>${nade ? weaponIcon(s.def.id) : ''}${s.def.short}${nade ? `<small>×${s.ammo}</small>` : ''}</div>`;
    }).join('');
    if (html !== this.last.slots) { this.wSlots.innerHTML = html; this.last.slots = html; }
  }

  scoreTeam(red, blue, time, limit) {
    const html = `<div class="sb red"><span>RED</span><b>${red}</b></div><div class="sb time"><b>${fmtTime(time)}</b><small>목표 ${limit}</small></div><div class="sb blue"><b>${blue}</b><span>BLUE</span></div>`;
    if (html !== this.last.score) { this.scorebar.innerHTML = html; this.last.score = html; }
  }

  scoreFFA(mine, leader, leaderName, time, limit) {
    const html = `<div class="sb mine"><span>나</span><b>${mine}</b></div><div class="sb time"><b>${fmtTime(time)}</b><small>목표 ${limit}</small></div><div class="sb lead"><b>${leader}</b><span>${esc(leaderName)}</span></div>`;
    if (html !== this.last.score) { this.scorebar.innerHTML = html; this.last.score = html; }
  }

  /** 미니맵: 자신 중심 회전형 */
  minimap(map, me, yaw, dots) {
    const ctx = this.mmCtx;
    const S = this.mm.width;
    const scale = 3.6; // px per m
    ctx.clearRect(0, 0, S, S);
    ctx.save();
    ctx.beginPath();
    ctx.arc(S / 2, S / 2, S / 2 - 2, 0, Math.PI * 2);
    ctx.clip();
    ctx.fillStyle = 'rgba(14,20,28,0.78)';
    ctx.fillRect(0, 0, S, S);
    ctx.translate(S / 2, S / 2);
    ctx.rotate(yaw);
    ctx.translate(-me.x * scale, -me.z * scale);
    for (const b of map.boxes) {
      const h = b.max[1];
      if (h < 0.3) continue;
      ctx.fillStyle = h > 2.2 ? 'rgba(150,170,190,0.75)' : 'rgba(110,125,140,0.55)';
      ctx.fillRect(b.min[0] * scale, b.min[2] * scale, (b.max[0] - b.min[0]) * scale, (b.max[2] - b.min[2]) * scale);
    }
    for (const d of dots) {
      ctx.fillStyle = d.color;
      ctx.beginPath();
      ctx.arc(d.x * scale, d.z * scale, d.r || 7, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    // 자신 (항상 위를 봄)
    ctx.fillStyle = '#ffd24a';
    ctx.beginPath();
    ctx.moveTo(S / 2, S / 2 - 14);
    ctx.lineTo(S / 2 + 10, S / 2 + 10);
    ctx.lineTo(S / 2, S / 2 + 4);
    ctx.lineTo(S / 2 - 10, S / 2 + 10);
    ctx.closePath();
    ctx.fill();
    // 시야 부채꼴
    const g = ctx.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
    g.addColorStop(0, 'rgba(255,210,74,0.18)');
    g.addColorStop(1, 'rgba(255,210,74,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(S / 2, S / 2);
    ctx.arc(S / 2, S / 2, S / 2, -Math.PI / 2 - 0.6, -Math.PI / 2 + 0.6);
    ctx.fill();
  }

  /** 머리 위 이름표 (아군 항상, 적은 조준했을 때) */
  nameTags(list, camera) {
    const w = window.innerWidth, h = window.innerHeight;
    const seen = new Set();
    for (const t of list) {
      seen.add(t.id);
      let el = this.tagEls.get(t.id);
      if (!el) {
        el = document.createElement('div');
        el.className = 'tag';
        this.tags.appendChild(el);
        this.tagEls.set(t.id, el);
      }
      const v = this._v.copy(t.pos).project(camera);
      if (v.z > 1 || Math.abs(v.x) > 1.1 || Math.abs(v.y) > 1.1) { el.style.display = 'none'; continue; }
      el.style.display = '';
      const html = t.ally
        ? `<em class="iff">▼</em><span class="t-ally">${esc(t.name)}</span>${t.hp != null ? `<i style="width:${t.hp}%"></i>` : ''}`
        : `<span class="t-${t.team}">${esc(t.name)}</span>`;
      if (el._html !== html) { el.innerHTML = html; el._html = html; }
      el.style.transform = `translate(${(v.x * 0.5 + 0.5) * w}px, ${(-v.y * 0.5 + 0.5) * h}px)`;
    }
    for (const [id, el] of this.tagEls) if (!seen.has(id)) { el.remove(); this.tagEls.delete(id); }
  }

  showDeath(on, killerName, weapon, left) {
    this.death.classList.toggle('show', on);
    if (!on) return;
    const by = killerName ? `<small>처치됨</small><b>${esc(killerName)}</b>${weaponIcon(weapon)}` : '<b>사망</b>';
    if (this.death._by !== by) { this.death.querySelector('.by').innerHTML = by; this.death._by = by; }
    this.death.querySelector('.cnt').textContent = `${Math.max(0, left).toFixed(1)}초 후 다시 출격`;
  }

  /** Tab 점수판 */
  scoreboard(on, data) {
    this.board.classList.toggle('show', on);
    if (!on) return;
    const row = (p, i) => `<tr class="${p.me ? 'me' : ''}${p.alive ? '' : ' dead'}"><td>${i + 1}</td><td class="nm">${p.bot ? ICON.bot : ''}${esc(p.name)}</td><td>${p.k}</td><td>${p.d}</td><td>${p.a}</td><td>${p.ping}</td></tr>`;
    const table = (title, cls, list, score) => `<div class="bt ${cls}"><div class="bh"><span>${title}</span><b>${score ?? ''}</b></div>
      <table><thead><tr><th>#</th><th>닉네임</th><th>킬</th><th>데스</th><th>도움</th><th>핑</th></tr></thead><tbody>${list.map(row).join('')}</tbody></table></div>`;
    const html = data.team
      ? `<div class="cols2">${table('RED TEAM', 'red', data.red, data.scores.red)}${table('BLUE TEAM', 'blue', data.blue, data.scores.blue)}</div>`
      : `<div class="cols1">${table('개인전 순위', 'ffa', data.all)}</div>`;
    const full = `<div class="title">${esc(data.title)}</div>${html}`;
    if (this.board._html !== full) { this.board.innerHTML = full; this.board._html = full; }
  }

  update(dt, { hp, slot, state, timer, camera, stats, debugText, protect, protectT = 0 }) {
    if (this.last.hp !== hp) {
      this.hpVal.textContent = hp;
      this.hpBar.style.width = `${hp}%`;
      this.hpBox.classList.toggle('low', hp <= 30);
      this.last.hp = hp;
    }
    const d = slot.def;
    if (this.last.wname !== d.name) { this.wName.textContent = d.name; this.last.wname = d.name; }
    const mag = d.kind === 'throw' ? String(slot.ammo) : d.mag ? String(slot.ammo) : '∞';
    const res = d.mag ? `/ ${slot.reserve}` : '';
    if (this.last.mag !== mag) {
      this.ammoMag.textContent = mag;
      this.last.mag = mag;
      const n = d.mag ? Math.min(d.mag, 30) : 0;
      const filled = d.mag ? Math.ceil((slot.ammo / d.mag) * n) : 0;
      this.ammoTicks.innerHTML = Array.from({ length: n }, (_, i) => `<i class="${i < filled ? 'on' : ''}"></i>`).join('');
    }
    if (this.last.res !== res) { this.ammoRes.textContent = res; this.last.res = res; }
    this.ammoMag.classList.toggle('low', !!d.mag && slot.ammo <= Math.ceil(d.mag * 0.2));

    const reloading = state === 'reload';
    this.reloadBar.classList.toggle('show', reloading);
    if (reloading) this.reloadFill.style.width = `${(1 - timer / d.reloadTime) * 100}%`;
    this.protect.classList.toggle('show', !!protect);
    this.protectGlow.classList.toggle('show', !!protect);
    if (protect) { const t = Math.max(0, protectT).toFixed(1); if (this._pt !== t) { this.protectTxt.textContent = t; this._pt = t; } }

    if (this.hitT > 0 && (this.hitT -= dt) <= 0) this.hitmarker.className = '';
    if (this.noticeT > 0 && (this.noticeT -= dt) <= 0) this.notice.className = '';
    if (this.medalT > 0 && (this.medalT -= dt) <= 0) this.medal.className = '';
    for (let i = this.feed.length - 1; i >= 0; i--) {
      const f = this.feed[i];
      if ((f.t -= dt) <= 0) { f.el.classList.add('out'); setTimeout(() => f.el.remove(), 400); this.feed.splice(i, 1); }
    }

    const w = window.innerWidth, h = window.innerHeight;
    for (let i = this.floaters.length - 1; i >= 0; i--) {
      const f = this.floaters[i];
      f.t += dt;
      if (f.t > 0.9) { f.el.remove(); this.floaters.splice(i, 1); continue; }
      const v = this._v.copy(f.pos).project(camera);
      if (v.z > 1) { f.el.style.opacity = 0; continue; }
      f.el.style.transform = `translate(${(v.x * 0.5 + 0.5) * w + f.dx * f.t}px, ${(-v.y * 0.5 + 0.5) * h - f.t * 60}px)`;
      f.el.style.opacity = String(1 - Math.max(0, f.t - 0.5) / 0.4);
    }

    if (stats) {
      const st = `발사 <b>${stats.shots}</b> · 명중 <b>${stats.hits}</b> · 정확도 <b>${stats.shots ? Math.round((stats.hits / stats.shots) * 100) : 0}%</b><br>`
        + `헤드샷 <b>${stats.hits ? Math.round((stats.heads / stats.hits) * 100) : 0}%</b> · 처치 <b>${stats.kills}</b>`
        + ` · 마지막 처치 시간 <b>${stats.lastTTK != null ? `${Math.round(stats.lastTTK * 1000)}ms` : '-'}</b>`;
      if (this.last.stats !== st) { this.stats.innerHTML = st; this.last.stats = st; }
    }
    this.debug.style.display = debugText ? 'block' : 'none';
    if (debugText) this.debug.textContent = debugText;
  }

  clear() {
    this.killfeed.innerHTML = '';
    this.feed = [];
    this.dmgLayer.innerHTML = '';
    this.floaters = [];
    for (const el of this.tagEls.values()) el.remove();
    this.tagEls.clear();
    this.death.classList.remove('show');
    this.board.classList.remove('show');
    this.dmgFlash.classList.remove('on');
    this.dmgDir.innerHTML = '';
    this.notice.className = '';
    this.medal.className = '';
    this.hitmarker.className = '';
    this.scope.classList.remove('on');
    this.smoke(0);
    this.crossKick = 0;
    this.hitT = this.noticeT = this.medalT = 0;
    this.last = {};
  }
}
