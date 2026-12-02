// KESTREL RUN — entry point. Builds the track, the race and the renderer, runs the fixed-step
// loop, routes keys to the race, turns race events into sound and paints the overlay. When the
// page asks for ?shot=…, it stages one frame and stops.

import { STEP, VIEW, DPR } from './config.js';
import { track, Track } from './track.js';
import { Race } from './race.js';
import { Renderer } from './render.js';
import { Input } from './input.js';
import { Sound } from './audio.js';
import { applyShot } from './shots.js';
import { Driver } from './ai.js';
import { drawBanner, drawCountdown, drawHud, drawPause, drawResults, drawTitle } from './hud.js';

const canvas = document.getElementById('game');
canvas.width = VIEW.w * DPR;
canvas.height = VIEW.h * DPR;
const ctx = canvas.getContext('2d', { alpha: false });
ctx.setTransform(DPR, 0, 0, DPR, 0, 0);

const race = new Race(track);
const renderer = new Renderer(track);
const input = new Input(window);
const sound = new Sound();
input.firstInput = () => sound.start();

const params = new URLSearchParams(location.search);
const shot = params.get('shot');
const auto = params.get('auto');
let autoDriver = null;
function autoControls() {
  if (!autoDriver || autoDriver.car !== race.player) {
    autoDriver = new Driver(race.player, track, auto === 'slow' ? 0.92 : 1.0, 0, 0.7);
  }
  return autoDriver.controls(race);
}

let clock = 0;

function paint(overlay) {
  renderer.draw(ctx, race, clock);
  const mode = overlay || (race.state === 'title' ? 'title' : race.paused ? 'pause' : race.state === 'results' ? 'results' : 'hud');
  if (mode === 'title') {
    drawTitle(ctx, race, clock);
    return;
  }
  drawHud(ctx, race, clock, renderer.gantry ? renderer.gantry.lights : null);
  if (mode === 'pause') drawPause(ctx);
  else if (mode === 'results') drawResults(ctx, race, clock);
  else {
    drawCountdown(ctx, race, clock);
    drawBanner(ctx, race, clock);
  }
}

function step(dt) {
  if (input.take('pause') && race.state !== 'title' && race.state !== 'results') {
    race.paused = !race.paused;
  }
  if (input.take('restart')) {
    race.reset(false);
    sound.handle({ type: 'ignition' });
  }
  if (input.take('start')) {
    if (race.state === 'title') race.startRace();
    else if (race.state === 'results') race.reset(false);
  }
  const controls = auto ? autoControls() : input.controls();
  race.update(dt, controls);
  for (const event of race.events) sound.handle(event);
  race.events.length = 0;
  sound.update(race);
}

function frame(now) {
  const real = Math.min(0.2, (now - lastTime) / 1000);
  lastTime = now;
  accumulator += real;
  let steps = 0;
  while (accumulator >= STEP && steps < 6) {
    step(STEP);
    accumulator -= STEP;
    clock += STEP;
    steps++;
  }
  paint();
  requestAnimationFrame(frame);
}

let lastTime = performance.now();
let accumulator = 0;

if (shot) {
  const staged = applyShot(race, shot, Number(params.get('seed')) || 1);
  clock = 2.4;
  paint(staged.overlay);
  window.__SHOT_READY__ = true;
} else {
  requestAnimationFrame(frame);
}

// a small handle for play-testing and the screenshot tool
window.__KESTREL__ = {
  race,
  track,
  Track,
  renderer,
  step,
  paint,
  advance(seconds) {
    const n = Math.round(seconds / STEP);
    for (let i = 0; i < n; i++) {
      step(STEP);
      clock += STEP;
    }
    paint();
  },
  start() {
    race.startRace();
  },
};
