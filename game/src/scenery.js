// The painted world: sand, mesas, the arch, cacti, the grandstand, the gantry, the asphalt,
// its kerbs and markings, and the rock the tunnel runs through. Everything static lives on
// one offscreen canvas, drawn once, so the frame loop only composites it.

import { COLOR, DPR, VIEW } from './config.js';
import { makeRandom, lerp } from './util.js';

const FONT = '"Trebuchet MS", "Liberation Sans", "Segoe UI", system-ui, sans-serif';

function roadPolygon(ctx, track, widen = 0) {
  ctx.beginPath();
  for (let i = 0; i <= track.n; i++) {
    const idx = i % track.n;
    const nx = -Math.sin(track.ang[idx]);
    const ny = Math.cos(track.ang[idx]);
    const h = track.half[idx] + widen;
    const x = track.x[idx] + nx * h;
    const y = track.y[idx] + ny * h;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  for (let i = track.n; i >= 0; i--) {
    const idx = i % track.n;
    const nx = -Math.sin(track.ang[idx]);
    const ny = Math.cos(track.ang[idx]);
    const h = track.half[idx] + widen;
    ctx.lineTo(track.x[idx] - nx * h, track.y[idx] - ny * h);
  }
  ctx.closePath();
}

function drawMesa(ctx, x, y, r, rng, tone = 0) {
  const lobes = 7;
  const pts = [];
  for (let i = 0; i < lobes; i++) {
    const a = (i / lobes) * Math.PI * 2;
    const rr = r * (0.72 + rng() * 0.4);
    pts.push([x + Math.cos(a) * rr, y + Math.sin(a) * rr * 0.82]);
  }
  // long dusk shadow, cast down-right
  ctx.save();
  ctx.translate(10, 16);
  ctx.fillStyle = 'rgba(60,26,20,0.30)';
  ctx.beginPath();
  pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // the body, a couple of stepped terraces
  for (let step = 3; step >= 1; step--) {
    const k = 1 - step * 0.17;
    ctx.beginPath();
    pts.forEach((p, i) => {
      const px = x + (p[0] - x) * k;
      const py = y + (p[1] - y) * k;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.closePath();
    ctx.fillStyle = step === 3 ? COLOR.rockDark : step === 2 ? COLOR.rock : COLOR.rockLight;
    ctx.fill();
  }
  // cap rock lit by the low sun
  ctx.beginPath();
  pts.forEach((p, i) => {
    const px = x + (p[0] - x) * 0.32 + 3;
    const py = y + (p[1] - y) * 0.32 - 3;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  });
  ctx.closePath();
  ctx.fillStyle = tone > 0 ? '#d07348' : '#c26440';
  ctx.fill();

  // strata lines
  ctx.strokeStyle = 'rgba(90,40,30,0.35)';
  ctx.lineWidth = 1.6;
  for (let i = 1; i <= 3; i++) {
    const k = 0.36 + i * 0.16;
    ctx.beginPath();
    pts.forEach((p, j) => {
      const px = x + (p[0] - x) * k;
      const py = y + (p[1] - y) * k;
      if (j === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.stroke();
  }
}

function drawArch(ctx, x, y, w, h, rng) {
  // a mesa arch: two pillars and a span, seen from above as a rock ring with a sunlit hole
  ctx.save();
  ctx.translate(14, 20);
  ctx.fillStyle = 'rgba(58,24,18,0.32)';
  ctx.beginPath();
  ctx.ellipse(x, y, w * 0.62, h * 0.52, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.beginPath();
  ctx.ellipse(x, y, w * 0.62, h * 0.52, 0, 0, Math.PI * 2);
  ctx.fillStyle = COLOR.rock;
  ctx.fill();

  ctx.beginPath();
  ctx.ellipse(x, y - h * 0.06, w * 0.40, h * 0.32, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#d9a069';
  ctx.fill();
  ctx.strokeStyle = 'rgba(80,34,26,0.55)';
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.beginPath();
  ctx.ellipse(x - w * 0.22, y - h * 0.12, w * 0.20, h * 0.16, -0.2, 0, Math.PI * 2);
  ctx.fillStyle = '#d8825a';
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(x + w * 0.22, y - h * 0.12, w * 0.20, h * 0.16, 0.2, 0, Math.PI * 2);
  ctx.fillStyle = '#c26f4c';
  ctx.fill();

  for (let i = 0; i < 5; i++) {
    const a = rng() * Math.PI * 2;
    const rr = 0.5 + rng() * 0.16;
    ctx.beginPath();
    ctx.ellipse(x + Math.cos(a) * w * rr, y + Math.sin(a) * h * rr, 5 + rng() * 7, 3 + rng() * 4, a, 0, Math.PI * 2);
    ctx.fillStyle = rng() < 0.5 ? '#7e3a28' : '#a2503a';
    ctx.fill();
  }
}

function drawCactus(ctx, x, y, s, rng, angle = 0) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.fillStyle = 'rgba(50,24,18,0.28)';
  ctx.beginPath();
  ctx.ellipse(4 * s, 6 * s, 9 * s, 4 * s, 0.3, 0, Math.PI * 2);
  ctx.fill();
  const green = '#4a6b34';
  const lit = '#6f8f45';
  ctx.fillStyle = green;
  ctx.beginPath();
  ctx.roundRect(-3 * s, -14 * s, 6 * s, 28 * s, 3 * s);
  ctx.fill();
  ctx.fillStyle = lit;
  ctx.beginPath();
  ctx.roundRect(-2.2 * s, -13 * s, 2.4 * s, 26 * s, 1.2 * s);
  ctx.fill();
  const arms = rng() < 0.5 ? 2 : 1;
  ctx.fillStyle = green;
  ctx.beginPath();
  ctx.roundRect(-10 * s, -4 * s, 8 * s, 4 * s, 2 * s);
  ctx.roundRect(-10 * s, -12 * s, 4 * s, 10 * s, 2 * s);
  ctx.fill();
  if (arms === 2) {
    ctx.beginPath();
    ctx.roundRect(3 * s, 2 * s, 8 * s, 4 * s, 2 * s);
    ctx.roundRect(8 * s, -6 * s, 4 * s, 11 * s, 2 * s);
    ctx.fill();
  }
  ctx.restore();
}

function drawBoulder(ctx, x, y, r, rng) {
  ctx.fillStyle = 'rgba(52,24,18,0.26)';
  ctx.beginPath();
  ctx.ellipse(x + 4, y + 5, r * 1.05, r * 0.8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(x, y, r, r * 0.78, rng() * 3, 0, Math.PI * 2);
  ctx.fillStyle = '#8b6a52';
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(x - r * 0.2, y - r * 0.22, r * 0.6, r * 0.42, rng() * 3, 0, Math.PI * 2);
  ctx.fillStyle = '#a98567';
  ctx.fill();
}

function drawGrandstand(ctx, x, y, w, h) {
  // roof
  ctx.fillStyle = 'rgba(40,16,14,0.35)';
  ctx.fillRect(x + 8, y + 10, w, h);
  ctx.fillStyle = '#3b2430';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = '#4a2d3a';
  ctx.fillRect(x + 4, y + 4, w - 8, h - 8);
  // crowd rows
  const cols = Math.floor(w / 11);
  const rows = 3;
  const rng = makeRandom(11);
  const shirts = ['#e8d6c0', '#d95c4a', '#3f8f86', '#e0b74a', '#c8c8cc', '#8f5a9e'];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const cx = x + 8 + c * 11;
      const cy = y + 10 + r * 9;
      ctx.fillStyle = shirts[Math.floor(rng() * shirts.length)];
      ctx.beginPath();
      ctx.arc(cx, cy, 2.6, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // roof edge highlight and banner
  ctx.fillStyle = '#6b4053';
  ctx.fillRect(x, y, w, 3);
  ctx.fillStyle = '#e8c15a';
  ctx.fillRect(x + w * 0.18, y - 7, w * 0.64, 7);
  ctx.fillStyle = '#2a1418';
  ctx.font = `bold 7px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('KESTREL RUN', x + w / 2, y - 3.4);
}

function drawGantry(ctx, track) {
  const x = track.start.x;
  const y = track.start.y;
  const p = track.nearest(x, y);
  const half = p.half + 14;
  const top = y - half;
  const bottom = y + half;

  // the beam spans the road
  ctx.fillStyle = 'rgba(30,12,10,0.35)';
  ctx.fillRect(x - 6 + 9, top + 12, 12, bottom - top);
  ctx.fillStyle = '#2b1b22';
  ctx.fillRect(x - 6, top, 12, bottom - top);
  ctx.fillStyle = '#d8362b';
  for (let yy = top; yy < bottom; yy += 16) ctx.fillRect(x - 6, yy, 12, 8);

  // pylons
  ctx.fillStyle = '#241520';
  ctx.fillRect(x - 9, top - 6, 18, 12);
  ctx.fillRect(x - 9, bottom - 6, 18, 12);

  // the banner hangs above the road, parallel to it
  const bx = x - 116;
  const by = top - 48;
  ctx.fillStyle = 'rgba(30,12,10,0.4)';
  ctx.fillRect(bx + 6, by + 8, 232, 40);
  ctx.fillStyle = '#8f1f1c';
  ctx.fillRect(bx, by, 232, 40);
  ctx.fillStyle = '#c9302a';
  ctx.fillRect(bx + 2, by + 2, 228, 36);
  ctx.strokeStyle = '#f2d9a4';
  ctx.lineWidth = 2;
  ctx.strokeRect(bx + 2, by + 2, 228, 36);
  ctx.fillStyle = '#fff1d6';
  ctx.font = `bold 22px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('K E S T R E L   R U N', bx + 116, by + 20);

  // start lights, five of them
  for (let i = 0; i < 5; i++) {
    const ly = by + 44;
    ctx.beginPath();
    ctx.arc(bx + 46 + i * 35, ly + 4, 4.5, 0, Math.PI * 2);
    ctx.fillStyle = '#3a2028';
    ctx.fill();
    ctx.strokeStyle = '#120a0e';
    ctx.stroke();
  }
  return { lights: { x0: bx + 46, x1: bx + 46 + 4 * 35, y: by + 48 } };
}

function drawSign(ctx, sign) {
  ctx.save();
  ctx.translate(sign.x, sign.y);
  let angle = sign.angle;
  // keep the text upright enough to read from above
  if (Math.cos(angle) < 0) angle += Math.PI;
  if (Math.abs(angle) > Math.PI / 2) angle -= Math.PI;
  ctx.rotate(angle);
  const w = Math.max(sign.text.length * 8.8 + 20, 84);
  const h = 30;
  ctx.fillStyle = 'rgba(40,18,14,0.4)';
  ctx.fillRect(-w / 2 + 4, -h / 2 + 5, w, h);
  ctx.fillStyle = '#f4e8d2';
  ctx.fillRect(-w / 2, -h / 2, w, h);
  ctx.fillStyle = '#2a1a18';
  ctx.fillRect(-w / 2, -h / 2, w, 4);
  ctx.fillStyle = '#7e2f22';
  ctx.font = `bold 13px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(sign.text, 0, -2);
  ctx.fillStyle = '#6b5a4c';
  ctx.font = `8px ${FONT}`;
  ctx.fillText(sign.sub, 0, 10);
  ctx.restore();
}

function drawSand(ctx, rng) {
  const g = ctx.createLinearGradient(0, 0, 0, 720);
  g.addColorStop(0, '#8a4a30');
  g.addColorStop(0.16, '#b06a3c');
  g.addColorStop(0.5, '#d09055');
  g.addColorStop(0.86, '#c07b43');
  g.addColorStop(1, '#8e4f31');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 1280, 720);

  // grain
  for (let i = 0; i < 5200; i++) {
    const x = rng() * 1280;
    const y = rng() * 720;
    const a = 0.04 + rng() * 0.07;
    ctx.fillStyle = rng() < 0.5 ? `rgba(255,224,176,${a})` : `rgba(90,42,26,${a})`;
    ctx.fillRect(x, y, 1 + rng() * 2, 1 + rng() * 2);
  }

  // wind streaks
  ctx.lineWidth = 1.2;
  for (let i = 0; i < 260; i++) {
    const x = rng() * 1280;
    const y = rng() * 720;
    const len = 20 + rng() * 90;
    ctx.strokeStyle = rng() < 0.5 ? 'rgba(255,222,170,0.10)' : 'rgba(96,44,26,0.10)';
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + len * 0.5, y - 4 - rng() * 6, x + len, y + 2);
    ctx.stroke();
  }

  // dry scrub patches
  for (let i = 0; i < 90; i++) {
    const x = rng() * 1280;
    const y = rng() * 720;
    ctx.fillStyle = 'rgba(120,96,52,0.16)';
    ctx.beginPath();
    ctx.ellipse(x, y, 4 + rng() * 14, 3 + rng() * 8, rng() * 3, 0, Math.PI * 2);
    ctx.fill();
  }
}

function clearOfTrack(track, x, y, pad) {
  const n = track.nearest(x, y);
  return Math.abs(n.lat) > n.half + pad;
}

export function buildScenery(track, seed = 7) {
  const canvas = document.createElement('canvas');
  canvas.width = VIEW.w * DPR;
  canvas.height = VIEW.h * DPR;
  const ctx = canvas.getContext('2d');
  ctx.scale(DPR, DPR);
  const rng = makeRandom(seed);

  drawSand(ctx, rng);

  // mesas on the outside of the circuit, placed by hand for the frame
  drawMesa(ctx, 54, 96, 66, rng);
  drawMesa(ctx, 1244, 168, 56, rng);
  drawMesa(ctx, 1236, 646, 58, rng);
  drawMesa(ctx, 56, 660, 64, rng);
  drawMesa(ctx, 700, 364, 64, rng, 1);
  drawMesa(ctx, 392, 332, 42, rng);
  drawMesa(ctx, 886, 300, 30, rng);
  drawMesa(ctx, 470, 690, 46, rng, 1);
  drawMesa(ctx, 948, 700, 44, rng);

  drawArch(ctx, 1116, 602, 104, 72, rng);
  drawArch(ctx, 108, 210, 58, 40, rng);

  // cacti and boulders scattered off the asphalt
  for (let i = 0; i < 46; i++) {
    const x = 40 + rng() * 1200;
    const y = 40 + rng() * 640;
    if (!clearOfTrack(track, x, y, 34)) continue;
    drawCactus(ctx, x, y, 0.85 + rng() * 0.7, rng, (rng() - 0.5) * 0.4);
  }
  for (let i = 0; i < 70; i++) {
    const x = 30 + rng() * 1220;
    const y = 30 + rng() * 660;
    if (!clearOfTrack(track, x, y, 26)) continue;
    drawBoulder(ctx, x, y, 4 + rng() * 11, rng);
  }

  drawGrandstand(ctx, 596, 260, 264, 40);
  const gantry = drawGantry(ctx, track);

  // --- the racing surface -------------------------------------------------------------
  ctx.save();
  ctx.translate(8, 12);
  roadPolygon(ctx, track);
  ctx.fillStyle = 'rgba(58,24,18,0.34)';
  ctx.fill();
  ctx.restore();

  roadPolygon(ctx, track);
  ctx.fillStyle = COLOR.asphalt;
  ctx.fill();

  // the asphalt falls away into shadow at the kerb, which gives the surface depth
  ctx.save();
  roadPolygon(ctx, track);
  ctx.clip();
  ctx.lineWidth = 26;
  ctx.strokeStyle = 'rgba(10,6,10,0.34)';
  roadPolygon(ctx, track);
  ctx.stroke();
  ctx.restore();

  // worn racing groove
  ctx.save();
  roadPolygon(ctx, track, -0.42);
  ctx.globalAlpha = 0.5;
  ctx.fillStyle = COLOR.asphaltWorn;
  ctx.fill();
  ctx.restore();

  // asphalt grain
  ctx.save();
  roadPolygon(ctx, track);
  ctx.clip();
  for (let i = 0; i < 2600; i++) {
    const x = rng() * 1280;
    const y = rng() * 720;
    ctx.fillStyle = rng() < 0.5 ? 'rgba(255,230,210,0.030)' : 'rgba(0,0,0,0.045)';
    ctx.fillRect(x, y, 1 + rng() * 2, 1 + rng() * 2);
  }
  ctx.restore();

  // white edge line, then kerbs through the corners
  ctx.lineWidth = 2.4;
  ctx.strokeStyle = 'rgba(216,208,192,0.5)';
  roadPolygon(ctx, track);
  ctx.stroke();

  for (const side of [1, -1]) {
    for (let i = 0; i < track.n; i++) {
      const k = Math.abs(track.k[i]);
      if (k < 0.0038) continue;
      const j = (i + 1) % track.n;
      const nx = -Math.sin(track.ang[i]) * side;
      const ny = Math.cos(track.ang[i]) * side;
      const nx2 = -Math.sin(track.ang[j]) * side;
      const ny2 = Math.cos(track.ang[j]) * side;
      const inner = track.half[i] - 13;
      const outer = track.half[i] + 1;
      const inner2 = track.half[j] - 13;
      const outer2 = track.half[j] + 1;
      const band = Math.floor((i * track.step) / 17) % 2;
      ctx.fillStyle = band ? COLOR.kerbRed : COLOR.kerbWhite;
      ctx.beginPath();
      ctx.moveTo(track.x[i] + nx * inner, track.y[i] + ny * inner);
      ctx.lineTo(track.x[i] + nx * outer, track.y[i] + ny * outer);
      ctx.lineTo(track.x[j] + nx2 * outer2, track.y[j] + ny2 * outer2);
      ctx.lineTo(track.x[j] + nx2 * inner2, track.y[j] + ny2 * inner2);
      ctx.closePath();
      ctx.fill();
    }
  }

  // the start/finish checker, two rows of squares across the road
  const sp = track.at(0);
  const half = track.half[0];
  ctx.save();
  ctx.translate(sp.x, sp.y);
  ctx.rotate(sp.angle);
  const cell = 11;
  for (let row = 0; row < 2; row++) {
    for (let c = -Math.ceil(half / cell); c <= Math.ceil(half / cell); c++) {
      if ((c + row) % 2 === 0) continue;
      ctx.fillStyle = '#ede6da';
      ctx.fillRect(-cell + row * cell, c * cell, cell, cell);
      ctx.fillStyle = '#1b1216';
      ctx.fillRect(row * cell, c * cell, cell, cell);
    }
  }
  ctx.restore();

  // "KESTREL RUN" painted on the start straight
  ctx.save();
  ctx.translate(track.start.x + 336, track.start.y);
  ctx.rotate(track.start.angle);
  ctx.fillStyle = 'rgba(238,230,214,0.40)';
  ctx.font = `bold 28px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('K E S T R E L   R U N', 0, 0);
  ctx.restore();

  // lane pips along the outside of the final corner
  for (let i = 0; i < track.n; i += 9) {
    const a = track.ang[i];
    const nx = -Math.sin(a);
    const ny = Math.cos(a);
    const h = track.half[i] + 7;
    ctx.fillStyle = 'rgba(238,230,214,0.35)';
    ctx.beginPath();
    ctx.arc(track.x[i] + nx * h, track.y[i] + ny * h, 1.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(track.x[i] - nx * h, track.y[i] - ny * h, 1.8, 0, Math.PI * 2);
    ctx.fill();
  }

  // --- the tunnel ---------------------------------------------------------------------
  const mid = track.at((track.tunnel.s0 + track.tunnel.s1) / 2);
  const tlen = Math.abs(track.tunnel.s1 - track.tunnel.s0);
  ctx.save();
  ctx.translate(mid.x, mid.y);
  ctx.rotate(mid.angle);
  // rock above and below the road
  for (const dir of [-1, 1]) {
    ctx.beginPath();
    const y0 = dir * (mid.half + 1);
    const y1 = dir * (mid.half + 58);
    ctx.moveTo(-tlen / 2 - 26, y0);
    ctx.lineTo(-tlen / 2 - 18, y1 * 1.0);
    ctx.lineTo(-tlen / 2 + 6, y1 * 1.14);
    ctx.lineTo(-tlen / 2 + 44, y1 * 0.96);
    ctx.lineTo(tlen / 2 - 6, y1 * 1.12);
    ctx.lineTo(tlen / 2 + 20, y1 * 0.98);
    ctx.lineTo(tlen / 2 + 26, y0);
    ctx.closePath();
    ctx.fillStyle = dir < 0 ? COLOR.rock : '#7b3727';
    ctx.fill();
    ctx.strokeStyle = 'rgba(70,28,20,0.6)';
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  // the mouth: a stone rim and a dark band across the road at each end
  for (const dx of [-tlen / 2, tlen / 2]) {
    ctx.fillStyle = '#a8553a';
    ctx.fillRect(dx - 7, -mid.half - 7, 14, mid.half * 2 + 14);
    ctx.fillStyle = '#c26b46';
    ctx.fillRect(dx - 7, -mid.half - 7, 3, mid.half * 2 + 14);
    ctx.fillStyle = 'rgba(22,14,18,0.62)';
    ctx.fillRect(dx - 2, -mid.half, 4, mid.half * 2);
  }
  ctx.restore();

  // signs last, so they sit on top of everything
  for (const sign of track.signs()) drawSign(ctx, sign);

  return { canvas, gantry };
}

/** Dark ceiling over the cars inside the tunnel; drawn live so the field passes under it. */
export function drawTunnelCeiling(ctx, track) {
  const t0 = track.tunnel.s0;
  const t1 = track.tunnel.s1;
  const mid = track.at((t0 + t1) / 2);
  const len = Math.abs(t1 - t0);
  ctx.save();
  ctx.translate(mid.x, mid.y);
  ctx.rotate(mid.angle);
  const g = ctx.createLinearGradient(0, -mid.half, 0, mid.half);
  g.addColorStop(0, 'rgba(16,10,14,0.46)');
  g.addColorStop(0.5, 'rgba(16,10,14,0.24)');
  g.addColorStop(1, 'rgba(16,10,14,0.46)');
  ctx.fillStyle = g;
  ctx.fillRect(-len / 2, -mid.half, len, mid.half * 2);
  // ceiling lamps
  for (let i = -2; i <= 2; i++) {
    ctx.fillStyle = 'rgba(255,214,140,0.5)';
    ctx.beginPath();
    ctx.arc(i * (len / 6), -mid.half * 0.45, 2.4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export function drawVignette(ctx) {
  const g = ctx.createRadialGradient(640, 360, 260, 640, 360, 760);
  g.addColorStop(0, 'rgba(0,0,0,0)');
  g.addColorStop(0.62, 'rgba(28,8,16,0.10)');
  g.addColorStop(1, 'rgba(20,5,12,0.52)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 1280, 720);
}

export { drawCactus, drawMesa, FONT, lerp };
