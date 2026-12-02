// Procedural sound: no files, no network. An engine built from two detuned oscillators, tyre
// squeal and wind from one shared noise buffer, and short envelopes for the beeps, the thuds
// and the nitro hiss. Nothing starts until the first key press, as browsers require.

import { clamp } from './util.js';

export class Sound {
  constructor() {
    this.ok = false;
    this.muted = false;
    this.ctx = null;
  }

  start() {
    if (this.ok) {
      if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try {
      const ctx = new AC();
      this.ctx = ctx;

      this.master = ctx.createGain();
      this.master.gain.value = 0.5;
      this.master.connect(ctx.destination);

      // shared noise
      const len = ctx.sampleRate * 1.2;
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      this.noise = buf;

      // engine
      this.engGain = ctx.createGain();
      this.engGain.gain.value = 0;
      this.engFilter = ctx.createBiquadFilter();
      this.engFilter.type = 'lowpass';
      this.engFilter.frequency.value = 700;
      this.engFilter.Q.value = 3.5;
      this.engGain.connect(this.engFilter);
      this.engFilter.connect(this.master);

      this.oscA = ctx.createOscillator();
      this.oscA.type = 'sawtooth';
      this.oscA.frequency.value = 70;
      this.oscA.connect(this.engGain);
      this.oscA.start();

      this.oscB = ctx.createOscillator();
      this.oscB.type = 'square';
      this.oscB.frequency.value = 47;
      const bGain = ctx.createGain();
      bGain.gain.value = 0.45;
      this.oscB.connect(bGain);
      bGain.connect(this.engGain);
      this.oscB.start();

      // tyre squeal
      this.squeal = ctx.createBufferSource();
      this.squeal.buffer = buf;
      this.squeal.loop = true;
      this.squealFilter = ctx.createBiquadFilter();
      this.squealFilter.type = 'bandpass';
      this.squealFilter.frequency.value = 1700;
      this.squealFilter.Q.value = 7;
      this.squealGain = ctx.createGain();
      this.squealGain.gain.value = 0;
      this.squeal.connect(this.squealFilter);
      this.squealFilter.connect(this.squealGain);
      this.squealGain.connect(this.master);
      this.squeal.start();

      // wind
      this.wind = ctx.createBufferSource();
      this.wind.buffer = buf;
      this.wind.loop = true;
      this.windFilter = ctx.createBiquadFilter();
      this.windFilter.type = 'highpass';
      this.windFilter.frequency.value = 2600;
      this.windGain = ctx.createGain();
      this.windGain.gain.value = 0;
      this.wind.connect(this.windFilter);
      this.windFilter.connect(this.windGain);
      this.windGain.connect(this.master);
      this.wind.start();

      this.ok = true;
    } catch {
      this.ok = false;
    }
  }

  update(race) {
    if (!this.ok || this.muted) return;
    const now = this.ctx.currentTime;
    const car = race.player;
    if (!car) return;
    const speed = car.speed;
    const rpm = 0.18 + clamp(speed / (car.spec.maxSpeed * 1.35), 0, 1);
    const target = race.state === 'racing' || race.state === 'finishing' ? 0.09 * (0.5 + rpm) : 0.02;
    this.engGain.gain.setTargetAtTime(target, now, 0.08);
    const f = 58 + rpm * 120;
    this.oscA.frequency.setTargetAtTime(f, now, 0.05);
    this.oscB.frequency.setTargetAtTime(f * 0.5, now, 0.05);
    this.engFilter.frequency.setTargetAtTime(360 + rpm * 1500, now, 0.08);

    const slip = car.drifting ? clamp(car.slip * 1.6, 0, 1) : 0;
    this.squealGain.gain.setTargetAtTime(slip * 0.10, now, 0.05);
    this.squealFilter.frequency.setTargetAtTime(1200 + slip * 1400, now, 0.06);
    this.windGain.gain.setTargetAtTime(clamp(speed / 260, 0, 1) * 0.05, now, 0.1);
  }

  blip(freq, dur, type = 'square', vol = 0.12) {
    if (!this.ok || this.muted) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.value = freq;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g);
    g.connect(this.master);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  thud(power) {
    if (!this.ok || this.muted) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 380 + power * 2;
    const g = ctx.createGain();
    const v = clamp(power / 320, 0.05, 0.4);
    g.gain.setValueAtTime(v, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
    src.connect(f);
    f.connect(g);
    g.connect(this.master);
    src.start(t);
    src.stop(t + 0.24);
  }

  hiss() {
    if (!this.ok || this.muted) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.setValueAtTime(700, t);
    f.frequency.exponentialRampToValueAtTime(3200, t + 0.5);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.16, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.55);
    src.connect(f);
    f.connect(g);
    g.connect(this.master);
    src.start(t);
    src.stop(t + 0.6);
  }

  handle(event) {
    switch (event.type) {
      case 'beep':
        this.blip(520 + event.n * 60, 0.14, 'square', 0.10);
        break;
      case 'go':
        this.blip(940, 0.5, 'sawtooth', 0.13);
        this.blip(470, 0.5, 'square', 0.07);
        break;
      case 'ignition':
        this.blip(180, 0.5, 'sawtooth', 0.06);
        break;
      case 'lap':
        this.blip(760, 0.12, 'triangle', 0.10);
        break;
      case 'finish':
        this.blip(880, 0.7, 'triangle', 0.14);
        this.blip(1320, 0.7, 'triangle', 0.08);
        break;
      case 'hit':
        this.thud(event.power);
        break;
      case 'nitro':
        this.hiss();
        break;
      case 'results':
        this.blip(620, 0.3, 'triangle', 0.09);
        break;
      default:
        break;
    }
  }
}
