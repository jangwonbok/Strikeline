// UI 아이콘 (인라인 SVG, 독자 제작)
const svg = (vb, body, cls = '') => `<svg class="ic ${cls}" viewBox="${vb}" aria-hidden="true">${body}</svg>`;

export const ICON = {
  target: svg('0 0 24 24', '<circle cx="12" cy="12" r="8" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="12" r="2.5" fill="currentColor"/><path d="M12 1v5M12 18v5M1 12h5M18 12h5" stroke="currentColor" stroke-width="2"/>'),
  home: svg('0 0 24 24', '<path d="M3 11 12 3l9 8v10h-6v-6H9v6H3z" fill="currentColor"/>'),
  list: svg('0 0 24 24', '<path d="M3 5h3v3H3zM8 5h13v3H8zM3 10.5h3v3H3zM8 10.5h13v3H8zM3 16h3v3H3zM8 16h13v3H8z" fill="currentColor"/>'),
  gun: svg('0 0 24 24', '<path d="M2 9h15l1-2h3v4h-2l-1 2h-4l-1 2H9l-1 4H5l1-5H2z" fill="currentColor"/>'),
  user: svg('0 0 24 24', '<circle cx="12" cy="7.5" r="4.5" fill="currentColor"/><path d="M3 22c0-5 4-8 9-8s9 3 9 8z" fill="currentColor"/>'),
  trophy: svg('0 0 24 24', '<path d="M6 3h12v3h3v2c0 3-2 5-5 5.5A5 5 0 0 1 13 16v2h4v3H7v-3h4v-2a5 5 0 0 1-3-2.5C5 13 3 11 3 8V6h3zm0 5V8H5c0 1.5.4 2.6 1 3.2zm12 0v3.2c.6-.6 1-1.7 1-3.2z" fill="currentColor"/>'),
  range: svg('0 0 24 24', '<rect x="3" y="3" width="18" height="18" rx="2" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="12" r="5" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="12" r="1.6" fill="currentColor"/>'),
  gear: svg('0 0 24 24', '<path d="M10.3 2h3.4l.5 2.6 2 .9 2.2-1.5 2.4 2.4-1.5 2.2.9 2 2.6.5v3.4l-2.6.5-.9 2 1.5 2.2-2.4 2.4-2.2-1.5-2 .9-.5 2.6h-3.4l-.5-2.6-2-.9-2.2 1.5-2.4-2.4 1.5-2.2-.9-2L2 13.7v-3.4l2.6-.5.9-2L4 5.6l2.4-2.4 2.2 1.5 2-.9zM12 8.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7z" fill="currentColor"/>'),
  chat: svg('0 0 24 24', '<path d="M3 4h18v12H8l-5 4z" fill="currentColor"/>'),
  crown: svg('0 0 24 24', '<path d="M3 7l4.5 4L12 4l4.5 7L21 7l-2 12H5z" fill="currentColor"/>'),
  bot: svg('0 0 24 24', '<rect x="4" y="7" width="16" height="12" rx="3" fill="currentColor"/><circle cx="9" cy="13" r="1.8" fill="#0d1420"/><circle cx="15" cy="13" r="1.8" fill="#0d1420"/><path d="M12 2v5" stroke="currentColor" stroke-width="2"/>'),
  plus: svg('0 0 24 24', '<path d="M11 4h2v7h7v2h-7v7h-2v-7H4v-2h7z" fill="currentColor"/>'),
  close: svg('0 0 24 24', '<path d="M5 6.4 6.4 5 12 10.6 17.6 5 19 6.4 13.4 12l5.6 5.6-1.4 1.4L12 13.4 6.4 19 5 17.6 10.6 12z" fill="currentColor"/>'),
  swap: svg('0 0 24 24', '<path d="M7 4 3 8l4 4V9h11V7H7zM17 12v3H6v2h11v3l4-4z" fill="currentColor"/>'),
  share: svg('0 0 24 24', '<circle cx="18" cy="5" r="3" fill="currentColor"/><circle cx="6" cy="12" r="3" fill="currentColor"/><circle cx="18" cy="19" r="3" fill="currentColor"/><path d="m8.6 13.5 6.8 4M15.4 6.5l-6.8 4" stroke="currentColor" stroke-width="2"/>'),
  mail: svg('0 0 24 24', '<path d="M2 5h20v14H2zm2 2v.5l8 5 8-5V7z" fill="currentColor"/>'),
  bell: svg('0 0 24 24', '<path d="M12 2a6 6 0 0 1 6 6v5l2 3v1H4v-1l2-3V8a6 6 0 0 1 6-6zm-2 17h4a2 2 0 0 1-4 0z" fill="currentColor"/>'),
  speaker: svg('0 0 24 24', '<path d="M3 9h4l5-4v14l-5-4H3zM15 8a5 5 0 0 1 0 8M17.5 5.5a8.5 8.5 0 0 1 0 13" fill="none" stroke="currentColor" stroke-width="2"/>'),
  coin: svg('0 0 24 24', '<circle cx="12" cy="12" r="10" fill="#f4b63c"/><circle cx="12" cy="12" r="7" fill="none" stroke="#b9770d" stroke-width="1.5"/><path d="M10 8h4v8h-4z" fill="#b9770d"/>', 'coin-ic'),
  gem: svg('0 0 24 24', '<path d="M6 3h12l4 6-10 12L2 9z" fill="#4fb7ff"/><path d="M2 9h20M8 3 6 9l6 12 6-12-2-6" fill="none" stroke="#bfe6ff" stroke-width="1"/>', 'gem-ic'),
  lock: svg('0 0 24 24', '<path d="M7 10V7a5 5 0 0 1 10 0v3h2v12H5V10zm2 0h6V7a3 3 0 0 0-6 0z" fill="currentColor"/>'),
  play: svg('0 0 24 24', '<path d="M7 4v16l13-8z" fill="currentColor"/>'),
  shield: svg('0 0 24 24', '<path d="M12 2 20 5v6c0 5.5-3.4 9.4-8 11-4.6-1.6-8-5.5-8-11V5z" fill="currentColor"/>'),
  check: svg('0 0 24 24', '<path d="m4 12 5 5L20 6" fill="none" stroke="currentColor" stroke-width="3"/>'),
  chevL: svg('0 0 24 24', '<path d="M15 4 7 12l8 8" fill="none" stroke="currentColor" stroke-width="2.5"/>'),
  chevR: svg('0 0 24 24', '<path d="m9 4 8 8-8 8" fill="none" stroke="currentColor" stroke-width="2.5"/>'),
  skull: svg('0 0 24 24', '<path d="M12 2c5 0 9 3.5 9 8.5 0 2.7-1.2 4.3-3 5.4V20h-3v-2h-2v2h-2v-2H9v2H6v-4.1c-1.8-1.1-3-2.7-3-5.4C3 5.5 7 2 12 2zm-4 8a2 2 0 1 0 0 4 2 2 0 0 0 0-4zm8 0a2 2 0 1 0 0 4 2 2 0 0 0 0-4z" fill="currentColor"/>'),
  headshot: svg('0 0 24 24', '<circle cx="12" cy="10" r="7" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 1v6M12 13v6M3 10h6M15 10h6" stroke="currentColor" stroke-width="2"/>'),
  soldier: svg('0 0 40 64', '<circle cx="20" cy="8" r="6" fill="currentColor"/><path d="M11 16h18l3 18-4 1-2-10v14l3 24h-6l-3-20-3 20H11l3-24V25l-2 10-4-1z" fill="currentColor"/><path d="M26 22h12v3H26z" fill="currentColor"/>'),
};

/** 킬피드·보관함용 무기 실루엣 */
export function weaponIcon(id) {
  const shapes = {
    vk9: 'M2 12h40l2-3h8v4h4v3h-6l-1 2H38l-2 6h-6l2-6H22l-2 3h-6l1-3H8l-2 2H2z',
    ark: 'M2 12h38l2-3h10v4h4v3h-6l-1 2H38l-2 6h-6l2-6H22l-2 3h-6l1-3H8l-2 2H2z',
    hornet: 'M8 11h30l2-2h6v4h4v3h-8l-1 2h-6l-1 8h-5l1-8H20l-1 3h-5l1-4H8z',
    lr50: 'M0 13h44l2-2h12v3h-6l-1 2H38l-2 5h-6l2-5H18l-2 2h-6l1-2H0zM20 7h16v3H20z',
    sg12: 'M2 12h46l2-2h8v4H28l-1 3h-8l-1-3H12l-2 3H2z',
    p7: 'M14 10h26v5H28l-2 2h-4l-2 8h-6l2-8h-4z',
    m9r: 'M12 10h30v5H30l-2 2h-3l-1 3h-3l1-3h-2l-2 8h-6l2-8h-4z',
    knife: 'M6 14h16l4-3h4l26 2-24 4h-8l-2 2H6z',
    he: 'M24 9h10v-3h4v3h2l3 3v3a9 9 0 1 1-19 0v-3zM39 4a3 3 0 1 1 0 .1z',
    smoke: 'M23 7h12v3h-12zM22 10h14v15h-14zM38 6c4 0 6 2 6 4s-2 3-4 3M44 9c3 0 5 2 5 4',
    fall: 'M28 4v14M20 12l8 8 8-8',
  };
  return `<svg class="wicon" viewBox="0 0 60 28" aria-hidden="true"><path d="${shapes[id] || shapes.vk9}" fill="currentColor"/></svg>`;
}

/** 계급 아이콘 (레벨에 따라 줄무늬 · 별) */
export function rankIcon(level) {
  const tier = Math.min(5, Math.floor((level - 1) / 5));
  const bars = ((level - 1) % 5) + 1;
  const colors = ['#9aa7b4', '#7cc7a2', '#4ea2ff', '#c48cff', '#ffc94a', '#ff7a45'];
  let body = '';
  for (let i = 0; i < Math.min(bars, 3); i++) body += `<path d="M4 ${16 - i * 5}l8-4 8 4v3l-8-4-8 4z" fill="${colors[tier]}"/>`;
  if (bars > 3) body += `<path d="M12 1l1.5 3 3.3.4-2.4 2.3.6 3.3L12 8.4 9 10l.6-3.3-2.4-2.3 3.3-.4z" fill="${colors[tier]}"/>`;
  return `<svg class="rank" viewBox="0 0 24 24" aria-hidden="true">${body}</svg>`;
}

/** 게임 로고: 날개 엠블럼 + 금속 질감 글자 (독자 디자인) */
export function logo(size = 'sm') {
  return `<div class="logo logo-${size}">
    <svg class="wings" viewBox="0 0 120 40" aria-hidden="true"><defs><linearGradient id="lg-chrome-${size}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset=".48" stop-color="#aab3bd"/><stop offset=".5" stop-color="#5d6670"/><stop offset="1" stop-color="#d7dde2"/></linearGradient></defs>
      <path d="M50 14C38 8 20 7 2 9c14 2 24 5 32 9-9-1-17 0-26 2 10 0 20 1 28 4-6 0-12 1-18 3 9 0 17 1 26 3z" fill="url(#lg-chrome-${size})"/>
      <path d="M70 14c12-6 30-7 48-5-14 2-24 5-32 9 9-1 17 0 26 2-10 0-20 1-28 4 6 0 12 1 18 3-9 0-17 1-26 3z" fill="url(#lg-chrome-${size})"/>
      <path d="M60 4 50 26h20z" fill="#e0a43a"/><path d="M60 13 55 23h10z" fill="#15181c"/></svg>
    <div class="wordmark"><i class="pre">PROJECT</i><b>STRIKE</b><small>ONLINE FPS</small></div></div>`;
}
