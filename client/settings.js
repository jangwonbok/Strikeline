// 플레이어 설정 (브라우저에 저장 — 저장이 막힌 환경에서도 기본값으로 동작)
const KEY = 'strikeline.settings.v1';

export const DEFAULTS = {
  sens: 1.0,         // 마우스 감도
  adsSens: 1.0,      // 조준 시 감도 배율
  fov: 74,           // 세로 시야각
  volume: 0.7,
  fullscreen: true,  // 전체 화면 + 키보드 잠금 (Ctrl+W 로 탭이 닫히는 사고 방지)
  crosshair: '#7dffb6',
  hq: false,         // 고품질 그래픽 (화면 공간 주변광 차폐). 맵 음영은 Blender 로 구워 두어 기본은 끔
};

export function loadSettings() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const s = { ...DEFAULTS, ...JSON.parse(raw) };
      // 2026-12-02: 성능 때문에 고품질 기본값을 끔 → 이전에 저장된 값도 한 번 끈다
      if (!s.perfV2) { s.hq = false; s.perfV2 = true; }
      return s;
    }
  } catch { /* 저장소 사용 불가 */ }
  return { ...DEFAULTS };
}

export function saveSettings(s) {
  try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* 무시 */ }
}
