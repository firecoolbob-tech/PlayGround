export class AudioKit {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.engineGain = null;
    this.engineOscA = null;
    this.engineOscB = null;
    this.engineFilter = null;
    this.windGain = null;
    this.muted = false;
    this.started = false;
  }

  init() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      return;
    }
    const Ctor = window.AudioContext || window.webkitAudioContext;
    if (!Ctor) return;
    try {
      this.ctx = new Ctor();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.55;
      this.master.connect(this.ctx.destination);

      this.engineFilter = this.ctx.createBiquadFilter();
      this.engineFilter.type = 'lowpass';
      this.engineFilter.frequency.value = 420;
      this.engineFilter.Q.value = 2.2;

      this.engineGain = this.ctx.createGain();
      this.engineGain.gain.value = 0;
      this.engineFilter.connect(this.engineGain);
      this.engineGain.connect(this.master);

      this.engineOscA = this.ctx.createOscillator();
      this.engineOscA.type = 'sawtooth';
      this.engineOscA.frequency.value = 52;
      this.engineOscB = this.ctx.createOscillator();
      this.engineOscB.type = 'square';
      this.engineOscB.frequency.value = 26;

      const bGain = this.ctx.createGain();
      bGain.gain.value = 0.4;
      this.engineOscA.connect(this.engineFilter);
      this.engineOscB.connect(bGain);
      bGain.connect(this.engineFilter);
      this.engineOscA.start();
      this.engineOscB.start();

      const noise = this.noiseBuffer(1.2);
      const wind = this.ctx.createBufferSource();
      wind.buffer = noise;
      wind.loop = true;
      const windFilter = this.ctx.createBiquadFilter();
      windFilter.type = 'bandpass';
      windFilter.frequency.value = 900;
      windFilter.Q.value = 0.6;
      this.windGain = this.ctx.createGain();
      this.windGain.gain.value = 0;
      wind.connect(windFilter);
      windFilter.connect(this.windGain);
      this.windGain.connect(this.master);
      wind.start();
      this.started = true;
    } catch {
      this.ctx = null;
    }
  }

  noiseBuffer(seconds = 1) {
    const rate = this.ctx.sampleRate;
    const buffer = this.ctx.createBuffer(1, Math.floor(rate * seconds), rate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
    return buffer;
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(muted ? 0 : 0.55, this.ctx.currentTime, 0.03);
    }
  }

  updateEngine(speed = 0, active = true) {
    if (!this.ctx || !this.engineGain) return;
    const t = this.ctx.currentTime;
    const s = Math.max(0, Math.min(1, speed / 62));
    const gain = active ? 0.035 + s * 0.055 : 0.006;
    this.engineGain.gain.setTargetAtTime(gain, t, 0.09);
    this.engineOscA.frequency.setTargetAtTime(46 + s * 68, t, 0.08);
    this.engineOscB.frequency.setTargetAtTime(23 + s * 33, t, 0.08);
    this.engineFilter.frequency.setTargetAtTime(300 + s * 1100, t, 0.1);
    if (this.windGain) this.windGain.gain.setTargetAtTime(active ? s * 0.028 : 0, t, 0.1);
  }

  tone({ freq = 440, end = 220, dur = 0.18, type = 'square', gain = 0.09, delay = 0, filter = 0 }) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, end), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    if (filter) {
      const f = this.ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = filter;
      osc.connect(f);
      f.connect(g);
    } else {
      osc.connect(g);
    }
    g.connect(this.master);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  noise({ dur = 0.2, gain = 0.12, filter = 900, type = 'lowpass', delay = 0 }) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime + delay;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer(Math.max(0.12, dur + 0.05));
    const f = this.ctx.createBiquadFilter();
    f.type = type;
    f.frequency.setValueAtTime(filter, t);
    f.frequency.exponentialRampToValueAtTime(Math.max(60, filter * 0.3), t + dur);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f);
    f.connect(g);
    g.connect(this.master);
    src.start(t);
    src.stop(t + dur + 0.05);
  }

  fire() {
    this.tone({ freq: 1100, end: 320, dur: 0.07, type: 'square', gain: 0.035, filter: 2600 });
    this.tone({ freq: 240, end: 120, dur: 0.06, type: 'sawtooth', gain: 0.025 });
  }

  laser() {
    this.tone({ freq: 1800, end: 300, dur: 0.22, type: 'sawtooth', gain: 0.035, filter: 3400 });
  }

  rocket() {
    this.noise({ dur: 0.4, gain: 0.07, filter: 1200, type: 'bandpass' });
    this.tone({ freq: 150, end: 60, dur: 0.35, type: 'sawtooth', gain: 0.035 });
  }

  explosion(big = false) {
    this.noise({ dur: big ? 0.9 : 0.38, gain: big ? 0.3 : 0.16, filter: big ? 700 : 1200 });
    this.tone({ freq: big ? 90 : 140, end: 30, dur: big ? 0.8 : 0.3, type: 'sawtooth', gain: big ? 0.16 : 0.07 });
    if (big) this.noise({ dur: 1.3, gain: 0.1, filter: 400, delay: 0.08 });
  }

  impact() {
    this.noise({ dur: 0.18, gain: 0.13, filter: 500 });
    this.tone({ freq: 110, end: 55, dur: 0.16, type: 'sine', gain: 0.12 });
  }

  land(heavy = false) {
    this.tone({ freq: 100, end: 34, dur: heavy ? 0.4 : 0.24, type: 'sine', gain: heavy ? 0.22 : 0.1 });
    this.noise({ dur: heavy ? 0.3 : 0.16, gain: heavy ? 0.14 : 0.07, filter: 340 });
  }

  jump() {
    this.tone({ freq: 220, end: 620, dur: 0.24, type: 'triangle', gain: 0.07 });
    this.noise({ dur: 0.2, gain: 0.04, filter: 1800, type: 'highpass' });
  }

  ui() {
    this.tone({ freq: 720, end: 980, dur: 0.06, type: 'square', gain: 0.035, filter: 2200 });
  }

  deny() {
    this.tone({ freq: 180, end: 120, dur: 0.14, type: 'square', gain: 0.05 });
  }

  pickup() {
    this.tone({ freq: 620, end: 1240, dur: 0.16, type: 'triangle', gain: 0.08 });
    this.tone({ freq: 930, end: 1860, dur: 0.2, type: 'triangle', gain: 0.05, delay: 0.06 });
  }

  bossAlarm() {
    this.tone({ freq: 90, end: 90, dur: 0.28, type: 'sawtooth', gain: 0.11, filter: 500 });
    this.tone({ freq: 120, end: 120, dur: 0.28, type: 'sawtooth', gain: 0.09, filter: 500, delay: 0.32 });
    this.tone({ freq: 90, end: 90, dur: 0.28, type: 'sawtooth', gain: 0.11, filter: 500, delay: 0.64 });
  }

  tame() {
    this.tone({ freq: 440, end: 880, dur: 0.4, type: 'sine', gain: 0.09 });
    this.tone({ freq: 660, end: 1320, dur: 0.5, type: 'triangle', gain: 0.06, delay: 0.1 });
    this.tone({ freq: 990, end: 1980, dur: 0.6, type: 'sine', gain: 0.04, delay: 0.2 });
  }

  thunder(delay = 0.4) {
    this.noise({ dur: 0.14, gain: 0.16, filter: 5200, type: 'highpass', delay });
    this.noise({ dur: 2.2, gain: 0.26, filter: 260, type: 'lowpass', delay: delay + 0.08 });
    this.noise({ dur: 1.5, gain: 0.12, filter: 90, type: 'lowpass', delay: delay + 0.3 });
    this.tone({ freq: 58, end: 26, dur: 1.5, type: 'sine', gain: 0.11, delay: delay + 0.08 });
  }
}
