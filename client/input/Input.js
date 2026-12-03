// 키보드·마우스 입력. 마우스 시점은 프레임마다 바로 반영하고, 버튼은 틱마다 샘플링한다.
// 틱 사이에 눌렀다 뗀 짧은 입력(점프, 반자동 사격)도 놓치지 않도록 '눌림'을 다음 샘플까지 기억한다.
import { BTN } from '../../shared/constants.js';
import { clamp } from '../../shared/math.js';

const KEYMAP = {
  KeyW: BTN.FWD, ArrowUp: BTN.FWD,
  KeyS: BTN.BACK, ArrowDown: BTN.BACK,
  KeyA: BTN.LEFT, ArrowLeft: BTN.LEFT,
  KeyD: BTN.RIGHT, ArrowRight: BTN.RIGHT,
  Space: BTN.JUMP,
  ControlLeft: BTN.CROUCH, KeyC: BTN.CROUCH,
  ShiftLeft: BTN.WALK,
  KeyR: BTN.RELOAD,
  KeyE: BTN.USE,
};

const RAD_PER_PX = 0.0022;
const PITCH_LIMIT = 1.5;

export class Input {
  constructor(canvas, settings) {
    this.canvas = canvas;
    this.settings = settings;
    this.held = 0;
    this.latched = 0;
    this.yaw = 0;
    this.pitch = 0;
    this.slot = -1;        // 숫자 키로 고른 슬롯
    this.slotCmd = null;   // 'last' | 'next' | 'prev'
    this.lookDX = 0;       // 뷰모델 흔들림용 (프레임마다 소비)
    this.lookDY = 0;
    this.locked = false;
    this.sensMul = 1;      // 조준 중 감도 배율 (Game 이 설정)
    this.onLockChange = null;
    this.onKey = null;     // 기타 단축키 콜백

    document.addEventListener('pointerlockchange', () => {
      this.locked = document.pointerLockElement === canvas;
      if (!this.locked) { this.held = 0; this.latched = 0; this.keys?.clear(); }
      this.onLockChange?.(this.locked);
    });
    document.addEventListener('mousemove', (e) => {
      if (!this.locked) return;
      const k = RAD_PER_PX * this.settings.sens * this.sensMul;
      this.yaw -= e.movementX * k;
      this.pitch = clamp(this.pitch - e.movementY * k, -PITCH_LIMIT, PITCH_LIMIT);
      this.lookDX += e.movementX;
      this.lookDY += e.movementY;
    });
    document.addEventListener('mousedown', (e) => {
      if (!this.locked) return;
      const b = e.button === 0 ? BTN.FIRE : e.button === 2 ? BTN.ADS : 0;
      this.held |= b;
      this.latched |= b;
    });
    document.addEventListener('mouseup', (e) => {
      const b = e.button === 0 ? BTN.FIRE : e.button === 2 ? BTN.ADS : 0;
      this.held &= ~b;
    });
    document.addEventListener('contextmenu', (e) => { if (this.locked) e.preventDefault(); });
    document.addEventListener('wheel', (e) => {
      if (!this.locked) return;
      this.slotCmd = e.deltaY > 0 ? 'next' : 'prev';
    }, { passive: true });

    this.keys = new Set();
    window.addEventListener('keydown', (e) => {
      if (this.locked) this.keys.add(e.code);
      if (!this.locked) return;
      const b = KEYMAP[e.code];
      if (b) { this.held |= b; this.latched |= b; }
      if (e.code.startsWith('Digit')) {
        const n = Number(e.code.slice(5));
        if (n >= 1 && n <= 5) this.slot = n - 1; // 1 주무기 · 2 보조 · 3 칼 · 4 수류탄 · 5 연막탄
      }
      if (e.code === 'KeyG') this.slot = 3; // G: 수류탄 바로 꺼내기
      if (e.code === 'KeyQ') this.slotCmd = 'last';
      if (e.code === 'Escape') document.exitPointerLock?.();
      this.onKey?.(e.code, e);
      // 브라우저 기본 동작 막기 (스페이스 스크롤, Ctrl 조합 등. Ctrl+W 는 전체 화면 키보드 잠금 때만 막힘)
      if (b || e.code === 'Tab' || e.ctrlKey || e.code.startsWith('F') && e.code !== 'F11' && e.code !== 'F12') e.preventDefault();
    });
    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
      const b = KEYMAP[e.code];
      if (b) this.held &= ~b;
    });
    window.addEventListener('blur', () => { this.held = 0; this.keys.clear(); });
  }

  async lock() {
    try {
      await this.canvas.requestPointerLock({ unadjustedMovement: true });
    } catch {
      try { await this.canvas.requestPointerLock(); } catch { /* 사용자 제스처 필요 */ }
    }
  }

  /** 틱마다 호출: 현재 버튼 상태 + 그 사이 눌렸던 버튼 */
  sampleButtons() {
    const b = this.held | this.latched;
    this.latched = 0;
    return b;
  }

  takeSlot() {
    const s = this.slot;
    const c = this.slotCmd;
    this.slot = -1;
    this.slotCmd = null;
    return { slot: s, cmd: c };
  }

  takeLook() {
    const r = { dx: this.lookDX, dy: this.lookDY };
    this.lookDX = 0;
    this.lookDY = 0;
    return r;
  }
}
