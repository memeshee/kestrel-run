// Screenshot staging. `?shot=cover|drift|finish|results` puts the race into an exact,
// repeatable state and renders one frame — no input replay, no waiting, no randomness.

import { RACE, fromLayout } from './config.js';

function place(track, car, s, lat, speed, angleOffset = 0, lapBase = 0) {
  const L = track.length;
  const ss = ((s % L) + L) % L;
  const p = track.at(ss);
  const nx = -Math.sin(p.angle);
  const ny = Math.cos(p.angle);
  car.x = p.x + nx * lat;
  car.y = p.y + ny * lat;
  car.angle = p.angle + angleOffset;
  car.speed = speed;
  car.vx = Math.cos(car.angle) * speed;
  car.vy = Math.sin(car.angle) * speed;
  car.trackIndex = Math.round(ss / track.step) % track.n;
  car.hint = car.trackIndex;
  car.lastS = ss;
  car.progress = lapBase * L + s;
  car.lat = lat;
  car.wrongWay = 0;
}

function sAt(track, x, y) {
  return (track.indexOfNearest(x, y) * track.step) % track.length;
}

/** Lay a pair of tyre trails along the track between two arc lengths. */
function trail(race, track, s0, s1, latFn, alpha = 1) {
  const ctx = race.skid.ctx;
  ctx.lineCap = 'round';
  for (const [width, color] of [
    [11, `rgba(12,8,10,${0.2 * alpha})`],
    [5.8, `rgba(172,159,144,${0.5 * alpha})`],
  ]) {
    ctx.lineWidth = width;
    ctx.strokeStyle = color;
    for (const side of [-9.5, 9.5]) {
      ctx.beginPath();
      let started = false;
      for (let s = s0; s <= s1; s += 3) {
        const t = (s - s0) / Math.max(1, s1 - s0);
        const p = track.at(s);
        const nx = -Math.sin(p.angle);
        const ny = Math.cos(p.angle);
        const lat = latFn(t) + side;
        const x = p.x + nx * lat;
        const y = p.y + ny * lat;
        if (!started) {
          ctx.moveTo(x, y);
          started = true;
        } else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
  }
}

function puff(race, x, y, n, spread, size) {
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + 0.4;
    race.effects.spawn(
      'smoke',
      x + Math.cos(a) * spread,
      y + Math.sin(a) * spread,
      Math.cos(a) * 14,
      Math.sin(a) * 14,
      0.9,
      size,
      'rgba(232,222,210,0.55)',
    );
  }
}

export function applyShot(race, name, seed = 1) {
  const track = race.track;
  const L = track.length;
  race.build();
  race.state = 'racing';
  race.paused = false;
  race.shake = 0;
  race.banner = null;
  race.bannerTime = 0;
  race.effects.clear();
  race.skid.clear();

  const [player, viper, sunbird, ghost] = race.cars;
  const hairpin = sAt(track, ...fromLayout(1005, 486));

  if (name === 'cover') {
    place(track, player, 20, -23, 207, 0, 1);
    place(track, viper, 92, 21, 211, 0, 1);
    place(track, ghost, -55, 6, 196, 0, 1);
    place(track, sunbird, -130, -23, 193, 0, 1);
    // the line they have just crossed, and the rubber laid down to it
    trail(race, track, L - 200, L - 4, (t) => -4 + Math.sin(t * Math.PI) * 12, 0.9);
    race.raceTime = 24.8;
    player.lapStart = 16.12;
    player.bestLap = 16.63;
    player.lapTimes = [16.63];
    player.lap = 2;
    player.nitro = 0.74;
    viper.lap = 2;
    ghost.lap = 2;
    sunbird.lap = 2;
    player.finished = false;
    race.banner = null;
    for (const car of race.cars) car.throttle = 1;
    // a little tyre smoke off the two leaders
    puff(race, player.x - Math.cos(player.angle) * 18, player.y - Math.sin(player.angle) * 18, 6, 5, 6);
    puff(race, viper.x - Math.cos(viper.angle) * 18, viper.y - Math.sin(viper.angle) * 18, 5, 5, 6);
    for (let i = 0; i < 3; i++) race.effects.update(1 / 60);
    return { overlay: 'hud' };
  }

  if (name === 'drift') {
    place(track, player, hairpin - 2, 7, 118, 0.58, 1);
    player.handbrake = true;
    player.drifting = true;
    player.slip = 0.58;
    player.nitro = 0.88;
    place(track, viper, hairpin - 104, -18, 152, 0, 1);
    place(track, sunbird, hairpin + 88, 2, 139, 0, 1);
    place(track, ghost, hairpin + 148, -14, 142, 0, 1);
    // the arc of the slide: wide on entry, tight at the apex, drifting out
    trail(race, track, hairpin - 185, hairpin + 4, (t) => {
      if (t < 0.6) return -16 + t * 30;
      return 2 + (t - 0.6) * 34;
    }, 1.35);
    race.raceTime = 28.4;
    player.lapStart = 19.9;
    player.bestLap = 16.63;
    player.lap = 2;
    viper.lap = 2;
    sunbird.lap = 2;
    ghost.lap = 2;
    for (const car of race.cars) car.throttle = 1;
    const w = player.rearWheels();
    for (let i = 0; i < 3; i++) {
      puff(race, w[0].x, w[0].y, 5, 5, 8);
      puff(race, w[1].x, w[1].y, 5, 5, 8);
    }
    race.effects.dust(w[1].x, w[1].y, player.angle + Math.PI, 8);
    for (let i = 0; i < 7; i++) {
      race.effects.flame(player.x - Math.cos(player.angle) * 22, player.y - Math.sin(player.angle) * 22, player.angle, 1);
    }
    for (let i = 0; i < 7; i++) race.effects.update(1 / 60);
    return { overlay: 'hud' };
  }

  if (name === 'finish') {
    place(track, player, 26, -6, 96, 0, 2);
    player.finished = true;
    player.finishTime = 52.402;
    player.lap = 3;
    player.bestLap = 16.63;
    player.lapTimes = [16.98, 16.63, 17.11];
    player.nitro = 0.12;
    place(track, viper, -34, 14, 190, 0, 2);
    place(track, sunbird, -96, -12, 194, 0, 2);
    place(track, ghost, -150, 10, 192, 0, 2);
    race.raceTime = 52.402;
    player.lapStart = 35.29;
    race.state = 'finishing';
    race.finishTimer = 0.6;
    race.setBanner('FINISH — WINNER', 2.4, true);
    trail(race, track, L - 260, L - 4, (t) => 2 + Math.sin(t * Math.PI * 2) * 12, 0.8);
    for (const car of race.cars) car.throttle = 1;
    for (let i = 0; i < 4; i++) race.effects.update(1 / 60);
    return { overlay: 'hud' };
  }

  if (name === 'results') {
    place(track, player, 12, -8, 120, 0, 2);
    player.finished = true;
    player.finishTime = 52.402;
    player.lap = 3;
    player.bestLap = 16.63;
    player.lapTimes = [16.98, 16.63, 17.11];
    player.nitro = 0.09;
    place(track, viper, -28, 12, 130, 0, 2);
    place(track, sunbird, -72, -14, 128, 0, 2);
    place(track, ghost, -120, 10, 126, 0, 2);
    race.raceTime = 52.402;
    player.lapStart = 35.29;
    race.state = 'results';
    race.results = [
      { position: 1, name: 'KESTREL 07', short: 'YOU', color: '#ff5a4e', isPlayer: true, total: 52.402, best: 16.63, gap: null },
      { position: 2, name: 'VIPER', short: 'VIP', color: '#2fbfa6', isPlayer: false, total: 53.378, best: 16.77, gap: 0.98 },
      { position: 3, name: 'GHOST', short: 'GHO', color: '#eef0f2', isPlayer: false, total: 53.731, best: 16.75, gap: 1.33 },
      { position: 4, name: 'SUNBIRD', short: 'SUN', color: '#ffcf3f', isPlayer: false, total: 54.272, best: 16.77, gap: 1.87 },
    ];
    race.banner = null;
    return { overlay: 'results' };
  }

  if (name === 'title') {
    race.state = 'title';
    race.countdown = RACE.countdown;
    return { overlay: 'title' };
  }

  return { overlay: 'hud' };
}
