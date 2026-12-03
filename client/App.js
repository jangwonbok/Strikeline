// 앱 전체 흐름: 로비 ↔ 방 대기실 ↔ 경기 ↔ 결과, 보관함·전적·설정. 렌더 루프 하나로 메뉴 배경(3D)과 경기를 그린다.
import * as THREE from 'three';
import { SceneManager } from './render/SceneManager.js';
import { buildMapView } from './render/MapView.js';
import { buildSoldier, buildGun } from './render/models.js';
import { buildHelicopter } from './render/Environment.js';
import { loadAssets } from './render/assets.js';
import { Viewmodel } from './render/Viewmodel.js';
import { Input } from './input/Input.js';
import { Sfx } from './audio/Sfx.js';
import { HUD } from './ui/HUD.js';
import * as S from './ui/screens.js';
import { MatchClient } from './match/MatchClient.js';
import { loadSettings, saveSettings } from './settings.js';
import { loadProfile, saveProfile, recordMatch, buy } from './profile.js';
import { MAPS, BATTLE_MAPS } from '../shared/maps/index.js';
import { WEAPONS, DEFAULT_LOADOUT } from '../shared/weapons.js';
import { DIFFICULTY, DIFF_ORDER } from '../shared/bots/Bot.js';

const $ = (s) => document.querySelector(s);
const BOT_NAMES = ['블랙독', 'Kestrel', '스톰', 'Rook', '팔콘', 'Echo_21', 'Sable', '서리', 'Flint', 'Orbit', '번개', 'Mako', 'Wraith', 'Cobalt_9', 'Atlas', 'Hex', '타이거', 'Jinx', 'Bishop', '레드펄스'];
const BOT_LINES = ['안녕하세요!', '준비됐습니다!', '잘 부탁드려요~', '오늘 컨디션 좋네요', '가운데로 갑니다', '북쪽 창고 맡을게요', '뒤 조심하세요', 'ㅎㅇㅎㅇ', '한 판 해요!', '봇이지만 열심히 할게요'];
const pick = (arr) => arr[(Math.random() * arr.length) | 0];

export class App {
  constructor() {
    this.settings = loadSettings();
    this.profile = loadProfile();
    this.canvas = $('#game');
    this.sm = new SceneManager(this.canvas);
    this.sm.setHQ(this.settings.hq);
    this.input = new Input(this.canvas, this.settings);
    this.sfx = new Sfx();
    this.sfx.setVolume(this.settings.volume);
    this.hud = new HUD($('#hud'));
    this.vm = new Viewmodel(this.sm);
    this.ui = $('#ui');
    this.overlay = $('#overlay');
    this.room = null;
    this.armory = { tab: 'weapon', cat: 'all', sel: this.profile.loadout[0], char: null };
    this.match = null;
    this.lastCfg = null;
    this.lastResult = null;
    this.fps = 60;

    this.input.onKey = (code) => this.match?.onKey(code);
    this.input.onLockChange = (locked) => this.onLock(locked);
    document.addEventListener('click', (e) => this.onClick(e));
    document.addEventListener('input', (e) => this.onInput(e));
    document.addEventListener('submit', (e) => this.onSubmit(e));
    window.addEventListener('keydown', (e) => this.onKeyDown(e));
    window.addEventListener('beforeunload', (e) => { if (this.match && this.match.mode !== 'range') { e.preventDefault(); e.returnValue = ''; } });

    this.last = performance.now();
    this.boot();

    this.loop = this.loop.bind(this);
    requestAnimationFrame(this.loop);
  }

  /** 에셋(실사 텍스처·하늘·병사·총 모델)을 불러온 뒤 로비를 연다 */
  async boot() {
    this.ui.className = 'screen-loading';
    this.ui.innerHTML = S.loadingScreen(0);
    const bar = () => this.ui.querySelector('.load-bar i');
    const pct = () => this.ui.querySelector('.load-pct');
    await loadAssets(this.sm.renderer, (p) => {
      if (bar()) bar().style.width = `${Math.round(p * 100)}%`;
      if (pct()) pct().textContent = `${Math.round(p * 100)}%`;
    });
    this.buildLobbyScene();
    this.show('lobby');
    if (!this.profile.name) this.showNick(true);
    this.booted = true;
  }

  // ───────────────────────── 렌더 루프 ─────────────────────────
  loop(now) {
    requestAnimationFrame(this.loop);
    if (!this.booted) { this.last = now; return; }
    const dt = Math.min(0.1, (now - this.last) / 1000);
    this.last = now;
    this.fps += (1 / Math.max(dt, 1e-4) - this.fps) * 0.05;
    if (this.match) { this.match.frame(dt); return; }
    this.animateLobby(dt, now / 1000);
    this.sm.render();
  }

  // ───────────────────────── 메뉴 배경 (3D) ─────────────────────────
  buildLobbyScene() {
    const map = MAPS.warehouse;
    const w = this.sm.makeWorld(map);
    this.lobbyScene = w.scene;
    this.sm.setScene(w.scene);
    this.sm.showVM = false;
    buildMapView(map, w.scene);
    // 레드 스폰 쪽에서 크레인 광장(동쪽)을 등지고 선 캐릭터를 서쪽에서 바라본다
    this.heroPos = new THREE.Vector3(-24, 0, 4.2);
    // 로비 전용 조명: 캐릭터 정면 키 라이트 + 뒤쪽 테두리 라이트 (배경 태양은 역광)
    const key = new THREE.DirectionalLight(0xffe2c0, 2.6);
    key.position.set(this.heroPos.x - 6, 4, this.heroPos.z + 4);
    key.target.position.copy(this.heroPos);
    const rim = new THREE.DirectionalLight(0x9fc8ff, 2.2);
    rim.position.set(this.heroPos.x + 5, 3, this.heroPos.z - 3);
    rim.target.position.copy(this.heroPos);
    w.scene.add(key, key.target, rim, rim.target);
    this.heli = buildHelicopter();
    this.heli.scale.setScalar(1.1);
    w.scene.add(this.heli);
    this.rebuildHero();
  }

  rebuildHero() {
    if (this.hero) this.hero.root.removeFromParent();
    const h = buildSoldier('red', this.profile.charId);
    const gun = buildGun(this.profile.loadout[0]);
    h.gunMount.add(gun.root);
    h.setForeZ?.(gun.foreZ);
    h.root.position.copy(this.heroPos);
    this.lobbyScene.add(h.root);
    this.hero = h;
  }

  animateLobby(dt, t) {
    const cam = this.sm.camera;
    const H = this.heroPos;
    const aspect = window.innerWidth / window.innerHeight;
    cam.fov = aspect > 1.2 ? 34 : 46;
    cam.updateProjectionMatrix();
    // 카메라: 캐릭터 정면에서 살짝 비스듬히, 허리 높이에서 올려다봄
    const ang = -Math.PI / 2 + 0.38 + Math.sin(t * 0.12) * 0.03; // 서쪽(-X)에서
    const dist = aspect > 1.2 ? 3.5 : 4.6;
    cam.position.set(H.x + Math.sin(ang) * dist, 1.05 + Math.sin(t * 0.21) * 0.03, H.z + Math.cos(ang) * dist);
    // 화면에서 캐릭터가 메뉴(왼쪽)를 피해 가운데보다 조금 오른쪽에 오도록 시선을 왼쪽으로 민다
    const shift = aspect > 1.2 ? 0.22 : 0;
    const right = new THREE.Vector3(Math.cos(ang), 0, -Math.sin(ang));
    cam.lookAt(H.x - right.x * shift, 1.12, H.z - right.z * shift);
    if (this.hero) {
      const toCam = Math.atan2(cam.position.x - H.x, cam.position.z - H.z);
      this.hero.root.rotation.y = toCam + Math.PI - 0.55; // 앞(-Z)이 카메라 쪽, 3/4 각도
      this.hero.upper.rotation.x = Math.sin(t * 1.6) * 0.012 + 0.32;  // 총구를 낮춘 경계 자세
      this.hero.arms.rotation.x = -0.25;
      this.hero.upper.rotation.y = Math.sin(t * 0.5) * 0.04 - 0.1;
      this.hero.head.rotation.x = -0.3;
      this.hero.head.rotation.y = 0.35 + Math.sin(t * 0.35) * 0.08;
      this.hero.animate?.(dt, { speed: 0, pitch: -0.45 + Math.sin(t * 1.6) * 0.01 });
    }
    if (this.heli) {
      const k = (t * 0.035) % 1;
      this.heli.position.set(6 + k * 70, 10.5 + Math.sin(t * 0.4) * 0.5, -12 + k * 30);
      this.heli.rotation.set(0.12, -Math.atan2(30, 70) + Math.PI * 0, -0.05);
      this.heli.userData.tick(dt);
    }
  }

  // ───────────────────────── 화면 전환 ─────────────────────────
  show(name) {
    this.screen = name;
    this.closeOverlay();
    const render = {
      lobby: S.lobbyScreen, room: S.roomScreen, armory: S.armoryScreen, records: S.recordsScreen, settings: S.settingsScreen, shop: S.shopScreen,
      result: (app) => S.resultScreen(app, app.lastResult.summary, app.lastResult.xp),
    }[name];
    this.ui.className = `screen-${name}`;
    this.ui.innerHTML = render(this);
    if (name === 'room') this.scrollChat();
  }

  showNick(first = false) {
    this.overlay.innerHTML = S.nickOverlay(this, first);
    this.overlay.querySelector('input').focus();
  }

  /** 봇 난이도 (로비·방 공용, 마지막 선택 기억) */
  get botDiff() { const v = localStorage.getItem('strikeline.botDiff'); return DIFFICULTY[v] ? v : 'normal'; }
  setBotDiff(v) { if (DIFFICULTY[v]) localStorage.setItem('strikeline.botDiff', v); }

  closeOverlay() { this.overlay.innerHTML = ''; }

  // ───────────────────────── 방 ─────────────────────────
  createRoom() {
    this.room = {
      id: 1000 + ((Math.random() * 9000) | 0),
      mode: 'tdm', mapId: 'warehouse', size: 4, scoreLimit: 40, timeLimit: 600,
      difficulty: this.botDiff, myTeam: 'red', bots: [], chat: [], nextBot: 1,
    };
    this.fillBots();
    this.chat({ sys: true, text: `${this.profile.name} 님이 방을 만들었습니다.` });
    this.room.bots.slice(0, 3).forEach((b, i) => setTimeout(() => this.botSay(b), 500 + i * 700));
  }

  newBot(team) {
    const r = this.room;
    const used = new Set(r.bots.map((b) => b.name));
    const name = BOT_NAMES.find((n) => !used.has(n)) || `BOT_${r.nextBot}`;
    return { id: r.nextBot++, name, team, difficulty: r.difficulty, charId: (Math.random() * 5) | 0, level: 1 + ((Math.random() * 30) | 0) };
  }

  fillBots() {
    const r = this.room;
    if (r.mode === 'tdm') {
      for (const t of ['red', 'blue']) {
        const want = r.size - (r.myTeam === t ? 1 : 0);
        let list = r.bots.filter((b) => b.team === t);
        while (list.length > want) { r.bots.splice(r.bots.indexOf(list.pop()), 1); }
        while (list.length < want) { const b = this.newBot(t); r.bots.push(b); list.push(b); }
      }
    } else {
      while (r.bots.length > r.size - 1) r.bots.pop();
      while (r.bots.length < r.size - 1) r.bots.push(this.newBot(null));
    }
  }

  chat(msg) {
    this.room.chat.push(msg);
    if (this.room.chat.length > 40) this.room.chat.shift();
    if (this.screen === 'room') {
      const log = this.ui.querySelector('.chat-log');
      if (log) {
        const p = document.createElement('p');
        if (msg.sys) { p.className = 'sys'; p.textContent = msg.text; }
        else p.innerHTML = `<b class="t-${msg.team || 'none'}">${S.esc(msg.name)}</b> : ${S.esc(msg.text)}`;
        log.appendChild(p);
        this.scrollChat();
      }
    }
  }

  botSay(b) {
    if (!this.room || !this.room.bots.includes(b)) return;
    this.chat({ name: b.name, team: b.team, text: pick(BOT_LINES) });
  }

  scrollChat() {
    const log = this.ui.querySelector('.chat-log');
    if (log) log.scrollTop = log.scrollHeight;
  }

  roomOption(key, dir) {
    const r = this.room;
    const O = S.ROOM_OPTIONS;
    const cycle = (arr, v) => arr[(arr.indexOf(v) + dir + arr.length) % arr.length];
    if (key === 'map') r.mapId = cycle(BATTLE_MAPS, r.mapId);
    if (key === 'mode') {
      r.mode = r.mode === 'tdm' ? 'ffa' : 'tdm';
      if (r.mode === 'ffa') { r.size = 6; r.scoreLimit = 20; r.bots.forEach((b) => { b.team = null; }); }
      else { r.size = 4; r.scoreLimit = 40; r.bots.forEach((b, i) => { b.team = i % 2 ? 'red' : 'blue'; }); }
    }
    if (key === 'size') r.size = cycle(r.mode === 'tdm' ? O.tdmSize : O.ffaSize, r.size);
    if (key === 'score') r.scoreLimit = cycle(r.mode === 'tdm' ? O.tdmScore : O.ffaScore, r.scoreLimit);
    if (key === 'time') r.timeLimit = cycle(O.time, r.timeLimit);
    if (key === 'diff') { r.difficulty = cycle(O.diff, r.difficulty); r.bots.forEach((b) => { b.difficulty = r.difficulty; }); this.setBotDiff(r.difficulty); }
    this.fillBots();
    this.show('room');
  }

  matchConfig() {
    const r = this.room;
    return {
      mode: r.mode, mapId: r.mapId, timeLimit: r.timeLimit, scoreLimit: r.scoreLimit,
      human: { name: this.profile.name, team: r.mode === 'tdm' ? r.myTeam : null, loadout: [...this.profile.loadout], charId: this.profile.charId },
      bots: r.bots.map((b) => ({ name: b.name, team: r.mode === 'tdm' ? b.team : null, difficulty: b.difficulty, charId: b.charId, level: b.level })),
    };
  }

  // ───────────────────────── 경기 ─────────────────────────
  startMatch(cfg) {
    this.sfx.unlock();
    this.closeOverlay();
    this.lastCfg = cfg;
    this.ui.innerHTML = '';
    this.ui.className = 'screen-match';
    $('#hud').classList.add('on');
    this.match = new MatchClient(this, cfg);
    this.lockPointer();
  }

  async lockPointer() {
    if (this.settings.fullscreen && !document.fullscreenElement) {
      try {
        await document.documentElement.requestFullscreen({ navigationUI: 'hide' });
        await navigator.keyboard?.lock?.();
      } catch { /* 창 모드로 진행 */ }
    }
    await this.input.lock();
    if (!this.input.locked && this.match) setTimeout(() => {
      if (this.match && !this.input.locked) this.showPause('마우스 잠금이 거부되었습니다. 잠시 후 "계속하기" 를 눌러 주세요.');
    }, 400);
  }

  onLock(locked) {
    document.body.classList.toggle('playing', locked);
    if (!this.match) return;
    if (locked) this.closeOverlay();
    else if (!this.match.match.ended) this.showPause();
  }

  showPause(msg = '') {
    this.overlay.innerHTML = S.pauseOverlay(this);
    const m = this.overlay.querySelector('[data-lockmsg]');
    if (m) m.textContent = msg;
  }

  quitMatch() {
    if (!this.match) return;
    const range = this.match.mode === 'range';
    this.match.dispose();
    this.match = null;
    $('#hud').classList.remove('on');
    if (document.pointerLockElement) document.exitPointerLock();
    this.buildLobbyScene();
    this.show(range || !this.room ? 'lobby' : 'room');
  }

  onMatchEnd(summary) {
    let xp = 0;
    if (summary.mode !== 'range') {
      const scoreText = summary.team ? `${summary.scores.red} : ${summary.scores.blue}` : `${summary.players.findIndex((p) => p.me) + 1}위`;
      xp = recordMatch(this.profile, { result: summary.result, stats: summary.me, mode: summary.mode, map: summary.mapId, scoreText });
    }
    this.match.dispose();
    this.match = null;
    $('#hud').classList.remove('on');
    if (document.pointerLockElement) document.exitPointerLock();
    this.buildLobbyScene();
    this.lastResult = { summary, xp };
    this.show('result');
  }

  // ───────────────────────── 이벤트 ─────────────────────────
  onClick(e) {
    this.sfx.unlock();
    const t = e.target.closest('[data-nav],[data-act],[data-opt],[data-add],[data-kick],[data-diff],[data-bdiff],[data-tab],[data-cat],[data-sel],[data-char],[data-buy],[data-shop]');
    if (!t || t.disabled) return;
    const d = t.dataset;
    if (!this.match) this.sfx.click();

    if (d.nav) {
      if (d.nav === 'nick') return this.showNick(false);
      if (d.nav === 'room' && !this.room) this.createRoom();
      if (d.nav === 'lobby' && this.screen === 'room') this.room = null; // 방 나가기 (닫기 버튼)
      if (d.nav === 'lobby' && t.closest('nav')) { /* 탭: 방은 유지 */ }
      return this.show(d.nav);
    }
    if (d.opt) return this.roomOption(d.opt, Number(d.dir));
    if (d.add) {
      if (this.room.mode === 'tdm') this.room.bots.push(this.newBot(d.add));
      else this.room.bots.push(this.newBot(null));
      return this.show('room');
    }
    if (d.kick) {
      const r = this.room;
      const i = r.bots.findIndex((b) => b.id === Number(d.kick));
      if (i >= 0) this.chat({ sys: true, text: `${r.bots[i].name} 님이 방에서 나갔습니다.` }), r.bots.splice(i, 1);
      return this.show('room');
    }
    if (d.bdiff) { this.setBotDiff(d.bdiff); return this.show(this.screen); }
    if (d.diff) {
      const b = this.room.bots.find((x) => x.id === Number(d.diff));
      if (b) b.difficulty = DIFF_ORDER[(DIFF_ORDER.indexOf(b.difficulty) + 1) % DIFF_ORDER.length];
      return this.show('room');
    }
    if (d.tab) { this.armory.tab = d.tab; this.armory.char = null; return this.show('armory'); }
    if (d.cat) { this.armory.cat = d.cat; return this.show('armory'); }
    if (d.sel) { this.armory.sel = d.sel; return this.show('armory'); }
    if (d.char) { this.armory.char = Number(d.char); return this.show('armory'); }
    if (d.shop) { this.shopTab = d.shop; return this.show('shop'); }
    if (d.buy) {
      const [kind, raw] = d.buy.split(':');
      const id = kind === 'char' ? Number(raw) : raw;
      if (buy(this.profile, kind, id)) {
        this.sfx.horn?.();
        this.toast(`${kind === 'char' ? S.CHAR_NAME(id) : WEAPONS[id].name} 구매 완료!`);
      } else this.toast('코인이 부족합니다.');
      return this.show(this.screen);
    }

    switch (d.act) {
      case 'quick':
        this.createRoom();
        return this.startMatch(this.matchConfig());
      case 'create':
        this.createRoom();
        return this.show('room');
      case 'rooms':
        return this.toast('방 목록은 온라인 서버가 열리는 3단계에서 사용할 수 있습니다.');
      case 'range':
        return this.startMatch({ mode: 'range', mapId: 'range', human: { name: this.profile.name, team: null, loadout: [...this.profile.loadout], charId: this.profile.charId }, bots: [] });
      case 'character':
        this.armory.tab = 'character';
        return this.show('armory');
      case 'start':
        return this.startMatch(this.matchConfig());
      case 'switch': {
        const r = this.room;
        r.myTeam = r.myTeam === 'red' ? 'blue' : 'red';
        this.fillBots();
        this.chat({ sys: true, text: `${this.profile.name} 님이 ${r.myTeam === 'red' ? 'RED' : 'BLUE'} 팀으로 이동했습니다.` });
        return this.show('room');
      }
      case 'shuffle': {
        const r = this.room;
        if (r.mode !== 'tdm') return;
        const all = [...r.bots].sort(() => Math.random() - 0.5);
        r.myTeam = Math.random() < 0.5 ? 'red' : 'blue';
        let red = r.myTeam === 'red' ? 1 : 0;
        for (const b of all) { b.team = red < r.size ? 'red' : 'blue'; if (b.team === 'red') red++; }
        this.fillBots();
        this.chat({ sys: true, text: '팀을 섞었습니다.' });
        return this.show('room');
      }
      case 'equip': return this.equip();
      case 'preview': {
        // 무기 미리보기: 고른 무기를 들고 훈련장에 들어간다 (장착은 바뀌지 않음)
        const w = WEAPONS[this.armory.sel];
        const loadout = [...this.profile.loadout];
        if (w && w.kind !== 'melee') loadout[w.slot] = w.id;
        this.room = null;
        return this.startMatch({ mode: 'range', mapId: 'range', human: { name: this.profile.name, team: null, loadout, charId: this.profile.charId }, bots: [] });
      }
      case 'reset-loadout':
        this.profile.loadout = [...DEFAULT_LOADOUT];
        saveProfile(this.profile);
        this.rebuildHero();
        return this.show('armory');
      case 'pick-done':
        // 선택 완료: 고른 캐릭터를 장착하고 로비로
        if (this.profile.owned.chars.includes(this.armory.char ?? this.profile.charId)) {
          this.profile.charId = this.armory.char ?? this.profile.charId;
          saveProfile(this.profile);
          this.rebuildHero();
        }
        return this.show('lobby');
      case 'pick-char':
        this.profile.charId = this.armory.char ?? this.profile.charId;
        saveProfile(this.profile);
        this.rebuildHero();
        return this.show('armory');
      case 'again':
        if (this.lastCfg) return this.startMatch(this.lastCfg);
        return;
      case 'leave-result':
        return this.show(this.room ? 'room' : 'lobby');
      case 'resume':
        return this.lockPointer();
      case 'quit':
        return this.quitMatch();
      case 'nick-cancel':
        return this.closeOverlay();
      case 'reset-profile':
        if (window.confirm('경험치와 전적을 모두 지울까요? 되돌릴 수 없습니다.')) {
          const name = this.profile.name;
          localStorage.removeItem('strikeline.profile.v1');
          this.profile = loadProfile();
          this.profile.name = name;
          saveProfile(this.profile);
          this.show('settings');
        }
        return;
      default: break;
    }
  }

  equip() {
    const w = WEAPONS[this.armory.sel];
    if (!w || w.kind === 'melee' || !this.profile.owned.weapons.includes(w.id)) return;
    this.profile.loadout[w.slot] = w.id;
    saveProfile(this.profile);
    this.rebuildHero();
    this.toast(`${w.name} 장착 완료`);
    this.show('armory');
  }

  onInput(e) {
    const k = e.target.dataset?.s;
    if (!k) return;
    const el = e.target;
    const s = this.settings;
    s[k] = el.type === 'checkbox' ? el.checked : el.type === 'color' ? el.value : Number(el.value);
    saveSettings(s);
    if (k === 'volume') this.sfx.setVolume(s.volume);
    if (k === 'crosshair') this.hud.setCrosshairColor(s.crosshair);
    if (k === 'hq') this.sm.setHQ(s.hq);
    const fmt = { sens: (v) => v.toFixed(2), adsSens: (v) => `×${v.toFixed(2)}`, fov: (v) => `${v}°`, volume: (v) => `${Math.round(v * 100)}%` }[k];
    const out = el.closest('label')?.querySelector(`[data-o="${k}"]`);
    if (out && fmt) out.textContent = fmt(s[k]);
  }

  onSubmit(e) {
    const f = e.target;
    if (f.matches('[data-nickform]')) {
      e.preventDefault();
      const v = f.nick.value.trim().replace(/\s+/g, ' ');
      if (v.length < 2) { f.querySelector('[data-err]').textContent = '2자 이상 입력해 주세요.'; return; }
      this.profile.name = v;
      saveProfile(this.profile);
      this.closeOverlay();
      if (this.screen !== 'result') this.show(this.screen);
    }
    if (f.matches('[data-chat]')) {
      e.preventDefault();
      const inp = f.querySelector('input');
      const text = inp.value.trim();
      if (!text) return;
      inp.value = '';
      this.chat({ name: this.profile.name, team: this.room.mode === 'tdm' ? this.room.myTeam : null, text });
      if (Math.random() < 0.6 && this.room.bots.length) setTimeout(() => this.botSay(pick(this.room.bots)), 700 + Math.random() * 900);
    }
  }

  onKeyDown(e) {
    if (this.input.locked) return;
    const typing = e.target.matches?.('input, textarea');
    if (e.code === 'F5') {
      e.preventDefault(); // 새로고침 대신 게임 시작
      if (this.match) return;
      if (this.screen === 'room' && !this.overlay.innerHTML) this.startMatch(this.matchConfig());
      else if (this.screen === 'result' && this.lastCfg) this.startMatch(this.lastCfg);
      return;
    }
    if (typing) return;
    if (e.code === 'Escape' && this.screen === 'result' && !this.match) this.show(this.room ? 'room' : 'lobby');
    // 메뉴 화면에서 Esc = 로비로
    if (e.code === 'Escape' && !this.match && !this.overlay.innerHTML && ['armory', 'shop', 'records', 'settings'].includes(this.screen)) this.show('lobby');
    if (e.code === 'Enter' && this.screen === 'armory' && this.armory.tab === 'character') this.ui.querySelector('[data-act="pick-done"]')?.click();
    if (e.code === 'KeyF' && this.screen === 'armory' && this.armory.tab === 'weapon') this.equip();
  }

  toast(text) {
    const el = document.createElement('div');
    el.className = 'toast';
    el.textContent = text;
    document.body.appendChild(el);
    setTimeout(() => el.classList.add('out'), 1800);
    setTimeout(() => el.remove(), 2300);
  }
}
