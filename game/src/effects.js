// Everything that leaves a trace: the persistent skid layer (its own canvas, painted once
// per drifting frame) and the short-lived particles — dust, tyre smoke, sparks, nitro flame.

import { COLOR, DPR } from './config.js';
import { clamp, makeRandom } from './util.js';

export class SkidLayer {
  constructor(width, height) {
    this.canvas = document.createElement('canvas');
    this.canvas.width = width * DPR;
    this.canvas.height = height * DPR;
    this.ctx = this.canvas.getContext('2d');
    this.ctx.scale(DPR, DPR);
    this.ctx.lineCap = 'round';
    this.ctx.lineJoin = 'round';
    this.last = new Map();
  }

  clear() {
    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    this.last.clear();
  }

  /** Lay a pair of tyre marks, joined to where the wheels were on the previous frame. */
  lay(car, strength = 1) {
    const wheels = car.rearWheels();
    const prev = this.last.get(car.gridIndex);
    const ctx = this.ctx;
    const alpha = clamp(0.22 + 0.3 * strength, 0, 0.6);
    // a wide dark scuff with a pale rubber line over it, so the mark reads on dark asphalt
    for (const [width, color] of [
      [10, `rgba(14,9,11,${(alpha * 0.45).toFixed(3)})`],
      [5.6, `rgba(168,155,140,${alpha.toFixed(3)})`],
    ]) {
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      for (let i = 0; i < 2; i++) {
        const w = wheels[i];
        if (prev) {
          const p = prev[i];
          const d = Math.hypot(w.x - p.x, w.y - p.y);
          if (d > 0.4 && d < 40) {
            ctx.beginPath();
            ctx.moveTo(p.x, p.y);
            ctx.lineTo(w.x, w.y);
            ctx.stroke();
          }
        }
      }
    }
    this.last.set(car.gridIndex, wheels);
  }

  forget(car) {
    this.last.delete(car.gridIndex);
  }
}

export class Effects {
  constructor() {
    this.items = [];
    this.random = makeRandom(4242);
    this.max = 520;
  }

  clear() {
    this.items.length = 0;
  }

  spawn(type, x, y, vx, vy, life, size, color) {
    if (this.items.length >= this.max) this.items.shift();
    this.items.push({ type, x, y, vx, vy, life, maxLife: life, size, color });
  }

  dust(x, y, dir, n = 3) {
    for (let i = 0; i < n; i++) {
      const a = dir + Math.PI + (this.random() - 0.5) * 1.6;
      const sp = 20 + this.random() * 55;
      this.spawn(
        'dust',
        x + (this.random() - 0.5) * 12,
        y + (this.random() - 0.5) * 12,
        Math.cos(a) * sp,
        Math.sin(a) * sp,
        0.5 + this.random() * 0.6,
        5 + this.random() * 8,
        this.random() < 0.4 ? COLOR.sandLight : COLOR.sand,
      );
    }
  }

  smoke(x, y, n = 2) {
    for (let i = 0; i < n; i++) {
      const a = this.random() * Math.PI * 2;
      const sp = 8 + this.random() * 30;
      this.spawn(
        'smoke',
        x + (this.random() - 0.5) * 8,
        y + (this.random() - 0.5) * 8,
        Math.cos(a) * sp,
        Math.sin(a) * sp,
        0.9 + this.random() * 0.8,
        13 + this.random() * 13,
        'rgba(240,232,222,0.66)',
      );
    }
  }

  sparks(x, y, dir, n = 6) {
    for (let i = 0; i < n; i++) {
      const a = dir + (this.random() - 0.5) * 2.4;
      const sp = 60 + this.random() * 150;
      this.spawn(
        'spark',
        x,
        y,
        Math.cos(a) * sp,
        Math.sin(a) * sp,
        0.18 + this.random() * 0.28,
        1.6 + this.random() * 2.4,
        this.random() < 0.5 ? '#ffd27a' : '#ff8b3d',
      );
    }
  }

  flame(x, y, dir, n = 2) {
    for (let i = 0; i < n; i++) {
      const a = dir + Math.PI + (this.random() - 0.5) * 0.5;
      const sp = 90 + this.random() * 110;
      this.spawn(
        'flame',
        x + (this.random() - 0.5) * 5,
        y + (this.random() - 0.5) * 5,
        Math.cos(a) * sp,
        Math.sin(a) * sp,
        0.14 + this.random() * 0.16,
        4 + this.random() * 5,
        this.random() < 0.5 ? COLOR.nitro : '#ffffff',
      );
    }
  }

  update(dt) {
    const items = this.items;
    for (let i = items.length - 1; i >= 0; i--) {
      const p = items[i];
      p.life -= dt;
      if (p.life <= 0) {
        items.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      const drag = p.type === 'spark' ? 2.6 : p.type === 'flame' ? 5.5 : 1.7;
      const k = Math.exp(-drag * dt);
      p.vx *= k;
      p.vy *= k;
      if (p.type === 'smoke' || p.type === 'dust') p.size += dt * 14;
    }
  }

  draw(ctx) {
    for (const p of this.items) {
      const a = clamp(p.life / p.maxLife, 0, 1);
      if (p.type === 'spark') {
        ctx.strokeStyle = p.color;
        ctx.globalAlpha = a;
        ctx.lineWidth = p.size * 0.6;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x - p.vx * 0.02, p.y - p.vy * 0.02);
        ctx.stroke();
      } else if (p.type === 'flame') {
        ctx.globalAlpha = a * 0.9;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * a, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.globalAlpha = a * (p.type === 'smoke' ? 0.42 : 0.5);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  }
}
