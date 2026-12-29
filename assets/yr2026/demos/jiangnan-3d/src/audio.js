// 环境声：流水、微风、鸟鸣、细雨，以及五声音阶的古琴式拨弦（WebAudio 实时合成，无外部音频文件）
export class Ambience {
  constructor() {
    this.ctx = null;
    this.on = false;
    this.night = 0;
    this.rain = 0;
  }
  _init() {
    const ac = new (window.AudioContext || window.webkitAudioContext)();
    this.ctx = ac;
    this.master = ac.createGain();
    this.master.gain.value = 0;
    this.master.connect(ac.destination);
    const noise = (type) => {
      const len = ac.sampleRate * 4;
      const buf = ac.createBuffer(1, len, ac.sampleRate);
      const d = buf.getChannelData(0);
      let last = 0;
      for (let i = 0; i < len; i++) {
        const w = Math.random() * 2 - 1;
        if (type === 'brown') {
          last = (last + 0.02 * w) / 1.02;
          d[i] = last * 3.5;
        } else d[i] = w;
      }
      const src = ac.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      src.start();
      return src;
    };
    // 流水
    const water = noise('brown');
    const wf = ac.createBiquadFilter();
    wf.type = 'lowpass';
    wf.frequency.value = 600;
    this.waterGain = ac.createGain();
    this.waterGain.gain.value = 0.25;
    water.connect(wf).connect(this.waterGain).connect(this.master);
    // 雨
    const rain = noise('white');
    const rf = ac.createBiquadFilter();
    rf.type = 'highpass';
    rf.frequency.value = 2500;
    this.rainGain = ac.createGain();
    this.rainGain.gain.value = 0;
    rain.connect(rf).connect(this.rainGain).connect(this.master);
    // 琴声混响
    this.verb = ac.createConvolver();
    const ir = ac.createBuffer(2, ac.sampleRate * 2.5, ac.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = ir.getChannelData(ch);
      for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 3);
    }
    this.verb.buffer = ir;
    const vg = ac.createGain();
    vg.gain.value = 0.35;
    this.verb.connect(vg).connect(this.master);
    this.nextNote = ac.currentTime + 1;
    this.nextBird = ac.currentTime + 2;
    this.phrase = [];
  }
  toggle() {
    if (!this.ctx) this._init();
    this.on = !this.on;
    if (this.ctx.state === 'suspended') this.ctx.resume();
    this.master.gain.setTargetAtTime(this.on ? 0.8 : 0, this.ctx.currentTime, 0.5);
    return this.on;
  }
  pluck(freq, t, vel = 0.25) {
    const ac = this.ctx;
    const o = ac.createOscillator(), o2 = ac.createOscillator();
    const g = ac.createGain();
    const f = ac.createBiquadFilter();
    o.type = 'triangle';
    o2.type = 'sine';
    o.frequency.value = freq;
    o2.frequency.value = freq * 2.001;
    f.type = 'lowpass';
    f.frequency.setValueAtTime(freq * 6, t);
    f.frequency.exponentialRampToValueAtTime(freq * 1.5, t + 1.5);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vel, t + 0.005);
    g.gain.exponentialRampToValueAtTime(0.001, t + 3.2);
    const g2 = ac.createGain();
    g2.gain.value = 0.25;
    o.connect(f);
    o2.connect(g2).connect(f);
    f.connect(g);
    g.connect(this.master);
    g.connect(this.verb);
    o.start(t);
    o2.start(t);
    o.stop(t + 3.4);
    o2.stop(t + 3.4);
    // 吟猱：轻微滑音
    o.frequency.setValueAtTime(freq, t + 0.4);
    o.frequency.linearRampToValueAtTime(freq * 1.012, t + 0.9);
    o.frequency.linearRampToValueAtTime(freq, t + 1.5);
  }
  chirp(t) {
    const ac = this.ctx;
    const n = 2 + Math.floor(Math.random() * 4);
    const base = 2600 + Math.random() * 2200;
    for (let i = 0; i < n; i++) {
      const o = ac.createOscillator(), g = ac.createGain();
      const tt = t + i * (0.09 + Math.random() * 0.05);
      o.frequency.setValueAtTime(base, tt);
      o.frequency.exponentialRampToValueAtTime(base * (1.3 + Math.random() * 0.5), tt + 0.06);
      g.gain.setValueAtTime(0, tt);
      g.gain.linearRampToValueAtTime(0.03, tt + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0005, tt + 0.08);
      o.connect(g).connect(this.master);
      o.start(tt);
      o.stop(tt + 0.1);
    }
  }
  update(night, rain) {
    if (!this.on || !this.ctx) return;
    const ac = this.ctx;
    const now = ac.currentTime;
    this.rainGain.gain.setTargetAtTime(rain * 0.12, now, 1);
    this.waterGain.gain.setTargetAtTime(0.22 + rain * 0.1, now, 1);
    // 五声音阶（宫商角徵羽）
    const scale = [196, 220, 246.9, 293.7, 329.6, 392, 440, 493.9, 587.3, 659.3];
    if (now > this.nextNote) {
      if (!this.phrase.length) {
        let idx = Math.floor(Math.random() * 5) + 2;
        const n = 3 + Math.floor(Math.random() * 5);
        for (let i = 0; i < n; i++) {
          idx = Math.max(0, Math.min(scale.length - 1, idx + [-2, -1, -1, 1, 1, 2][Math.floor(Math.random() * 6)]));
          this.phrase.push(idx);
        }
        this.nextNote = now + 3 + Math.random() * 4;
      } else {
        const i = this.phrase.shift();
        this.pluck(scale[i] * (night > 0.5 ? 0.5 : 1), now + 0.02, 0.16 + Math.random() * 0.1);
        if (Math.random() < 0.25) this.pluck(scale[Math.max(0, i - 5)] * 0.5, now + 0.04, 0.08);
        this.nextNote = now + [0.45, 0.6, 0.9, 1.2][Math.floor(Math.random() * 4)];
      }
    }
    if (now > this.nextBird) {
      if (night < 0.5 && rain < 0.5) this.chirp(now + 0.05);
      this.nextBird = now + 1.5 + Math.random() * 5;
    }
  }
}
