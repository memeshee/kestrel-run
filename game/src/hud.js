// The broadcast overlay: lap, position, speed, lap clock, nitro, the centre banners, the
// title card, the pause card and the results table. Kept in the top and bottom bands so it
// never covers the circuit.

import { COLOR, RACE } from './config.js';
import { clamp, formatSplit, formatTime, roundRect } from './util.js';

const FONT = '"Trebuchet MS", "Liberation Sans", "Segoe UI", system-ui, sans-serif';
const NUM = '"DejaVu Sans Mono", "Liberation Mono", "SF Mono", Consolas, monospace';

function panel(ctx, x, y, w, h, r = 8, fill = 'rgba(18,10,16,0.72)') {
  roundRect(ctx, x, y, w, h, r);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,176,120,0.20)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

function label(ctx, text, x, y, size = 12, color = 'rgba(255,214,184,0.72)', align = 'left') {
  ctx.fillStyle = color;
  ctx.font = `bold ${size}px ${FONT}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(text, x, y);
}

function rankSuffix(n) {
  return n === 1 ? 'ST' : n === 2 ? 'ND' : n === 3 ? 'RD' : 'TH';
}

function drawLights(ctx, race, gantry) {
  if (!gantry) return;
  const on = race.state === 'countdown' ? clamp(5 - Math.ceil(race.countdown / 0.62), 0, 5) : race.state === 'title' ? 0 : 5;
  for (let i = 0; i < 5; i++) {
    const x = gantry.x0 + i * 35;
    const lit = i < on;
    ctx.beginPath();
    ctx.arc(x, gantry.y, 5.2, 0, Math.PI * 2);
    ctx.fillStyle = lit ? (on >= 5 ? '#4fe36b' : '#ff3b2f') : '#2b1a20';
    ctx.fill();
    if (lit) {
      ctx.shadowColor = on >= 5 ? '#4fe36b' : '#ff3b2f';
      ctx.shadowBlur = 12;
      ctx.fill();
      ctx.shadowBlur = 0;
    }
  }
}

export function drawHud(ctx, race, time, gantry) {
  const player = race.player;
  const pos = race.playerPosition();

  // top band
  const grad = ctx.createLinearGradient(0, 0, 0, 104);
  grad.addColorStop(0, 'rgba(16,8,14,0.88)');
  grad.addColorStop(0.72, 'rgba(16,8,14,0.55)');
  grad.addColorStop(1, 'rgba(16,8,14,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1280, 104);
  ctx.fillStyle = 'rgba(255,150,90,0.28)';
  ctx.fillRect(0, 100, 1280, 1.5);

  // LAP
  panel(ctx, 24, 16, 208, 72);
  label(ctx, 'LAP', 40, 40, 13, 'rgba(255,198,150,0.8)');
  ctx.fillStyle = '#fff6ea';
  ctx.font = `bold 40px ${NUM}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(`${Math.min(player.lap, RACE.laps)}/${RACE.laps}`, 40, 78);
  if (player.lap >= RACE.laps && !player.finished) {
    ctx.fillStyle = COLOR.sun;
    ctx.font = `bold 11px ${FONT}`;
    ctx.fillText('FINAL LAP', 140, 40);
  }

  // POSITION
  panel(ctx, 540, 12, 200, 80);
  label(ctx, 'POS', 620, 34, 13, 'rgba(255,198,150,0.8)', 'center');
  ctx.fillStyle = pos === 1 ? COLOR.sun : '#fff6ea';
  ctx.font = `bold 48px ${NUM}`;
  ctx.textAlign = 'center';
  ctx.fillText(`${pos}`, 612, 78);
  ctx.font = `bold 20px ${FONT}`;
  ctx.fillStyle = 'rgba(255,246,234,0.6)';
  ctx.fillText(`/${race.cars.length}`, 660, 76);

  // SPEED
  panel(ctx, 1040, 12, 216, 84);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#fff6ea';
  ctx.font = `bold 54px ${NUM}`;
  ctx.fillText(`${Math.round(player.kmh)}`, 1216, 62);
  ctx.fillStyle = 'rgba(255,198,150,0.85)';
  ctx.font = `bold 15px ${FONT}`;
  ctx.fillText('KM/H', 1216, 84);
  label(ctx, 'SPEED', 1060, 34, 11, 'rgba(255,198,150,0.7)');
  if (player.nitroOn) {
    ctx.fillStyle = COLOR.nitro;
    ctx.font = `bold 12px ${FONT}`;
    ctx.fillText('NITRO', 1060, 86);
  }

  // bottom-left: lap clock
  panel(ctx, 24, 630, 250, 68);
  label(ctx, 'LAP TIME', 40, 652, 11, 'rgba(255,198,150,0.75)');
  ctx.fillStyle = '#fff6ea';
  ctx.font = `bold 26px ${NUM}`;
  ctx.textAlign = 'left';
  ctx.fillText(formatTime(race.raceTime - player.lapStart), 40, 684);
  label(ctx, 'BEST', 168, 652, 11, 'rgba(255,198,150,0.75)');
  ctx.fillStyle = player.bestLap ? COLOR.sun : 'rgba(255,246,234,0.5)';
  ctx.font = `bold 16px ${NUM}`;
  ctx.fillText(player.bestLap ? formatTime(player.bestLap) : '--:--.---', 168, 684);

  // bottom-right: nitro bottle
  panel(ctx, 986, 630, 270, 68);
  const bx = 1002;
  const by = 664;
  const bw = 238;
  const bh = 18;
  roundRect(ctx, bx, by, bw, bh, 5);
  ctx.fillStyle = 'rgba(255,255,255,0.10)';
  ctx.fill();
  const fill = clamp(player.nitro, 0, 1);
  if (fill > 0.005) {
    const g = ctx.createLinearGradient(bx, 0, bx + bw, 0);
    g.addColorStop(0, '#1f8fb0');
    g.addColorStop(0.6, COLOR.nitro);
    g.addColorStop(1, '#b8f6ff');
    roundRect(ctx, bx, by, Math.max(6, bw * fill), bh, 5);
    ctx.fillStyle = g;
    ctx.fill();
  }
  roundRect(ctx, bx, by, bw, bh, 5);
  ctx.strokeStyle = 'rgba(120,230,255,0.45)';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  for (let i = 1; i < 4; i++) {
    ctx.fillStyle = 'rgba(10,26,32,0.45)';
    ctx.fillRect(bx + (bw / 4) * i, by + 1, 1.5, bh - 2);
  }
  label(ctx, 'NITRO', 1002, 650, 11, 'rgba(150,235,255,0.85)');
  label(ctx, player.nitro > 0.99 ? 'FULL' : 'SHIFT', 1240, 650, 11, 'rgba(150,235,255,0.85)', 'right');

  drawLights(ctx, race, gantry);

  if (player.wrongWay > 0.8) {
    ctx.fillStyle = 'rgba(200,30,20,0.85)';
    panel(ctx, 500, 300, 280, 54, 8, 'rgba(120,16,12,0.85)');
    ctx.fillStyle = '#fff2e0';
    ctx.font = `bold 26px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('WRONG WAY', 640, 336);
  }
}

export function drawCountdown(ctx, race, time) {
  if (!race || race.state !== 'countdown') return;
  const n = Math.ceil(race.countdown - 0.6);
  if (n < 1 || n > 3) return;
  const frac = 1 - ((race.countdown - 0.6) % 1);
  const scale = 1.42 - Math.min(1, frac * 4.5) * 0.42;
  ctx.save();
  ctx.translate(640, 296);
  ctx.scale(scale, scale);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `bold 156px ${FONT}`;
  ctx.lineWidth = 16;
  ctx.strokeStyle = 'rgba(18,8,14,0.82)';
  ctx.strokeText(String(n), 0, 0);
  const g = ctx.createLinearGradient(0, -74, 0, 74);
  g.addColorStop(0, '#fff2d8');
  g.addColorStop(0.6, '#ff9d5c');
  g.addColorStop(1, '#ff5a4e');
  ctx.fillStyle = g;
  ctx.fillText(String(n), 0, 0);
  ctx.restore();

  ctx.save();
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(255,232,206,0.9)';
  ctx.font = `bold 19px ${FONT}`;
  ctx.fillText('HOLD THE REVS', 640, 396);
  ctx.restore();
}

export function drawBanner(ctx, race, time) {
  if (!race.banner) return;
  const b = race.banner;
  const t = clamp(race.bannerTime, 0, 3);
  const pop = clamp((1.2 - Math.min(1.2, t)) * 3.2, 0, 1);
  const scale = 0.86 + pop * 0.14;
  const big = b.text.length > 9 ? 54 : 78;
  ctx.save();
  ctx.translate(640, 330);
  ctx.scale(scale, scale);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `bold ${big}px ${FONT}`;
  const w = ctx.measureText(b.text).width + 84;
  roundRect(ctx, -w / 2, -big * 0.72, w, big * 1.44, 10);
  ctx.fillStyle = 'rgba(16,8,14,0.78)';
  ctx.fill();
  ctx.strokeStyle = b.accent ? 'rgba(255,207,63,0.85)' : 'rgba(255,120,80,0.7)';
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.fillStyle = b.accent ? COLOR.sun : '#fff3e4';
  ctx.shadowColor = b.accent ? 'rgba(255,207,63,0.65)' : 'rgba(255,110,70,0.6)';
  ctx.shadowBlur = 22;
  ctx.fillText(b.text, 0, 0);
  ctx.restore();
}

export function drawTitle(ctx, race, time) {
  ctx.fillStyle = 'rgba(18,8,14,0.62)';
  ctx.fillRect(0, 0, 1280, 720);
  const g = ctx.createLinearGradient(0, 150, 0, 420);
  g.addColorStop(0, 'rgba(255,150,90,0.0)');
  g.addColorStop(0.5, 'rgba(255,140,80,0.14)');
  g.addColorStop(1, 'rgba(255,150,90,0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 150, 1280, 280);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `bold 104px ${FONT}`;
  ctx.lineWidth = 10;
  ctx.strokeStyle = 'rgba(24,10,14,0.85)';
  ctx.strokeText('KESTREL RUN', 640, 250);
  const grad = ctx.createLinearGradient(0, 200, 0, 300);
  grad.addColorStop(0, '#ffe6b8');
  grad.addColorStop(0.55, '#ff9d5c');
  grad.addColorStop(1, '#ff5a4e');
  ctx.fillStyle = grad;
  ctx.fillText('KESTREL RUN', 640, 250);

  ctx.font = `bold 22px ${FONT}`;
  ctx.fillStyle = 'rgba(255,220,180,0.92)';
  ctx.fillText('S U N S E T   C A N Y O N   C I R C U I T', 640, 318);

  ctx.font = `16px ${FONT}`;
  ctx.fillStyle = 'rgba(255,236,214,0.78)';
  ctx.fillText('Four cars · three laps · one mesa arch that bites back', 640, 356);

  // controls
  const controls = [
    ['W / ↑', 'throttle'],
    ['S / ↓', 'brake'],
    ['A D / ← →', 'steer'],
    ['SPACE', 'handbrake drift'],
    ['SHIFT', 'nitro'],
    ['P / ESC', 'pause'],
  ];
  ctx.font = `bold 15px ${FONT}`;
  controls.forEach((row, i) => {
    const x = 330 + (i % 3) * 220;
    const y = 424 + Math.floor(i / 3) * 34;
    ctx.textAlign = 'right';
    ctx.fillStyle = '#ffcf3f';
    ctx.fillText(row[0], x + 74, y);
    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(255,240,224,0.86)';
    ctx.fillText(row[1], x + 86, y);
  });

  const pulse = 0.55 + Math.sin(time * 3.4) * 0.45;
  ctx.textAlign = 'center';
  ctx.font = `bold 30px ${FONT}`;
  ctx.fillStyle = `rgba(255,246,232,${0.45 + pulse * 0.55})`;
  ctx.fillText('PRESS  ENTER  TO  RACE', 640, 556);

  ctx.font = `13px ${FONT}`;
  ctx.fillStyle = 'rgba(255,220,190,0.5)';
  ctx.fillText('BRAKE EARLY · GET ON THE POWER EARLY · THE ARCH REWARDS PATIENCE', 640, 626);

  ctx.textAlign = 'left';
}

export function drawPause(ctx) {
  ctx.fillStyle = 'rgba(12,6,12,0.68)';
  ctx.fillRect(0, 0, 1280, 720);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#fff3e4';
  ctx.font = `bold 72px ${FONT}`;
  ctx.fillText('PAUSED', 640, 330);
  ctx.font = `bold 22px ${FONT}`;
  ctx.fillStyle = 'rgba(255,214,180,0.8)';
  ctx.fillText('P or ESC to resume · R to restart', 640, 396);
  ctx.textAlign = 'left';
}

export function drawResults(ctx, race, time) {
  const rows = race.results || [];
  ctx.fillStyle = 'rgba(14,7,12,0.78)';
  ctx.fillRect(0, 0, 1280, 720);
  const x = 222;
  const y = 132;
  const w = 836;
  const h = 460;
  roundRect(ctx, x, y, w, h, 14);
  ctx.fillStyle = 'rgba(24,12,20,0.94)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,170,110,0.45)';
  ctx.lineWidth = 2;
  ctx.stroke();

  // header band
  roundRect(ctx, x + 2, y + 2, w - 4, 74, 12);
  ctx.fillStyle = 'rgba(150,36,30,0.55)';
  ctx.fill();
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#fff3e4';
  ctx.font = `bold 40px ${FONT}`;
  ctx.fillText('RACE RESULTS', x + 32, y + 52);
  ctx.textAlign = 'right';
  ctx.fillStyle = 'rgba(255,220,180,0.8)';
  ctx.font = `bold 15px ${FONT}`;
  ctx.fillText('KESTREL RUN  ·  SUNSET CANYON  ·  3 LAPS', x + w - 32, y + 34);
  ctx.fillStyle = '#ffcf3f';
  ctx.font = `bold 15px ${FONT}`;
  ctx.fillText(race.player.finished && rows[0] && rows[0].isPlayer ? 'WINNER' : 'RACE COMPLETE', x + w - 32, y + 56);

  const cols = [x + 40, x + 132, x + 592, x + 704, x + 800];
  const headY = y + 108;
  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(255,206,164,0.78)';
  ctx.font = `bold 13px ${FONT}`;
  ctx.fillText('POS', cols[0], headY);
  ctx.fillText('DRIVER', cols[1], headY);
  ctx.textAlign = 'right';
  ctx.fillText('TOTAL TIME', cols[2], headY);
  ctx.fillText('BEST LAP', cols[3], headY);
  ctx.fillText('GAP', cols[4], headY);
  ctx.fillStyle = 'rgba(255,170,110,0.22)';
  ctx.fillRect(x + 32, headY + 10, w - 64, 1.5);

  rows.forEach((row, i) => {
    const ry = y + 150 + i * 66;
    if (row.isPlayer) {
      roundRect(ctx, x + 26, ry - 6, w - 52, 56, 8);
      ctx.fillStyle = 'rgba(255,90,78,0.20)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,120,90,0.55)';
      ctx.lineWidth = 1.4;
      ctx.stroke();
    }
    const medal = ['#ffd76a', '#d9dde6', '#d79a63', 'rgba(255,240,220,0.5)'][i] || 'rgba(255,240,220,0.5)';
    ctx.textAlign = 'left';
    ctx.fillStyle = medal;
    ctx.font = `bold 30px ${NUM}`;
    ctx.fillText(`${row.position}`, cols[0], ry + 36);
    ctx.font = `bold 13px ${FONT}`;
    ctx.fillText(rankSuffix(row.position), cols[0] + 22, ry + 34);

    ctx.fillStyle = row.color;
    ctx.fillRect(cols[1], ry + 10, 8, 30);
    ctx.fillStyle = '#fff6ea';
    ctx.font = `bold 24px ${FONT}`;
    ctx.fillText(row.name, cols[1] + 20, ry + 34);

    ctx.textAlign = 'right';
    ctx.fillStyle = row.isPlayer ? '#ffe3d2' : 'rgba(255,240,226,0.9)';
    ctx.font = `bold 21px ${NUM}`;
    ctx.fillText(formatTime(row.total), cols[2], ry + 34);

    ctx.fillStyle = 'rgba(255,236,214,0.82)';
    ctx.font = `bold 18px ${NUM}`;
    ctx.fillText(row.best ? formatSplit(row.best) : '--.--', cols[3], ry + 34);

    ctx.fillStyle = 'rgba(255,236,214,0.7)';
    ctx.font = `bold 17px ${NUM}`;
    ctx.fillText(row.position === 1 ? '—' : `+${row.gap.toFixed(2)}`, cols[4], ry + 34);
  });

  const pulse = 0.55 + Math.sin(time * 3.2) * 0.45;
  ctx.textAlign = 'center';
  ctx.fillStyle = `rgba(255,240,224,${0.45 + pulse * 0.5})`;
  ctx.font = `bold 20px ${FONT}`;
  ctx.fillText('PRESS  R  TO  RACE  AGAIN', 640, y + h - 26);
  ctx.textAlign = 'left';
}
