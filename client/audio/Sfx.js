// 효과음 — Web Audio 로 합성 (외부 음원 없음). 5단계에서 녹음/라이선스 음원으로 교체 가능.
export class Sfx {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.volume = 0.7;
    this.pending = [];
  }

  /** 사용자 클릭 이후에 호출해야 소리가 난다 (브라우저 정책) */
  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.volume;
      const comp = this.ctx.createDynamicsCompressor();
      this.master.connect(comp).connect(this.ctx.destination);
      const len = this.ctx.sampleRate;
      this.noise = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = this.noise.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
  }

  setVolume(v) {
    this.volume = v;
    if (this.master) this.master.gain.value = v;
  }

  /** 거리 감쇠 + 좌우 위치. sp = { vol(0~1), pan(-1~1) } */
  _dest(sp) {
    if (!sp) return this.master;
    const g = this.ctx.createGain();
    g.gain.value = sp.vol;
    if (this.ctx.createStereoPanner) {
      const pn = this.ctx.createStereoPanner();
      pn.pan.value = sp.pan;
      g.connect(pn).connect(this.master);
    } else g.connect(this.master);
    return g;
  }

  _noise(t, dur, { type = 'lowpass', freq = 2000, q = 0.7, gain = 1, attack = 0.002, sweepTo = null, dest = null } = {}) {
    const c = this.ctx;
    const src = c.createBufferSource();
    src.buffer = this.noise;
    src.playbackRate.value = 0.9 + Math.random() * 0.2;
    const f = c.createBiquadFilter();
    f.type = type;
    f.frequency.setValueAtTime(freq, t);
    if (sweepTo) f.frequency.exponentialRampToValueAtTime(sweepTo, t + dur);
    f.Q.value = q;
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f).connect(g).connect(dest || this.master);
    src.start(t, Math.random() * 0.5);
    src.stop(t + dur + 0.05);
    return src;
  }

  _tone(t, dur, { type = 'sine', freq = 440, to = null, gain = 0.3, attack = 0.003, dest = null } = {}) {
    const c = this.ctx;
    const o = c.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(dest || this.master);
    o.start(t);
    o.stop(t + dur + 0.05);
    return o;
  }

  shot(weapon, sp = null) {
    if (!this.ctx || (sp && sp.vol < 0.01)) return;
    const t = this.ctx.currentTime;
    const dest = this._dest(sp);
    // 멀면 고음이 줄어든다
    const far = sp ? 1 - sp.vol : 0;
    if (weapon === 'p7' || weapon === 'm9r') {
      this._noise(t, 0.12, { freq: 3800 - far * 2500, gain: 0.7, sweepTo: 900, dest });
      this._tone(t, 0.07, { freq: 220, to: 70, gain: 0.5, dest });
    } else if (weapon === 'lr50' || weapon === 'sg12') {
      this._noise(t, 0.3, { freq: 2000 - far * 1200, gain: 1, sweepTo: 300, dest });
      this._noise(t, 0.7, { freq: 380, gain: 0.35, attack: 0.01, dest });
      this._tone(t, 0.16, { freq: 110, to: 35, gain: 0.9, dest });
    } else {
      this._noise(t, 0.16, { freq: (weapon === 'hornet' ? 3200 : 2600) - far * 1800, gain: 0.85, sweepTo: 500, dest });
      this._noise(t, 0.35, { freq: 500, gain: 0.25, attack: 0.01, dest });
      this._tone(t, 0.09, { freq: weapon === 'hornet' ? 180 : 140, to: 45, gain: 0.7, dest });
    }
  }

  swing(heavy, sp = null) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this._noise(t, heavy ? 0.28 : 0.18, { type: 'bandpass', freq: 900, sweepTo: 3500, q: 2, gain: 0.5, attack: 0.04, dest: this._dest(sp) });
  }

  dry() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this._tone(t, 0.03, { type: 'square', freq: 1800, gain: 0.12 });
  }

  /** 재장전: 탄창 빼기 → 넣기 → 노리쇠 */
  reload(time, weapon) {
    if (!this.ctx) return;
    this.cancelReload();
    const t = this.ctx.currentTime;
    const click = (at, f, g = 0.35) => this.pending.push(
      this._noise(t + at, 0.06, { type: 'bandpass', freq: f, q: 3, gain: g }),
      this._tone(t + at, 0.03, { type: 'square', freq: f * 0.5, gain: g * 0.3 }),
    );
    click(time * 0.25, 1600);
    click(time * 0.62, 1200, 0.45);
    click(time * 0.68, 2200);
    if (weapon !== 'p7') { click(time * 0.85, 900, 0.5); click(time * 0.9, 1500); }
    else click(time * 0.88, 1800, 0.4);
  }

  cancelReload() {
    for (const n of this.pending) { try { n.stop(); } catch { /* 이미 끝남 */ } }
    this.pending.length = 0;
  }

  draw() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this._noise(t, 0.08, { type: 'bandpass', freq: 1400, q: 2, gain: 0.25 });
  }

  /** 내가 맞았을 때 */
  hurt() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this._noise(t, 0.12, { freq: 700, gain: 0.5 });
    this._tone(t, 0.1, { type: 'triangle', freq: 160, to: 90, gain: 0.35 });
  }

  /** UI 클릭 */
  click() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this._tone(t, 0.05, { type: 'triangle', freq: 1300, gain: 0.08 });
  }

  /** 경기 시작 / 종료 */
  horn(win = true) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const notes = win ? [523, 659, 784, 1046] : [392, 349, 311];
    notes.forEach((f, i) => this._tone(t + i * 0.14, 0.35, { type: 'triangle', freq: f, gain: 0.18 }));
  }

  hit(head) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    if (head) {
      this._tone(t, 0.18, { type: 'triangle', freq: 2400, gain: 0.25 });
      this._tone(t + 0.02, 0.2, { type: 'sine', freq: 3600, gain: 0.12 });
    } else {
      this._tone(t, 0.05, { type: 'triangle', freq: 1500, gain: 0.18 });
    }
  }

  kill() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this._tone(t, 0.12, { type: 'sine', freq: 880, gain: 0.2 });
    this._tone(t + 0.08, 0.2, { type: 'sine', freq: 1320, gain: 0.2 });
  }

  step(surface, sp = null) {
    if (!this.ctx || (sp && sp.vol < 0.02)) return;
    const t = this.ctx.currentTime;
    const dest = this._dest(sp);
    const f = surface === 'metal' ? 1800 : surface === 'wood' || surface === 'crate' ? 700 : 450;
    this._noise(t, 0.07, { type: surface === 'metal' ? 'bandpass' : 'lowpass', freq: f * (0.85 + Math.random() * 0.3), q: surface === 'metal' ? 4 : 0.7, gain: sp ? 0.45 : 0.22, dest });
  }

  land(hard, sp = null) {
    if (!this.ctx || (sp && sp.vol < 0.02)) return;
    const t = this.ctx.currentTime;
    const dest = this._dest(sp);
    this._noise(t, 0.14, { freq: 350, gain: hard ? 0.6 : 0.35, dest });
    if (hard) this._tone(t, 0.12, { freq: 90, to: 40, gain: 0.5, dest });
  }

  // ── 투척 무기 ──
  /** 안전핀 뽑기: 금속 고리 딸깍 */
  pin() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this._noise(t, 0.05, { type: 'bandpass', freq: 3200, q: 5, gain: 0.35 });
    this._tone(t + 0.03, 0.06, { type: 'triangle', freq: 2400, to: 1800, gain: 0.12 });
  }

  /** 던지기: 바람 가르는 소리 */
  toss(sp = null) {
    if (!this.ctx || (sp && sp.vol < 0.02)) return;
    const t = this.ctx.currentTime;
    this._noise(t, 0.22, { type: 'bandpass', freq: 600, sweepTo: 2200, q: 1.5, gain: sp ? 0.35 : 0.45, attack: 0.05, dest: this._dest(sp) });
  }

  /** 수류탄이 바닥·벽에 부딪힘: 짧은 쇳소리 */
  bounce(speed, sp = null) {
    if (!this.ctx || (sp && sp.vol < 0.02)) return;
    const t = this.ctx.currentTime;
    const dest = this._dest(sp);
    const g = Math.min(0.5, 0.12 + speed * 0.04);
    this._noise(t, 0.05, { type: 'bandpass', freq: 2600 + Math.random() * 800, q: 6, gain: g, dest });
    this._tone(t, 0.08, { type: 'triangle', freq: 1300 + Math.random() * 300, to: 900, gain: g * 0.35, dest });
  }

  /** 폭발: 날카로운 터짐 + 깊은 울림 + 잔향 */
  explode(sp = null) {
    if (!this.ctx || (sp && sp.vol < 0.005)) return;
    const t = this.ctx.currentTime;
    const dest = this._dest(sp ? { vol: Math.min(1, sp.vol * 1.6), pan: sp.pan } : null);
    const far = sp ? 1 - sp.vol : 0;
    this._noise(t, 0.35, { freq: 4200 - far * 3200, gain: 1, sweepTo: 400, dest });
    this._noise(t, 1.6, { freq: 260, gain: 0.8, attack: 0.01, sweepTo: 60, dest });
    this._tone(t, 0.5, { freq: 75, to: 28, gain: 1, dest });
    this._noise(t + 0.05, 1.2, { type: 'bandpass', freq: 900, q: 0.8, gain: 0.18, attack: 0.08, sweepTo: 300, dest });
    // 날카로운 첫 파열음 (가까울수록 또렷)
    if (far < 0.6) this._noise(t, 0.06, { type: 'highpass', freq: 2500, gain: 0.9 * (1 - far), dest });
    // 길게 울리는 잔향
    this._noise(t + 0.15, 2.6, { freq: 180, gain: 0.35, attack: 0.25, sweepTo: 50, dest });
    // 흙·파편이 떨어지는 소리
    if (far < 0.8) for (let i = 0; i < 7; i++) {
      const d = 0.45 + Math.random() * 1.1;
      this._noise(t + d, 0.05 + Math.random() * 0.05, { type: 'bandpass', freq: 1800 + Math.random() * 2500, q: 2, gain: (0.08 + Math.random() * 0.1) * (1 - far), dest });
    }
  }

  /** 연막 분출: 쉬익 하는 긴 바람 소리 */
  smokePop(sp = null) {
    if (!this.ctx || (sp && sp.vol < 0.02)) return;
    const t = this.ctx.currentTime;
    const dest = this._dest(sp);
    this._noise(t, 0.12, { type: 'bandpass', freq: 1500, q: 2, gain: 0.4, dest });
    this._noise(t + 0.05, 2.2, { type: 'highpass', freq: 2500, sweepTo: 1200, gain: 0.32, attack: 0.15, dest });
  }
}
