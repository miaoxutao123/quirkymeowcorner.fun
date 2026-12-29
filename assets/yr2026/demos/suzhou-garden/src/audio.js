const MOODS = {
  dawn: { wind: 0.085, windFreq: 520, water: 0.055, birds: 0.55, crickets: 0 },
  dusk: { wind: 0.11, windFreq: 430, water: 0.06, birds: 0.8, crickets: 0.15 },
  night: { wind: 0.05, windFreq: 300, water: 0.042, birds: 0, crickets: 0.9 },
};

export function createAmbience() {
  let ctx = null;
  let master = null;
  let windGain = null;
  let windFilter = null;
  let waterGain = null;
  let waterFilter = null;
  let on = false;
  let mood = 'dawn';
  let birdTimer = 0;
  let cricketTimer = 0;

  function init() {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return false;
    ctx = new AudioContextClass();

    master = ctx.createGain();
    master.gain.value = 0;
    master.connect(ctx.destination);

    const seconds = 5;
    const buffer = ctx.createBuffer(2, ctx.sampleRate * seconds, ctx.sampleRate);
    for (let channel = 0; channel < 2; channel++) {
      const data = buffer.getChannelData(channel);
      let last = 0;
      for (let i = 0; i < data.length; i++) {
        const white = Math.random() * 2 - 1;
        last = last * 0.86 + white * 0.14;
        data[i] = last * 1.9;
      }
    }

    const wind = ctx.createBufferSource();
    wind.buffer = buffer;
    wind.loop = true;
    windFilter = ctx.createBiquadFilter();
    windFilter.type = 'lowpass';
    windFilter.frequency.value = MOODS[mood].windFreq;
    windFilter.Q.value = 0.42;
    windGain = ctx.createGain();
    windGain.gain.value = MOODS[mood].wind;
    wind.connect(windFilter).connect(windGain);
    const windPan = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
    if (windPan) {
      windPan.pan.value = -0.35;
      windGain.connect(windPan).connect(master);
    } else {
      windGain.connect(master);
    }

    const gust = ctx.createOscillator();
    gust.frequency.value = 0.06;
    const gustGain = ctx.createGain();
    gustGain.gain.value = 0.035;
    gust.connect(gustGain).connect(windGain.gain);
    gust.start();

    const water = ctx.createBufferSource();
    water.buffer = buffer;
    water.loop = true;
    waterFilter = ctx.createBiquadFilter();
    waterFilter.type = 'bandpass';
    waterFilter.frequency.value = 1350;
    waterFilter.Q.value = 0.85;
    waterGain = ctx.createGain();
    waterGain.gain.value = MOODS[mood].water;
    water.connect(waterFilter).connect(waterGain);
    const waterPan = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
    if (waterPan) {
      waterPan.pan.value = 0.3;
      waterGain.connect(waterPan).connect(master);
    } else {
      waterGain.connect(master);
    }

    const trickle = ctx.createOscillator();
    trickle.frequency.value = 0.11;
    const trickleGain = ctx.createGain();
    trickleGain.gain.value = 0.018;
    trickle.connect(trickleGain).connect(waterGain.gain);
    trickle.start();

    wind.start();
    water.start();
    return true;
  }

  function scheduleNextBird() {
    window.clearTimeout(birdTimer);
    if (!on || !ctx) return;
    const moodData = MOODS[mood];
    const delay = 3800 + Math.random() * 7600 / Math.max(0.2, moodData.birds);
    birdTimer = window.setTimeout(() => {
      if (on && ctx && Math.random() < moodData.birds) chirp();
      scheduleNextBird();
    }, delay);
  }

  function scheduleNextCricket() {
    window.clearTimeout(cricketTimer);
    if (!on || !ctx) return;
    const delay = 1400 + Math.random() * 2600;
    cricketTimer = window.setTimeout(() => {
      if (on && ctx && Math.random() < MOODS[mood].crickets) cricket();
      scheduleNextCricket();
    }, delay);
  }

  function chirp() {
    if (!ctx) return;
    const now = ctx.currentTime + 0.05;
    const notes = 2 + Math.floor(Math.random() * 3);
    const base = 1900 + Math.random() * 1200;
    const pan = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
    if (pan) {
      pan.pan.value = (Math.random() - 0.5) * 1.2;
      pan.connect(master);
    }
    const bus = ctx.createGain();
    bus.gain.value = 0.035;
    bus.connect(pan || master);
    for (let i = 0; i < notes; i++) {
      const at = now + i * (0.13 + Math.random() * 0.06);
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      const freq = base * (0.9 + Math.random() * 0.28);
      osc.frequency.setValueAtTime(freq, at);
      osc.frequency.exponentialRampToValueAtTime(freq * (1.22 + Math.random() * 0.2), at + 0.055);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.92, at + 0.15);
      gain.gain.setValueAtTime(0, at);
      gain.gain.linearRampToValueAtTime(0.55 + Math.random() * 0.35, at + 0.018);
      gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.17);
      osc.connect(gain).connect(bus);
      osc.start(at);
      osc.stop(at + 0.2);
    }
  }

  function cricket() {
    if (!ctx) return;
    const now = ctx.currentTime + 0.05;
    const pan = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
    if (pan) {
      pan.pan.value = (Math.random() - 0.5) * 1.4;
      pan.connect(master);
    }
    const bus = ctx.createGain();
    bus.gain.value = 0.018;
    bus.connect(pan || master);
    const pulses = 2 + Math.floor(Math.random() * 3);
    for (let i = 0; i < pulses; i++) {
      const at = now + i * 0.085;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(4100 + Math.random() * 500, at);
      gain.gain.setValueAtTime(0, at);
      gain.gain.linearRampToValueAtTime(0.5, at + 0.006);
      gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.045);
      osc.connect(gain).connect(bus);
      osc.start(at);
      osc.stop(at + 0.055);
    }
  }

  async function toggle() {
    if (!ctx && !init()) throw new Error('Web Audio is unavailable.');
    if (ctx.state === 'suspended') {
      try {
        await ctx.resume();
      } catch (error) {
        throw new Error(`Audio context could not resume: ${error.message}`);
      }
    }
    on = !on;
    const now = ctx.currentTime;
    master.gain.cancelScheduledValues(now);
    master.gain.setTargetAtTime(on ? 0.9 : 0, now, 0.55);
    if (on) {
      scheduleNextBird();
      scheduleNextCricket();
    } else {
      window.clearTimeout(birdTimer);
      window.clearTimeout(cricketTimer);
    }
    return on;
  }

  function setMood(name) {
    if (!MOODS[name]) return;
    mood = name;
    if (!ctx) return;
    const now = ctx.currentTime;
    const data = MOODS[name];
    windGain.gain.setTargetAtTime(data.wind, now, 1.4);
    windFilter.frequency.setTargetAtTime(data.windFreq, now, 1.4);
    waterGain.gain.setTargetAtTime(data.water, now, 1.6);
    waterFilter.frequency.setTargetAtTime(name === 'night' ? 980 : 1350, now, 1.6);
    if (on) {
      scheduleNextBird();
      scheduleNextCricket();
    }
  }

  function dispose() {
    window.clearTimeout(birdTimer);
    window.clearTimeout(cricketTimer);
    if (ctx) {
      master.gain.setTargetAtTime(0, ctx.currentTime, 0.2);
      const closing = ctx;
      window.setTimeout(() => closing.close().catch(() => {}), 700);
    }
    ctx = null;
    on = false;
  }

  return {
    toggle,
    setMood,
    dispose,
    get isOn() { return on; },
  };
}
