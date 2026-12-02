// The frame: one static painted world, the live skid layer, the field of cars with their long
// shadows and speed streaks, the particles, the tunnel ceiling and the dusk vignette. No HUD.

import { CAR_SCALE, COLOR, VIEW } from './config.js';
import { buildScenery, drawTunnelCeiling, drawVignette } from './scenery.js';
import { clamp } from './util.js';

const BODY = {
  falcon(ctx, spec) {
    ctx.beginPath();
    ctx.moveTo(21, 0);
    ctx.lineTo(11, -8.5);
    ctx.lineTo(-13, -10);
    ctx.lineTo(-19, -7);
    ctx.lineTo(-19, 7);
    ctx.lineTo(-13, 10);
    ctx.lineTo(11, 8.5);
    ctx.closePath();
    ctx.fillStyle = spec.color;
    ctx.fill();
    ctx.strokeStyle = 'rgba(30,12,14,0.55)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    // white centre stripe
    ctx.fillStyle = spec.accent;
    ctx.fillRect(-18, -2.2, 33, 4.4);
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.fillRect(-18, -2.2, 33, 1.4);
    // cockpit
    ctx.fillStyle = '#221a24';
    ctx.beginPath();
    ctx.ellipse(-1, 0, 7.5, 5.4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(120,190,210,0.5)';
    ctx.beginPath();
    ctx.ellipse(1.4, -0.8, 3.4, 2.6, 0, 0, Math.PI * 2);
    ctx.fill();
    // rear wing
    ctx.fillStyle = '#2a1a20';
    ctx.fillRect(-22, -10.5, 4, 21);
    ctx.fillStyle = spec.color;
    ctx.fillRect(-21.2, -9, 2.4, 18);
  },
  arrow(ctx, spec) {
    ctx.beginPath();
    ctx.moveTo(24, 0);
    ctx.lineTo(8, -5.5);
    ctx.lineTo(-8, -7);
    ctx.lineTo(-16, -8.5);
    ctx.lineTo(-16, 8.5);
    ctx.lineTo(-8, 7);
    ctx.lineTo(8, 5.5);
    ctx.closePath();
    ctx.fillStyle = spec.color;
    ctx.fill();
    ctx.strokeStyle = 'rgba(8,30,28,0.55)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    // front wing
    ctx.fillStyle = '#123a34';
    ctx.fillRect(20, -11.5, 3.4, 23);
    // long nose accent
    ctx.fillStyle = spec.accent;
    ctx.fillRect(6, -1.4, 16, 2.8);
    // big rear wing on two struts
    ctx.fillStyle = '#123a34';
    ctx.fillRect(-14, -2, 6, 4);
    ctx.fillRect(-22, -12.5, 5, 25);
    ctx.fillStyle = spec.color;
    ctx.fillRect(-21, -11, 3, 22);
    // cockpit
    ctx.fillStyle = '#0e2a26';
    ctx.beginPath();
    ctx.ellipse(-2, 0, 6.6, 4.2, 0, 0, Math.PI * 2);
    ctx.fill();
  },
  wedge(ctx, spec) {
    ctx.beginPath();
    ctx.moveTo(18, -1.6);
    ctx.lineTo(16, -9);
    ctx.lineTo(5, -11.5);
    ctx.lineTo(-13, -11.5);
    ctx.lineTo(-19, -8);
    ctx.lineTo(-19, 8);
    ctx.lineTo(-13, 11.5);
    ctx.lineTo(5, 11.5);
    ctx.lineTo(16, 9);
    ctx.lineTo(18, 1.6);
    ctx.closePath();
    ctx.fillStyle = spec.color;
    ctx.fill();
    ctx.strokeStyle = 'rgba(60,42,4,0.5)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    // wide fenders
    ctx.fillStyle = spec.accent;
    ctx.fillRect(9, -12, 7, 5);
    ctx.fillRect(9, 7, 7, 5);
    ctx.fillRect(-17, -12, 8, 4.5);
    ctx.fillRect(-17, 7.5, 8, 4.5);
    // roof scoop
    ctx.fillStyle = '#3a2a05';
    ctx.fillRect(-6, -4, 9, 8);
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    ctx.fillRect(-6, -4, 9, 2);
    // rear wing
    ctx.fillStyle = '#3a2a05';
    ctx.fillRect(-21.5, -9.5, 3.5, 19);
  },
  gt(ctx, spec) {
    ctx.beginPath();
    ctx.roundRect(-19, -10, 38, 20, 4);
    ctx.fillStyle = spec.color;
    ctx.fill();
    ctx.strokeStyle = 'rgba(30,34,42,0.5)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    // twin stripes
    ctx.fillStyle = spec.accent;
    ctx.fillRect(-18, -5.2, 35, 2.2);
    ctx.fillRect(-18, 3, 35, 2.2);
    // greenhouse
    ctx.fillStyle = '#232830';
    ctx.beginPath();
    ctx.roundRect(-6, -7.4, 12, 14.8, 3);
    ctx.fill();
    ctx.fillStyle = 'rgba(140,190,215,0.4)';
    ctx.beginPath();
    ctx.roundRect(-4, -6, 7, 5, 2);
    ctx.fill();
    // rear wing
    ctx.fillStyle = '#2b2f36';
    ctx.fillRect(-22, -10.5, 4, 21);
    ctx.fillRect(-17, -2, 5, 4);
  },
};

const WHEELS = [
  [12, -9.4, 0.0],
  [12, 9.4, 0.0],
  [-12, -9.6, 0.0],
  [-12, 9.6, 0.0],
];

function drawWheels(ctx, car) {
  ctx.fillStyle = '#191119';
  for (const [wx, wy] of WHEELS) {
    ctx.save();
    ctx.translate(wx, wy);
    if (wx > 0) ctx.rotate(car.steer * 0.42);
    ctx.fillRect(-4.4, -2.1, 8.8, 4.2);
    ctx.restore();
  }
}

function drawCarBody(ctx, car) {
  ctx.save();
  ctx.translate(car.x, car.y);
  ctx.rotate(car.angle);
  ctx.scale(CAR_SCALE, CAR_SCALE);
  drawWheels(ctx, car);
  const body = BODY[car.shape] || BODY.falcon;
  body(ctx, car.spec);
  // lamps
  ctx.fillStyle = '#ffe9b0';
  ctx.beginPath();
  ctx.arc(15, -6.2, 1.9, 0, Math.PI * 2);
  ctx.arc(15, 6.2, 1.9, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,70,50,0.85)';
  ctx.fillRect(-17.6, -7.4, 1.8, 3.4);
  ctx.fillRect(-17.6, 4, 1.8, 3.4);
  ctx.restore();
}

function drawShadow(ctx, car) {
  ctx.save();
  ctx.translate(car.x, car.y);
  ctx.rotate(car.angle);
  ctx.scale(CAR_SCALE, CAR_SCALE);
  ctx.globalAlpha = 0.30;
  ctx.fillStyle = '#2a120c';
  ctx.beginPath();
  ctx.moveTo(26, -6);
  ctx.lineTo(-16, -13);
  ctx.lineTo(-26, -4);
  ctx.lineTo(-26, 8);
  ctx.lineTo(-10, 15);
  ctx.lineTo(26, 7);
  ctx.closePath();
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.restore();
}

function drawStreaks(ctx, car) {
  if (car.speed < 120) return;
  const a = car.angle + Math.PI;
  const n = Math.round((car.speed - 120) / 18);
  const alpha = clamp((car.speed - 120) / 180, 0, 0.55);
  ctx.strokeStyle = `rgba(255,240,220,${alpha * 0.55})`;
  ctx.lineWidth = 1.9;
  for (let i = 0; i < n; i++) {
    const off = (i % 2 === 0 ? 1 : -1) * (11 + (i >> 1) * 6);
    const nx = Math.cos(a + Math.PI / 2) * off;
    const ny = Math.sin(a + Math.PI / 2) * off;
    const len = 18 + (car.speed - 120) * 0.26 + i * 4;
    ctx.beginPath();
    ctx.moveTo(car.x + nx, car.y + ny);
    ctx.lineTo(car.x + nx + Math.cos(a) * len, car.y + ny + Math.sin(a) * len);
    ctx.stroke();
  }
}

function drawPlayerMarker(ctx, car, time) {
  const bob = Math.sin(time * 3.4) * 2.5;
  const y = car.y - 50 + bob;
  ctx.save();
  ctx.translate(car.x, y);
  ctx.beginPath();
  ctx.moveTo(0, 13);
  ctx.lineTo(-11, -9);
  ctx.lineTo(0, -3);
  ctx.lineTo(11, -9);
  ctx.closePath();
  ctx.fillStyle = '#ff5a4e';
  ctx.fill();
  ctx.strokeStyle = 'rgba(30,12,14,0.85)';
  ctx.lineWidth = 2.6;
  ctx.lineJoin = 'round';
  ctx.stroke();
  ctx.fillStyle = '#fff3e4';
  ctx.beginPath();
  ctx.arc(0, -1, 2.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export class Renderer {
  constructor(track) {
    this.track = track;
    const built = buildScenery(track);
    this.background = built.canvas;
    this.gantry = built.gantry;
  }

  draw(ctx, race, time) {
    ctx.drawImage(this.background, 0, 0, VIEW.w, VIEW.h);
    ctx.drawImage(race.skid.canvas, 0, 0, VIEW.w, VIEW.h);

    const order = race.cars.slice().sort((a, b) => a.y - b.y);
    for (const car of order) drawShadow(ctx, car);
    for (const car of order) drawStreaks(ctx, car);

    if (race.player && race.state !== 'title') {
      ctx.save();
      ctx.globalAlpha = 0.42 + Math.sin(time * 4) * 0.1;
      ctx.strokeStyle = COLOR.coral;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(race.player.x, race.player.y, 43, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 0.22;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(race.player.x, race.player.y, 47, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    for (const car of order) drawCarBody(ctx, car);
    if (race.player && race.state !== 'title' && race.state !== 'results') {
      drawPlayerMarker(ctx, race.player, time);
    }
    race.effects.draw(ctx);
    drawTunnelCeiling(ctx, this.track);
    drawVignette(ctx);
  }

  /** Warm the field for the countdown lights, read by the HUD. */
  lightsFor(race) {
    if (race.state === 'countdown') {
      const n = Math.max(0, Math.min(5, Math.ceil(race.countdown / 0.7)));
      return 5 - n;
    }
    if (race.state === 'racing' || race.state === 'finishing') return 5;
    return 0;
  }
}
