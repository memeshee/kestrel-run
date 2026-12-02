// The circuit itself: a closed Catmull-Rom loop resampled at a constant spacing, with the
// queries the rest of the game needs — nearest point, signed lateral offset, a racing line
// and a corner speed profile. One job: geometry.

import { TRACK_POINTS, METERS_PER_PX, fromLayout } from './config.js';

const SPACING = 3;          // px between centreline samples
const COARSE = 4;           // stride of the first pass in nearest()

function crPoint(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return 0.5 * (
    2 * p1 +
    (-p0 + p2) * t +
    (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 +
    (-p0 + 3 * p1 - 3 * p2 + p3) * t3
  );
}

export class Track {
  constructor(points = TRACK_POINTS) {
    const n = points.length;
    const raw = [];
    for (let i = 0; i < n; i++) {
      const p0 = points[(i - 1 + n) % n];
      const p1 = points[i];
      const p2 = points[(i + 1) % n];
      const p3 = points[(i + 2) % n];
      for (let k = 0; k < 24; k++) {
        const t = k / 24;
        raw.push({
          x: crPoint(p0[0], p1[0], p2[0], p3[0], t),
          y: crPoint(p0[1], p1[1], p2[1], p3[1], t),
          w: crPoint(p0[2], p1[2], p2[2], p3[2], t),
        });
      }
    }

    // arc length of the raw polyline, then a uniform resample
    const cum = [0];
    for (let i = 1; i <= raw.length; i++) {
      const a = raw[i - 1];
      const b = raw[i % raw.length];
      cum.push(cum[i - 1] + Math.hypot(b.x - a.x, b.y - a.y));
    }
    const total = cum[cum.length - 1];
    const count = Math.round(total / SPACING);
    const step = total / count;

    const xs = new Float32Array(count);
    const ys = new Float32Array(count);
    const ws = new Float32Array(count);
    let cursor = 0;
    for (let i = 0; i < count; i++) {
      const target = i * step;
      while (cursor < cum.length - 2 && cum[cursor + 1] < target) cursor++;
      const seg = cum[cursor + 1] - cum[cursor] || 1;
      const f = (target - cum[cursor]) / seg;
      const a = raw[cursor];
      const b = raw[(cursor + 1) % raw.length];
      xs[i] = a.x + (b.x - a.x) * f;
      ys[i] = a.y + (b.y - a.y) * f;
      ws[i] = a.w + (b.w - a.w) * f;
    }

    // rotate the ring so sample 0 sits on the start/finish line
    const [startX, startY] = this.findStart();
    let startIdx = 0;
    let best = Infinity;
    for (let i = 0; i < count; i++) {
      const d = (xs[i] - startX) ** 2 + (ys[i] - startY) ** 2;
      if (d < best) { best = d; startIdx = i; }
    }
    const rot = (arr) => {
      const out = new Float32Array(count);
      for (let i = 0; i < count; i++) out[i] = arr[(i + startIdx) % count];
      return out;
    };

    this.n = count;
    this.step = step;
    this.length = count * step;
    this.x = rot(xs);
    this.y = rot(ys);
    this.w = rot(ws);

    // tangent angles and signed curvature (positive = turning right on screen)
    const ang = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      const a = (i - 1 + count) % count;
      const b = (i + 1) % count;
      ang[i] = Math.atan2(this.y[b] - this.y[a], this.x[b] - this.x[a]);
    }
    const kRaw = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      const a = (i - 1 + count) % count;
      let d = ang[i] - ang[a];
      while (d > Math.PI) d -= Math.PI * 2;
      while (d < -Math.PI) d += Math.PI * 2;
      kRaw[i] = d / step;
    }
    const k = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      let sum = 0;
      for (let o = -4; o <= 4; o++) sum += kRaw[(i + o + count) % count];
      k[i] = sum / 9;
    }

    this.ang = ang;
    this.k = k;
    this.half = new Float32Array(count);
    for (let i = 0; i < count; i++) this.half[i] = this.w[i] * 0.5;
    this.width = this.w;

    // racing line: hug the inside of the bend, smoothed so it sweeps wide at entry and exit
    const offRaw = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      offRaw[i] = Math.max(-1, Math.min(1, k[i] * 150)) * this.half[i] * 0.52;
    }
    const off = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      let sum = 0;
      let wsum = 0;
      for (let o = -14; o <= 14; o++) {
        const wgt = 1 - Math.abs(o) / 15;
        sum += offRaw[(i + o + count) % count] * wgt;
        wsum += wgt;
      }
      off[i] = sum / wsum;
    }
    this.lineOffset = off;
    this.lx = new Float32Array(count);
    this.ly = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      const nx = -Math.sin(ang[i]);
      const ny = Math.cos(ang[i]);
      this.lx[i] = this.x[i] + nx * off[i];
      this.ly[i] = this.y[i] + ny * off[i];
    }

    // corner speed profile: lateral grip limits the apex, then a backward pass adds braking
    const vt = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      const curve = Math.abs(k[i]) + 1e-4;
      vt[i] = Math.min(228, Math.sqrt(122 / curve));
    }
    for (let pass = 0; pass < 2; pass++) {
      for (let i = count - 1; i >= 0; i--) {
        const nxt = vt[(i + 1) % count];
        vt[i] = Math.min(vt[i], Math.sqrt(nxt * nxt + 2 * 430 * step));
      }
    }
    this.speedProfile = vt;

    // landmarks
    this.startS = 0;
    this.start = { x: this.x[0], y: this.y[0], angle: ang[0] };
    this.tunnel = {
      s0: this.indexOfNearest(...fromLayout(700, 506)) * step,
      s1: this.indexOfNearest(...fromLayout(600, 508)) * step,
    };
    this.arch = (() => {
      const [ax, ay] = fromLayout(1010, 500);
      return { x: ax, y: ay };
    })();
    this.bounds = this.computeBounds();
  }

  /** The start/finish line sits at x=520 of the authoring layout. */
  findStart() {
    const [sx, sy] = fromLayout(520, 196);
    return [sx, sy];
  }

  computeBounds() {
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (let i = 0; i < this.n; i++) {
      const h = this.half[i] + 30;
      minX = Math.min(minX, this.x[i] - h);
      maxX = Math.max(maxX, this.x[i] + h);
      minY = Math.min(minY, this.y[i] - h);
      maxY = Math.max(maxY, this.y[i] + h);
    }
    return { minX, minY, maxX, maxY };
  }

  indexOfNearest(x, y) {
    let bi = 0;
    let bd = Infinity;
    for (let i = 0; i < this.n; i++) {
      const d = (this.x[i] - x) ** 2 + (this.y[i] - y) ** 2;
      if (d < bd) { bd = d; bi = i; }
    }
    return bi;
  }

  /** Nearest centreline sample to a world point, with the signed lateral offset. */
  nearest(x, y, hint = -1) {
    let bi = 0;
    let bd = Infinity;
    if (hint >= 0) {
      for (let o = -30; o <= 30; o++) {
        const i = (hint + o + this.n) % this.n;
        const d = (this.x[i] - x) ** 2 + (this.y[i] - y) ** 2;
        if (d < bd) { bd = d; bi = i; }
      }
    }
    if (hint < 0 || bd > 40 * 40) {
      bd = Infinity;
      for (let i = 0; i < this.n; i += COARSE) {
        const d = (this.x[i] - x) ** 2 + (this.y[i] - y) ** 2;
        if (d < bd) { bd = d; bi = i; }
      }
      const c = bi;
      for (let o = -COARSE; o <= COARSE; o++) {
        const i = (c + o + this.n) % this.n;
        const d = (this.x[i] - x) ** 2 + (this.y[i] - y) ** 2;
        if (d < bd) { bd = d; bi = i; }
      }
    }
    const a = this.ang[bi];
    const nx = -Math.sin(a);
    const ny = Math.cos(a);
    const lat = (x - this.x[bi]) * nx + (y - this.y[bi]) * ny;
    return {
      i: bi,
      s: bi * this.step,
      lat,
      dist: Math.sqrt(bd),
      angle: a,
      px: this.x[bi],
      py: this.y[bi],
      half: this.half[bi],
    };
  }

  /** Interpolated point on the centreline at arc length s (metres are px). */
  at(s) {
    const t = ((s % this.length) + this.length) % this.length / this.step;
    const i = Math.floor(t) % this.n;
    const j = (i + 1) % this.n;
    const f = t - Math.floor(t);
    return {
      x: this.x[i] + (this.x[j] - this.x[i]) * f,
      y: this.y[i] + (this.y[j] - this.y[i]) * f,
      angle: this.ang[i],
      half: this.half[i],
    };
  }

  /** Racing-line point at arc length s, used by the AI to aim. */
  lineAt(s) {
    const t = ((s % this.length) + this.length) % this.length / this.step;
    const i = Math.floor(t) % this.n;
    const j = (i + 1) % this.n;
    const f = t - Math.floor(t);
    return {
      x: this.lx[i] + (this.lx[j] - this.lx[i]) * f,
      y: this.ly[i] + (this.ly[j] - this.ly[i]) * f,
    };
  }

  speedAt(s) {
    const i = Math.floor((((s % this.length) + this.length) % this.length) / this.step) % this.n;
    return this.speedProfile[i];
  }

  inTunnel(s) {
    const t = ((s % this.length) + this.length) % this.length;
    return t > this.tunnel.s0 - 10 && t < this.tunnel.s1 + 10;
  }

  /** Circuitside sign anchors, placed just outside the kerb at a memorable corner. */
  signs() {
    const at = (x, y, side, text, sub) => {
      const n = this.nearest(x, y);
      const a = n.angle;
      const nx = -Math.sin(a) * side;
      const ny = Math.cos(a) * side;
      const off = n.half + 36;
      return { x: n.px + nx * off, y: n.py + ny * off, angle: a, text, sub, side };
    };
    const p = (lx, ly) => fromLayout(lx, ly);
    return [
      at(...p(1035, 285), 1, 'MESA BEND', 'TURN 1'),
      at(...p(1010, 486), -1, 'ARCH HAIRPIN', 'TURN 4'),
      at(...p(660, 508), -1, 'THE TUNNEL', 'HOLD YOUR LINE'),
      at(...p(228, 394), 1, 'DUST CHICANE', 'TURNS 7-8'),
      at(...p(330, 500), 1, 'THE ANVIL', 'TURN 9'),
    ];
  }
}

export const track = new Track();
export { METERS_PER_PX };
