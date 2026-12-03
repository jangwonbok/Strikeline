// 메뉴 화면들 (DOM): 상단 바, 로비, 방 대기실, 보관함, 전적, 설정, 결과, 일시정지, 닉네임
// 레이아웃은 사용자 디자인 시안(어두운 철판 패널 + 금색 주 버튼 + 레드/블루 팀 패널)을 따른다.
import { ICON, weaponIcon, rankIcon, logo } from './icons.js';
import { WEAPONS, CATEGORIES, PRIMARY_IDS, SECONDARY_IDS, weaponStats } from '../../shared/weapons.js';
import { MAPS, MODES } from '../../shared/maps/index.js';
import { DIFFICULTY, DIFF_ORDER } from '../../shared/bots/Bot.js';
import { CHARACTERS, TEAM_LOOK } from '../render/models.js';
import { weaponThumb, soldierPortrait, mapPreview } from '../render/thumbs.js';
import { levelOf, levelProgress, XP_PER_LEVEL, CHAR_PRICES } from '../profile.js';
const num = (n) => Number(n || 0).toLocaleString('en-US');

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0);

// ─────────────────────────── 상단 바 ───────────────────────────
export function topbar(app, active) {
  const p = app.profile;
  const lv = levelOf(p.xp);
  const tabs = [
    ['lobby', '로비'],
    ...(app.room ? [['room', '방 대기실']] : []),
    ['shop', '상점'],
    ['armory', '보관함'],
    ['records', '전적'],
    ['settings', '설정'],
  ];
  return `<header class="topbar">
    ${logo('sm')}
    <nav>${tabs.map(([id, name]) => `<button data-nav="${id}" class="${id === active ? 'on' : ''}">${id === 'lobby' ? ICON.home : ''}${name}</button>`).join('')}</nav>
    <button class="profile" data-nav="nick" title="닉네임 변경">
      <img src="${soldierPortrait('red', p.charId, { w: 96, h: 96 })}" alt="" />
      <div><span>${rankIcon(lv)}Lv.${lv}</span><b>${esc(p.name)}</b><i style="--p:${levelProgress(p.xp) * 100}%"></i></div>
    </button>
    <div class="wallet"><span class="coin">${ICON.coin}${num(p.coins)}</span><span class="gem">${ICON.gem}${num(p.gems)}</span>
      <button class="gear" data-nav="settings" title="설정">${ICON.gear}</button></div>
  </header>`;
}

// ─────────────────────────── 로비 ───────────────────────────
export function lobbyScreen(app) {
  const notices = [
    'PROJECT STRIKE에 오신 것을 환영합니다!',
    '1단계: 봇 대전(팀 데스매치 · 개인전)과 신규 맵 「컨테이너 야드」가 열렸습니다.',
    '온라인 방 목록은 3단계 업데이트에서 열립니다.',
  ];
  return `${topbar(app, 'lobby')}
  <main class="lobby">
    <div class="menu">
      <button class="big gold" data-act="quick">${ICON.target}<div><b>빠른 게임 시작</b><small>(QUICK MATCH)</small></div><span class="arr">»</span></button>
      <div class="lobby-diff"><span>봇 난이도</span><div class="seg">${DIFF_ORDER.map((k) => `<button class="d-${k} ${k === app.botDiff ? 'on' : ''}" data-bdiff="${k}">${DIFFICULTY[k].name}</button>`).join('')}</div></div>
      <button class="mi" data-act="create">${ICON.home}<div><b>방 만들기</b><small>(CREATE ROOM)</small></div>${ICON.chevR}</button>
      <button class="mi" data-act="rooms">${ICON.list}<div><b>방 목록</b><small>(ROOM LIST)</small></div><span class="soon">3단계</span></button>
      <button class="mi" data-act="range">${ICON.range}<div><b>훈련장</b><small>(TRAINING)</small></div>${ICON.chevR}</button>
      <button class="mi" data-nav="armory">${ICON.gun}<div><b>무기 설정</b><small>(WEAPON SETUP)</small></div>${ICON.chevR}</button>
      <button class="mi" data-act="character">${ICON.user}<div><b>캐릭터 설정</b><small>(CHARACTER)</small></div>${ICON.chevR}</button>
      <button class="mi" data-nav="records">${ICON.trophy}<div><b>전적 / 랭킹</b><small>(STATS)</small></div>${ICON.chevR}</button>
    </div>
    <aside class="promo">
      <img class="promo-art" src="${soldierPortrait('blue', 3, { w: 260, h: 300, bust: true, weapon: 'ark' })}" alt="" />
      <div class="promo-txt">
        <small>SEASON 0</small>
        <h2>새로운 시즌이<br/>시작되었습니다!</h2>
        <p>신규 맵 「컨테이너 야드」<br/>지금 바로 플레이하세요!</p>
        <button data-act="quick">자세히 보기 ›</button>
      </div>
      <div class="dots"><i class="on"></i><i></i><i></i><i></i><i></i></div>
    </aside>
    <div class="hero-name"><small>${esc(TEAM_LOOK.red.name)}</small><b>${esc(CHARACTERS[app.profile.charId].name)}</b></div>
  </main>
  <footer class="notice-bar">${ICON.speaker}<b>공지</b><div class="ticker"><span>${notices.map(esc).join('　　·　　')}</span></div>
    <div class="icons"><button title="친구 (3단계)">${ICON.user}</button><button title="우편함">${ICON.mail}</button><button title="알림">${ICON.bell}</button></div></footer>`;
}

// ─────────────────────────── 방 대기실 ───────────────────────────
export const ROOM_OPTIONS = {
  tdmSize: [1, 2, 3, 4, 5],
  ffaSize: [2, 3, 4, 5, 6, 7, 8],
  tdmScore: [20, 30, 40, 50, 80, 100],
  ffaScore: [10, 15, 20, 30],
  time: [300, 600, 900],
  diff: DIFF_ORDER,
};

function slotRow(app, p, i, team) {
  if (!p) {
    return `<div class="slot empty" data-add="${team}"><span class="plus">${ICON.plus}</span><span>봇 추가</span></div>`;
  }
  const portrait = soldierPortrait(team === 'ffa' ? 'none' : team, p.charId, { w: 80, h: 80 });
  return `<div class="slot ${p.me ? 'me' : ''}">
    ${p.me ? `<span class="crown">${ICON.crown}</span>` : `<span class="idx">${i + 1}</span>`}
    <img src="${portrait}" alt="" />
    ${rankIcon(p.me ? levelOf(app.profile.xp) : p.level)}
    <b>${esc(p.name)}</b>
    ${p.me ? '<span class="host">방장</span>'
      : `<button class="diff d-${p.difficulty}" data-diff="${p.id}" title="난이도 바꾸기">${ICON.bot}${DIFFICULTY[p.difficulty].name}</button>
         <button class="kick" data-kick="${p.id}" title="봇 빼기">${ICON.close}</button>`}
  </div>`;
}

export function roomScreen(app) {
  const r = app.room;
  const map = MAPS[r.mapId];
  const team = r.mode === 'tdm';
  const me = { me: true, name: app.profile.name, charId: app.profile.charId };
  const listFor = (t) => {
    const arr = r.bots.filter((b) => b.team === t);
    if (team && r.myTeam === t) arr.unshift(me);
    return arr;
  };
  const panel = (t, title) => {
    const list = listFor(t);
    const rows = [];
    for (let i = 0; i < r.size; i++) rows.push(slotRow(app, list[i], i, t));
    return `<section class="team ${t}"><header>${title} <span>(${list.length}/${r.size})</span></header>${rows.join('')}</section>`;
  };
  const ffaList = [me, ...r.bots];
  const ffaRows = [];
  for (let i = 0; i < r.size; i++) ffaRows.push(slotRow(app, ffaList[i], i, 'ffa'));

  const opt = (label, key, value) => `<div class="opt"><span>${label}</span><button data-opt="${key}" data-dir="-1">${ICON.chevL}</button><b>${value}</b><button data-opt="${key}" data-dir="1">${ICON.chevR}</button></div>`;
  return `${topbar(app, 'room')}
  <main class="room">
    <div class="room-head">
      <h1>${ICON.home} 일반전 방 <span>#${r.id}</span></h1>
      <div class="tag-off">오프라인 · 봇 대전</div>
      <div class="room-btns">
        <button class="ghost" data-act="shuffle">${ICON.swap}팀 섞기</button>
        <button class="ghost" disabled title="온라인 3단계에서 열립니다">${ICON.share}초대하기</button>
        <button class="ghost icon" data-nav="lobby" title="방 나가기">${ICON.close}</button>
      </div>
    </div>
    ${team
      ? `<div class="teams">${panel('red', 'RED TEAM')}<div class="vs"><b>VS</b>${team ? `<button class="ghost" data-act="switch">${ICON.swap}팀 변경</button>` : ''}</div>${panel('blue', 'BLUE TEAM')}</div>`
      : `<div class="teams ffa"><section class="team ffa"><header>개인전 참가자 <span>(${ffaList.length}/${r.size})</span></header><div class="ffa-grid">${ffaRows.join('')}</div></section></div>`}
    <div class="room-bottom">
      <div class="map-card"><img src="${mapPreview(map)}" alt="" /><div><b>${esc(map.name)}</b><small>${esc(map.desc)}</small></div></div>
      <div class="opts">
        ${opt('맵 선택', 'map', esc(map.name))}
        ${opt('게임 모드', 'mode', `${MODES[r.mode].name} (${MODES[r.mode].short})`)}
        ${opt('게임 인원', 'size', team ? `${r.size} vs ${r.size}` : `${r.size}명`)}
        ${opt('목표 킬', 'score', `${r.scoreLimit}킬`)}
        ${opt('제한 시간', 'time', `${r.timeLimit / 60}분`)}
        ${opt('봇 난이도', 'diff', DIFFICULTY[r.difficulty].name)}
      </div>
      <div class="chat">
        <div class="chat-tabs"><button class="on">전체</button><button>팀</button></div>
        <div class="chat-log">${r.chat.map((c) => `<p class="${c.sys ? 'sys' : ''}">${c.sys ? '' : `<b class="t-${c.team || 'none'}">${esc(c.name)}</b> : `}${esc(c.text)}</p>`).join('')}</div>
      </div>
    </div>
    <div class="room-foot">
      <form class="chat-input" data-chat><input maxlength="60" placeholder="메시지를 입력하세요..." /><button>전송</button></form>
      <button class="start gold" data-act="start">게임 시작 <small>(F5)</small> ›</button>
    </div>
  </main>`;
}

// ─────────────────────────── 보관함 ───────────────────────────
export function armoryScreen(app) {
  const st = app.armory;
  const lo = app.profile.loadout;
  if (st.tab === 'character') return characterScreen(app);
  const ids = Object.keys(WEAPONS).filter((id) => st.cat === 'all' || WEAPONS[id].kind === st.cat);
  const sel = WEAPONS[st.sel] || WEAPONS[lo[0]];
  const stats = weaponStats(sel);
  const bar = (k) => `<div class="stat"><span>${k}</span><i><b style="width:${Math.round((k === '반동' ? stats[k] : stats[k]) * 100)}%"></b></i></div>`;
  const equipped = lo.includes(sel.id);
  return `${topbar(app, 'armory')}
  <main class="armory">
    <aside class="side">
      <button class="${st.tab === 'weapon' ? 'on' : ''}" data-tab="weapon">${ICON.gun}무기 선택</button>
      <button data-tab="character">${ICON.user}캐릭터 선택</button>
      <div class="loadout">
        <small>현재 장비</small>
        ${lo.map((id, i) => `<div class="lo"><em>${['주무기', '보조', '근접'][i]}</em>${weaponIcon(id)}<b>${WEAPONS[id].short}</b></div>`).join('')}
      </div>
    </aside>
    <section class="grid-wrap">
      <div class="cats">${CATEGORIES.map((c) => `<button data-cat="${c.id}" class="${st.cat === c.id ? 'on' : ''}">${c.name}</button>`).join('')}</div>
      <div class="wgrid">${ids.map((id) => {
        const w = WEAPONS[id];
        const locked = !app.profile.owned.weapons.includes(id);
        return `<button class="wcard ${st.sel === id ? 'sel' : ''} ${lo.includes(id) ? 'eq' : ''} ${locked ? 'locked' : ''}" data-sel="${id}">${locked ? `<span class="lock">${ICON.lock}${num(w.price)}</span>` : ''}
          <img src="${weaponThumb(id)}" alt="" /><b>${esc(w.name)}</b><small>${CATEGORIES.find((c) => c.id === w.kind)?.name}</small>${lo.includes(id) ? `<span class="ck">${ICON.check}</span>` : ''}</button>`;
      }).join('')}</div>
    </section>
    <section class="detail">
      <h2>${esc(sel.name)}</h2>
      <p>${esc(sel.desc)}</p>
      <img class="big" src="${weaponThumb(sel.id, 420, 170)}" alt="" />
      ${['공격력', '연사속도', '정확도', '반동', '사거리'].map(bar).join('')}
      <div class="mag"><span>탄창</span><b>${sel.mag ? `${sel.mag} / ${sel.reserve}` : '∞'}</b></div>
      <div class="dmg-row"><span>헤드 ${sel.headMul ? Math.round(sel.damage * sel.headMul * (sel.pellets || 1)) : sel.backstabMul ? sel.damage * sel.backstabMul : '-'}</span><span>몸통 ${sel.damage * (sel.pellets || 1)}</span><span>${sel.rpm ? `${sel.rpm} RPM` : '근접'}</span></div>
    </section>
    <footer class="armory-foot">
      <button class="ghost" data-nav="lobby">‹ 로비로 <small>(Esc)</small></button>
      <button class="ghost" data-act="preview">${ICON.play}무기 미리보기</button>
      <span class="sp"></span>
      <button class="ghost" data-act="reset-loadout">초기화</button>
      ${app.profile.owned.weapons.includes(sel.id)
        ? `<button class="gold" data-act="equip" ${sel.kind === 'melee' || equipped ? 'disabled' : ''}>${equipped ? '장착됨' : '선택 완료'} <small>(F)</small> ›</button>`
        : `<button class="gold" data-buy="weapon:${sel.id}" ${app.profile.coins < sel.price ? 'disabled' : ''}>${ICON.coin}${num(sel.price)} 구매 ›</button>`}
    </footer>
  </main>`;
}

function characterScreen(app) {
  const cur = app.armory.char ?? app.profile.charId;
  const c = CHARACTERS[cur];
  return `${topbar(app, 'armory')}
  <main class="armory chars">
    <aside class="side">
      <button data-tab="weapon">${ICON.gun}무기 선택</button>
      <button class="on" data-tab="character">${ICON.user}캐릭터 선택</button>
    </aside>
    <section class="grid-wrap">
      <div class="cats"><button class="on">전체 캐릭터</button></div>
      <div class="cgrid">${CHARACTERS.map((ch) => `<button class="ccard ${cur === ch.id ? 'sel' : ''} ${app.profile.charId === ch.id ? 'eq' : ''}" data-char="${ch.id}">
        <div class="pair"><img src="${soldierPortrait('red', ch.id, { w: 140, h: 220, full: true })}" alt="" /><img src="${soldierPortrait('blue', ch.id, { w: 140, h: 220, full: true })}" alt="" /></div>
        <b>${esc(ch.name)}</b>${app.profile.charId === ch.id ? `<span class="ck">${ICON.check}</span>` : ''}</button>`).join('')}</div>
    </section>
    <section class="detail">
      <h2>${esc(c.name)}</h2>
      <p>${esc(c.desc)}</p>
      <p class="dim">외형만 다르고 히트박스·능력치는 모든 캐릭터가 같습니다. 팀에 따라 크림슨 팽(레드) / 아주르 실드(블루) 색으로 바뀝니다.</p>
      <img class="tall" src="${soldierPortrait('red', c.id, { w: 300, h: 420, full: true, weapon: app.profile.loadout[0] })}" alt="" />
      <div class="detail-btns">${app.profile.owned.chars.includes(cur)
        ? `<button class="gold" data-act="pick-char" ${app.profile.charId === cur ? 'disabled' : ''}>${app.profile.charId === cur ? '선택됨' : '이 캐릭터로 선택'}</button>`
        : `<button class="gold" data-buy="char:${cur}" ${app.profile.coins < CHAR_PRICES[cur] ? 'disabled' : ''}>${ICON.coin}${num(CHAR_PRICES[cur])} 구매</button>`}</div>
    </section>
    <footer class="armory-foot">
      <button class="ghost" data-nav="lobby">‹ 로비로 <small>(Esc)</small></button>
      <span class="sp"></span>
      ${app.profile.owned.chars.includes(cur)
        ? `<button class="gold" data-act="pick-done">${app.profile.charId === cur ? '확인' : '이 캐릭터로 선택'} <small>(Enter)</small> ›</button>`
        : ''}
    </footer>
  </main>`;
}

// ─────────────────────────── 전적 ───────────────────────────
export function recordsScreen(app) {
  const r = app.profile.records;
  const lv = levelOf(app.profile.xp);
  const tile = (label, value, sub = '') => `<div class="tile"><small>${label}</small><b>${value}</b>${sub ? `<span>${sub}</span>` : ''}</div>`;
  const kd = r.deaths ? (r.kills / r.deaths).toFixed(2) : r.kills.toFixed(2);
  return `${topbar(app, 'records')}
  <main class="records">
    <section class="me-card">
      <img src="${soldierPortrait('red', app.profile.charId, { w: 200, h: 280, full: true })}" alt="" />
      <div><h2>${esc(app.profile.name)}</h2><p>${rankIcon(lv)} Lv.${lv} · 경험치 ${app.profile.xp % XP_PER_LEVEL} / ${XP_PER_LEVEL}</p>
      <div class="xpbar"><i style="width:${levelProgress(app.profile.xp) * 100}%"></i></div></div>
    </section>
    <section class="tiles">
      ${tile('경기', r.matches, `${r.wins}승 ${r.losses}패 ${r.draws}무`)}
      ${tile('승률', `${pct(r.wins, r.matches)}%`)}
      ${tile('킬 / 데스', `${r.kills} / ${r.deaths}`, `K/D ${kd}`)}
      ${tile('도움', r.assists)}
      ${tile('명중률', `${pct(r.hits, r.shots)}%`)}
      ${tile('헤드샷', `${pct(r.heads, r.hits)}%`)}
      ${tile('최고 연속 처치', r.bestStreak)}
    </section>
    <section class="recent">
      <h3>최근 경기</h3>
      ${r.recent.length ? `<table><thead><tr><th>결과</th><th>모드</th><th>맵</th><th>점수</th><th>K / D / A</th><th>경험치</th><th>시간</th></tr></thead><tbody>
      ${r.recent.map((m) => `<tr><td class="res ${m.result}">${{ win: '승리', lose: '패배', draw: '무승부' }[m.result]}</td><td>${MODES[m.mode]?.name ?? m.mode}</td><td>${esc(MAPS[m.map]?.name ?? m.map)}</td><td>${esc(m.score)}</td><td>${m.k} / ${m.d} / ${m.a}</td><td>+${m.xp}</td><td>${new Date(m.at).toLocaleString('ko-KR', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' })}</td></tr>`).join('')}
      </tbody></table>` : '<p class="dim">아직 경기 기록이 없습니다. 빠른 게임 시작으로 첫 경기를 해 보세요!</p>'}
      <p class="dim small">랭킹(다른 플레이어와 비교)은 온라인 서버가 열리는 4단계에서 추가됩니다.</p>
    </section>
  </main>`;
}

// ─────────────────────────── 설정 ───────────────────────────
export function settingsForm(s) {
  return `<div class="settings-form">
    <label class="row">마우스 감도 <output data-o="sens">${s.sens.toFixed(2)}</output><input data-s="sens" type="range" min="0.1" max="4" step="0.05" value="${s.sens}" /></label>
    <label class="row">조준 감도 배율 <output data-o="adsSens">×${s.adsSens.toFixed(2)}</output><input data-s="adsSens" type="range" min="0.3" max="1.5" step="0.05" value="${s.adsSens}" /></label>
    <label class="row">시야각 (세로) <output data-o="fov">${s.fov}°</output><input data-s="fov" type="range" min="60" max="95" step="1" value="${s.fov}" /></label>
    <label class="row">음량 <output data-o="volume">${Math.round(s.volume * 100)}%</output><input data-s="volume" type="range" min="0" max="1" step="0.05" value="${s.volume}" /></label>
    <label class="row">크로스헤어 색 <input data-s="crosshair" type="color" value="${s.crosshair}" /></label>
    <label class="check"><input data-s="fullscreen" type="checkbox" ${s.fullscreen ? 'checked' : ''} /> 전체 화면으로 플레이
      <small>Ctrl+W 를 눌러도 탭이 닫히지 않게 키보드를 잠급니다 (Esc 길게 눌러 해제)</small></label>
    <label class="check"><input data-s="hq" type="checkbox" ${s.hq ? 'checked' : ''} /> 고품질 그래픽
      <small>그늘·구석 음영(주변광 차폐)과 선명한 그림자. 느리면 끄세요</small></label>
  </div>`;
}

export function settingsScreen(app) {
  return `${topbar(app, 'settings')}
  <main class="settings">
    <section class="card"><h3>조작 · 화면 · 소리</h3>${settingsForm(app.settings)}</section>
    <section class="card"><h3>키 안내</h3>
      <table class="keys">
        <tr><td><kbd>W A S D</kbd></td><td>이동 (기본 달리기)</td></tr>
        <tr><td><kbd>Shift</kbd></td><td>걷기 · 발소리 없음</td></tr>
        <tr><td><kbd>Ctrl</kbd> / <kbd>C</kbd></td><td>앉기</td></tr>
        <tr><td><kbd>Space</kbd></td><td>점프</td></tr>
        <tr><td><kbd>좌클릭</kbd> · <kbd>우클릭</kbd></td><td>발사 · 조준 (칼: 베기 · 찌르기)</td></tr>
        <tr><td><kbd>R</kbd></td><td>재장전</td></tr>
        <tr><td><kbd>1 2 3</kbd> / 휠 / <kbd>Q</kbd></td><td>무기 교체 / 이전 무기</td></tr>
        <tr><td><kbd>Tab</kbd></td><td>점수판</td></tr>
        <tr><td><kbd>F3</kbd> · <kbd>Esc</kbd></td><td>디버그 정보 · 일시정지</td></tr>
      </table>
    </section>
    <section class="card"><h3>계정</h3>
      <p>닉네임: <b>${esc(app.profile.name)}</b></p>
      <div class="row-btns"><button class="ghost" data-nav="nick">닉네임 변경</button><button class="ghost danger" data-act="reset-profile">기록 초기화</button></div>
      <p class="dim small">기록은 이 브라우저에만 저장됩니다. 온라인 계정은 4단계에서 추가됩니다.</p>
    </section>
  </main>`;
}

// ─────────────────────────── 결과 ───────────────────────────
export function resultScreen(app, s, xpGained) {
  const title = { win: 'WIN', lose: 'LOSE', draw: 'DRAW' }[s.result];
  const myStats = s.me;
  const row = (p) => `<tr class="${p.me ? 'me' : ''}">
      <td>${p === mvpRow(s) ? `<span class="crown">${ICON.crown}</span>` : ''}${rankIcon(p.me ? levelOf(app.profile.xp) : p.level || 1)}</td>
      <td class="nm">${p.bot ? `<span class="botb">${ICON.bot}</span>` : ''}${esc(p.name)}</td><td>${p.k}</td><td>${p.d}</td><td>${p.a}</td><td>+${p.me ? xpGained : p.xp}</td></tr>`;
  const table = (cls, title2, list, score) => `<div class="rt ${cls}"><div class="rh"><b>${title2}</b>${score != null ? `<span>${score}</span>` : ''}</div>
    <table><thead><tr><th>계급</th><th>닉네임</th><th>킬</th><th>데스</th><th>도움</th><th>경험치</th></tr></thead><tbody>${list.map(row).join('')}</tbody></table></div>`;
  const mvp = s.mvp;
  const wing = `<svg class="wing" viewBox="0 0 200 80"><path d="M200 70C150 70 110 55 80 20c20 8 50 14 90 14-30 4-55 2-80-4 24 14 55 22 92 22-34 6-62 4-86-4 24 16 52 22 104 22z" fill="currentColor"/></svg>`;
  const myTeam = s.players.find((p) => p.me)?.team || 'red';
  const other = myTeam === 'red' ? 'blue' : 'red';
  return `<main class="result ${s.result}">
    <img class="bg-sol l" src="${soldierPortrait(s.team ? myTeam : 'none', 0, { w: 360, h: 560, full: true, weapon: 'vk9' })}" alt="" />
    <img class="bg-sol r" src="${soldierPortrait(s.team ? other : 'none', 3, { w: 360, h: 560, full: true, weapon: 'ark' })}" alt="" />
    <div class="banner">${wing}<h1>${title}</h1>${wing.replace('class="wing"', 'class="wing r"')}</div>
    ${s.team
      ? `<div class="score-line"><div class="tm red"><span class="emblem">${ICON.shield}${ICON.target}</span><b>RED TEAM</b></div><div class="nums"><b class="r">${s.scores.red}</b><span>VS</span><b class="b">${s.scores.blue}</b></div><div class="tm blue"><b>BLUE TEAM</b><span class="emblem">${ICON.shield}${ICON.target}</span></div></div>
         <div class="tables">${table('red', 'RED TEAM', s.players.filter((p) => p.team === 'red'), s.scores.red)}${table('blue', 'BLUE TEAM', s.players.filter((p) => p.team === 'blue'), s.scores.blue)}</div>`
      : `<div class="score-line ffa"><div class="nums"><b>${s.players.findIndex((p) => p.me) + 1}위</b><span>/ ${s.players.length}명</span></div></div>
         <div class="tables one">${table('ffa', '개인전 순위', s.players)}</div>`}
    <div class="result-foot">
      ${mvp ? `<div class="mvp"><span class="lbl">MVP</span><img src="${soldierPortrait(s.team ? mvp.team : 'none', mvp.charId, { w: 120, h: 120, weapon: mvp.weapon })}" alt="" /><div><b>${esc(mvp.name)}</b><small>${mvp.k}킬 / ${mvp.d}데스</small></div></div>` : ''}
      <div class="mine"><div><small>명중률</small><b>${pct(myStats.hits, myStats.shots)}%</b></div><div><small>헤드샷</small><b>${pct(myStats.heads, myStats.hits)}%</b></div><div><small>최고 연속</small><b>${myStats.bestStreak}</b></div><div><small>경험치</small><b>+${xpGained}</b></div><div><small>코인</small><b class="c">+${app.profile.lastReward?.coins ?? 0}</b></div></div>
      <div class="btns"><button class="ghost" data-act="again">재경기 <small>(F5)</small></button><button class="ghost" data-act="leave-result">나가기 <small>(ESC)</small></button></div>
    </div>
  </main>`;
}

function mvpRow(s) { return s.players.find((p) => p.id === s.mvp?.id); }

// ─────────────────────────── 일시정지 · 닉네임 ───────────────────────────
export function pauseOverlay(app) {
  const range = app.match?.mode === 'range';
  return `<div class="overlay pause"><div class="panel">
    <h2>일시정지</h2>
    <button class="gold wide" data-act="resume">계속하기</button>
    ${settingsForm(app.settings)}
    <button class="ghost wide danger" data-act="quit">${range ? '훈련장 나가기' : '경기 나가기 (기록되지 않음)'}</button>
    <p class="hint" data-lockmsg></p>
  </div></div>`;
}

export function nickOverlay(app, first) {
  return `<div class="overlay nick"><form class="panel" data-nickform>
    <h2>${first ? 'PROJECT STRIKE 에 오신 것을 환영합니다' : '닉네임 변경'}</h2>
    <p class="dim">경기에서 표시될 이름을 정해 주세요 (2~12자).</p>
    <input name="nick" maxlength="12" value="${esc(app.profile.name)}" placeholder="닉네임" autocomplete="off" />
    <p class="hint" data-err></p>
    <div class="row-btns">${first ? '' : '<button type="button" class="ghost" data-act="nick-cancel">취소</button>'}<button class="gold">확인</button></div>
  </form></div>`;
}

// ─────────────────────────── 로딩 ───────────────────────────
export function loadingScreen(p) {
  return `<main class="loading">${logo('lg')}<div class="load-bar"><i style="width:${Math.round(p * 100)}%"></i></div>
    <p><span>리소스를 불러오는 중...</span><b class="load-pct">${Math.round(p * 100)}%</b></p></main>`;
}

// ─────────────────────────── 상점 ───────────────────────────
export function shopScreen(app) {
  const p = app.profile;
  const tab = app.shopTab || 'weapon';
  const weapons = Object.values(WEAPONS).filter((w) => w.price > 0);
  const card = (kind, id, name, sub, price, img, owned) => `<div class="scard ${owned ? 'owned' : ''}">
      <div class="art ${kind}"><img src="${img}" alt="" /></div>
      <b>${esc(name)}</b><small>${esc(sub)}</small>
      ${owned ? '<span class="own">보유 중</span>'
        : `<button class="gold" data-buy="${kind}:${id}" ${p.coins < price ? 'disabled' : ''}>${ICON.coin}${num(price)}</button>`}
    </div>`;
  const items = tab === 'weapon'
    ? weapons.map((w) => card('weapon', w.id, w.name, CATEGORIES.find((c) => c.id === w.kind)?.name, w.price, weaponThumb(w.id), p.owned.weapons.includes(w.id)))
    : CHARACTERS.map((c) => card('char', c.id, c.name, c.desc, CHAR_PRICES[c.id], soldierPortrait('red', c.id, { w: 200, h: 240, bust: true }), p.owned.chars.includes(c.id)));
  return `${topbar(app, 'shop')}
  <main class="shop">
    <aside class="side">
      <button class="${tab === 'weapon' ? 'on' : ''}" data-shop="weapon">${ICON.gun}무기</button>
      <button class="${tab === 'char' ? 'on' : ''}" data-shop="char">${ICON.user}캐릭터</button>
      <div class="loadout"><small>보유 코인</small><div class="big-coin">${ICON.coin}${num(p.coins)}</div>
        <small class="dim">경기를 하면 코인을 받습니다 (킬 · 도움 · 승리 보너스)</small></div>
    </aside>
    <section class="shop-grid">${items.join('')}</section>
  </main>`;
}

export const CHAR_NAME = (id) => CHARACTERS[id]?.name ?? '';
