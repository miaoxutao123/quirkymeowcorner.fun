// 全部音效用 WebAudio 实时合成，不依赖任何音频文件
let ctx = null, master = null, sfxBus = null, musicBus = null, ambBus = null;
let muted = false;
const PENTA = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21];

function hz(semi, base = 261.63) { return base * Math.pow(2, semi / 12); }

export const Audio = {
  init() {
    if (ctx) return;
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain(); master.gain.value = 0.8; master.connect(ctx.destination);
    sfxBus = ctx.createGain(); sfxBus.gain.value = 0.9; sfxBus.connect(master);
    musicBus = ctx.createGain(); musicBus.gain.value = 0.22; musicBus.connect(master);
    ambBus = ctx.createGain(); ambBus.gain.value = 0.18; ambBus.connect(master);
    startOcean();
    startMusic();
  },
  toggleMute() {
    muted = !muted;
    if (master) master.gain.setTargetAtTime(muted ? 0 : 0.8, ctx.currentTime, 0.05);
    return muted;
  },
  get muted() { return muted; },
  tone, noise,
  step() { tone({ f: 180 + Math.random() * 60, type: 'triangle', dur: 0.05, vol: 0.05, slide: -60 }); },
  jump() { tone({ f: 320, type: 'square', dur: 0.14, vol: 0.06, slide: 380 }); },
  land() { noise({ dur: 0.08, vol: 0.08, freq: 600 }); tone({ f: 110, type: 'sine', dur: 0.08, vol: 0.12, slide: -40 }); },
  boing() { tone({ f: 160, type: 'sine', dur: 0.45, vol: 0.25, slide: 700, vib: 18 }); tone({ f: 320, type: 'triangle', dur: 0.3, vol: 0.06, slide: 900 }); },
  collect() { [0, 4, 7, 12, 16].forEach((s, i) => tone({ f: hz(s + 12), type: 'triangle', dur: 0.25, vol: 0.12, at: i * 0.07 })); },
  token() { tone({ f: hz(19), type: 'square', dur: 0.08, vol: 0.05 }); tone({ f: hz(24), type: 'square', dur: 0.12, vol: 0.05, at: 0.07 }); },
  push() { noise({ dur: 0.3, vol: 0.12, freq: 300, q: 2 }); },
  bump() { tone({ f: 90, type: 'sine', dur: 0.1, vol: 0.12 }); },
  note(i) { const s = [0, 4, 7, 12][i % 4]; tone({ f: hz(s), type: 'sine', dur: 0.9, vol: 0.18 }); tone({ f: hz(s + 12), type: 'triangle', dur: 0.6, vol: 0.05 }); },
  wrong() { tone({ f: 150, type: 'sawtooth', dur: 0.35, vol: 0.08, slide: -60 }); tone({ f: 142, type: 'sawtooth', dur: 0.35, vol: 0.08, slide: -60 }); },
  solve() { [0, 4, 7, 11, 12, 16, 19, 24].forEach((s, i) => tone({ f: hz(s), type: 'triangle', dur: 0.4, vol: 0.12, at: i * 0.09 })); },
  splash() { noise({ dur: 0.6, vol: 0.25, freq: 1200, q: 0.7 }); tone({ f: 600, type: 'sine', dur: 0.3, vol: 0.06, slide: -400, at: 0.05 }); },
  bell() {
    [1, 2.76, 5.4, 8.93].forEach((m, i) => tone({ f: 392 * m, type: 'sine', dur: 2.6 - i * 0.5, vol: 0.14 / (i + 1) }));
  },
  type() { noise({ dur: 0.025, vol: 0.05, freq: 3000, q: 1.5 }); },
  lever() { noise({ dur: 0.12, vol: 0.12, freq: 900, q: 3 }); tone({ f: 220, type: 'square', dur: 0.06, vol: 0.05, at: 0.1 }); },
  quack() { tone({ f: 620, type: 'sawtooth', dur: 0.16, vol: 0.08, slide: -260, vib: 30 }); },
  gate() { noise({ dur: 0.7, vol: 0.1, freq: 200, q: 4 }); tone({ f: 70, type: 'square', dur: 0.5, vol: 0.04 }); },
  blip() { tone({ f: 880, type: 'sine', dur: 0.05, vol: 0.05 }); },
  fanfare() {
    const seq = [[0, 0], [4, 0.15], [7, 0.3], [12, 0.45], [7, 0.75], [12, 0.9], [16, 1.05], [19, 1.4]];
    seq.forEach(([s, t]) => { tone({ f: hz(s), type: 'square', dur: 0.3, vol: 0.06, at: t }); tone({ f: hz(s - 12), type: 'triangle', dur: 0.35, vol: 0.1, at: t }); });
  },
  twinkle(v = 0.04) { tone({ f: hz(28), type: 'sine', dur: 0.18, vol: v }); tone({ f: hz(31), type: 'sine', dur: 0.22, vol: v * 0.7, at: 0.06 }); },
  portal() { tone({ f: 200, type: 'sine', dur: 0.9, vol: 0.15, slide: 900, vib: 8 }); noise({ dur: 0.8, vol: 0.08, freq: 2000, q: 0.6 }); },
  swim() { noise({ dur: 0.25, vol: 0.06, freq: 700, q: 1.2 }); tone({ f: 300, type: 'sine', dur: 0.15, vol: 0.03, slide: 200 }); },
  zap() { tone({ f: 900, type: 'sawtooth', dur: 0.3, vol: 0.07, slide: -700, vib: 40 }); noise({ dur: 0.25, vol: 0.1, freq: 4000, q: 0.8 }); },
  pad(i) { const s = [0, 2, 4, 7, 9, 12, 14, 16][i % 8]; tone({ f: hz(s), type: 'triangle', dur: 0.5, vol: 0.14 }); tone({ f: hz(s + 12), type: 'sine', dur: 0.4, vol: 0.05 }); },
  good() { tone({ f: hz(12), type: 'square', dur: 0.1, vol: 0.05 }); tone({ f: hz(19), type: 'square', dur: 0.16, vol: 0.05, at: 0.09 }); },
  bad() { tone({ f: 220, type: 'square', dur: 0.12, vol: 0.06 }); tone({ f: 160, type: 'square', dur: 0.22, vol: 0.06, at: 0.1 }); },
  badge() { [0, 7, 12, 16, 19, 24].forEach((s, i) => tone({ f: hz(s), type: 'triangle', dur: 0.5, vol: 0.12, at: i * 0.08 })); },
  firework() { noise({ dur: 0.9, vol: 0.18, freq: 500, q: 0.5, at: 0 }); tone({ f: 1200, type: 'sine', dur: 0.2, vol: 0.03, slide: -900 }); },
};

function tone({ f = 440, type = 'sine', dur = 0.2, vol = 0.1, at = 0, slide = 0, vib = 0 }) {
  if (!ctx) return;
  const t0 = ctx.currentTime + at;
  const o = ctx.createOscillator(); o.type = type;
  o.frequency.setValueAtTime(f, t0);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, f + slide), t0 + dur);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(vol, t0 + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  if (vib) {
    const l = ctx.createOscillator(); l.frequency.value = vib;
    const lg = ctx.createGain(); lg.gain.value = f * 0.05;
    l.connect(lg); lg.connect(o.frequency); l.start(t0); l.stop(t0 + dur);
  }
  o.connect(g); g.connect(sfxBus);
  o.start(t0); o.stop(t0 + dur + 0.05);
}

let noiseBuf = null;
function getNoise() {
  if (noiseBuf) return noiseBuf;
  noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const d = noiseBuf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return noiseBuf;
}

function noise({ dur = 0.2, vol = 0.1, freq = 1000, q = 1, at = 0 }) {
  if (!ctx) return;
  const t0 = ctx.currentTime + at;
  const s = ctx.createBufferSource(); s.buffer = getNoise();
  const fl = ctx.createBiquadFilter(); fl.type = 'bandpass'; fl.frequency.value = freq; fl.Q.value = q;
  const g = ctx.createGain();
  g.gain.setValueAtTime(vol, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  s.connect(fl); fl.connect(g); g.connect(sfxBus);
  s.start(t0, Math.random()); s.stop(t0 + dur + 0.05);
}

function startOcean() {
  const s = ctx.createBufferSource(); s.buffer = getNoise(); s.loop = true;
  const fl = ctx.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.value = 500;
  const g = ctx.createGain(); g.gain.value = 0.5;
  const lfo = ctx.createOscillator(); lfo.frequency.value = 0.12;
  const lg = ctx.createGain(); lg.gain.value = 0.4;
  lfo.connect(lg); lg.connect(g.gain);
  s.connect(fl); fl.connect(g); g.connect(ambBus);
  s.start(); lfo.start();
}

// 轻柔的生成式五声音阶背景乐
function startMusic() {
  const beat = 0.42;
  let next = ctx.currentTime + 0.5, i = 0;
  const chords = [[0, 4, 7], [-3, 0, 4], [-7, -3, 0], [-5, -1, 2]];
  const tick = () => {
    while (next < ctx.currentTime + 1.0) {
      const bar = Math.floor(i / 8) % 4, ch = chords[bar];
      if (i % 8 === 0) ch.forEach(s => pluck(hz(s - 12), next, 2.8, 0.05));
      if (Math.random() < 0.55) pluck(hz(PENTA[(Math.random() * PENTA.length) | 0] + (bar === 1 ? -3 : 0)), next, 0.9, 0.06);
      next += beat; i++;
    }
    setTimeout(tick, 250);
  };
  tick();
}
function pluck(f, t0, dur, vol) {
  const o = ctx.createOscillator(); o.type = 'triangle'; o.frequency.value = f;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(vol, t0 + 0.02);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g); g.connect(musicBus); o.start(t0); o.stop(t0 + dur + 0.05);
}
