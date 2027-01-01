// Zero-dependency procedural Web Audio synthesizer for offline APK & web play

export class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted = false;
  private engineOsc: OscillatorNode | null = null;
  private engineGain: GainNode | null = null;
  private sirenTimer = 0;
  private stepTimer = 0;
  private unlocked = false;

  unlock() {
    if (this.unlocked && this.ctx) {
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return;
    }
    try {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      this.ctx = new AC();
      this.unlocked = true;
    } catch {
      this.ctx = null;
    }
  }

  setMuted(m: boolean) {
    this.muted = m;
    if (this.engineGain && this.ctx) {
      this.engineGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.05);
    }
  }

  isMuted(): boolean {
    return this.muted;
  }

  private ensureEngine() {
    if (!this.ctx || this.engineOsc) return;
    try {
      const osc = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.value = 55;
      filter.type = 'lowpass';
      filter.frequency.value = 260;
      gain.gain.value = 0;
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start();
      this.engineOsc = osc;
      this.engineGain = gain;
    } catch {
      // ignore audio init error
    }
  }

  updateEngine(active: boolean, speedRatio: number, isBike: boolean) {
    if (!this.ctx || !this.unlocked) return;
    if (this.muted || !active) {
      if (this.engineGain) {
        this.engineGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.08);
      }
      return;
    }
    this.ensureEngine();
    if (this.engineOsc && this.engineGain) {
      const base = isBike ? 78 : 50;
      const pitch = base + Math.min(1.5, Math.abs(speedRatio)) * (isBike ? 130 : 90);
      this.engineOsc.frequency.setTargetAtTime(pitch, this.ctx.currentTime, 0.06);
      this.engineGain.gain.setTargetAtTime(
        0.04 + Math.min(0.05, Math.abs(speedRatio) * 0.045),
        this.ctx.currentTime,
        0.06
      );
    }
  }

  playStep(dt: number, sprinting: boolean) {
    if (this.muted || !this.ctx) return;
    this.stepTimer -= dt;
    if (this.stepTimer > 0) return;
    this.stepTimer = sprinting ? 0.28 : 0.44;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(95 + Math.random() * 25, now);
    osc.frequency.exponentialRampToValueAtTime(38, now + 0.06);
    g.gain.setValueAtTime(0.045, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
    osc.connect(g);
    g.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.08);
  }

  playShot(kind: 'pistol' | 'shotgun' | 'rifle') {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const dur = kind === 'shotgun' ? 0.22 : kind === 'rifle' ? 0.1 : 0.13;
    const bufferSize = Math.floor(this.ctx.sampleRate * dur);
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.28));
    }
    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = kind === 'shotgun' ? 600 : kind === 'rifle' ? 1400 : 1100;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(kind === 'shotgun' ? 0.28 : 0.2, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    noise.start(now);
  }

  playMelee(hit = false) {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    if (hit) {
      // Solid punch/bat impact thud + brief snap
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(165, now);
      osc.frequency.exponentialRampToValueAtTime(42, now + 0.14);
      g.gain.setValueAtTime(0.24, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
      osc.connect(g);
      g.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.16);

      const nLen = Math.floor(this.ctx.sampleRate * 0.075);
      const buf = this.ctx.createBuffer(1, nLen, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < nLen; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (nLen * 0.25));
      }
      const noise = this.ctx.createBufferSource();
      noise.buffer = buf;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 950;
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.18, now);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
      noise.connect(filter);
      filter.connect(ng);
      ng.connect(this.ctx.destination);
      noise.start(now);
      return;
    }

    // Crisp air whoosh for whiffed punch/swing
    const dur = 0.13;
    const nLen = Math.floor(this.ctx.sampleRate * dur);
    const buf = this.ctx.createBuffer(1, nLen, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < nLen; i++) {
      const env = Math.sin((i / nLen) * Math.PI);
      data[i] = (Math.random() * 2 - 1) * env;
    }
    const noise = this.ctx.createBufferSource();
    noise.buffer = buf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(620, now);
    filter.frequency.exponentialRampToValueAtTime(220, now + dur);
    filter.Q.value = 1.6;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.1, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);
    noise.connect(filter);
    filter.connect(g);
    g.connect(this.ctx.destination);
    noise.start(now);
  }

  playReload() {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    [
      { t: 0, f: 520, d: 0.05 },
      { t: 0.16, f: 340, d: 0.06 },
      { t: 0.34, f: 780, d: 0.05 },
    ].forEach((step) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(step.f, now + step.t);
      g.gain.setValueAtTime(0.06, now + step.t);
      g.gain.exponentialRampToValueAtTime(0.001, now + step.t + step.d);
      osc.connect(g);
      g.connect(this.ctx.destination);
      osc.start(now + step.t);
      osc.stop(now + step.t + step.d + 0.01);
    });
  }

  playJump() {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(290, now + 0.11);
    g.gain.setValueAtTime(0.08, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
    osc.connect(g);
    g.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.14);
  }

  playCrash() {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(120, now);
    osc.frequency.exponentialRampToValueAtTime(30, now + 0.25);
    g.gain.setValueAtTime(0.15, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
    osc.connect(g);
    g.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.27);
  }

  playCash() {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    [660, 880, 1100].forEach((freq, idx) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      const t = now + idx * 0.06;
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.09, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
      osc.connect(g);
      g.connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + 0.15);
    });
  }

  playHorn() {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    [320, 405].forEach((f) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(f, now);
      g.gain.setValueAtTime(0.06, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
      osc.connect(g);
      g.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.24);
    });
  }

  playPhoneRing() {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    [0, 0.24].forEach((off) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(840, now + off);
      osc.frequency.setValueAtTime(1020, now + off + 0.09);
      g.gain.setValueAtTime(0.08, now + off);
      g.gain.exponentialRampToValueAtTime(0.001, now + off + 0.2);
      osc.connect(g);
      g.connect(this.ctx.destination);
      osc.start(now + off);
      osc.stop(now + off + 0.21);
    });
  }

  updateSiren(dt: number, wanted: number) {
    if (this.muted || !this.ctx || wanted <= 0) {
      this.sirenTimer = 0;
      return;
    }
    this.sirenTimer -= dt;
    if (this.sirenTimer > 0) return;
    this.sirenTimer = 1.6;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(640, now);
    osc.frequency.linearRampToValueAtTime(920, now + 0.55);
    osc.frequency.linearRampToValueAtTime(640, now + 1.1);
    g.gain.setValueAtTime(0.028, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 1.15);
    osc.connect(g);
    g.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 1.2);
  }

  dispose() {
    try {
      this.engineOsc?.stop();
      this.ctx?.close();
    } catch {
      // ignore
    }
    this.engineOsc = null;
    this.engineGain = null;
    this.ctx = null;
  }
}
