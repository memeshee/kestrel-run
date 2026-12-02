// One car: arcade physics on a fixed step. Throttle, brake and steering act in the car's
// own frame; grip bleeds off lateral velocity, so a fast corner slides and the handbrake
// turns a slide into a drift. Nothing here knows about laps, the HUD or the screen.

import { PHYS, METERS_PER_PX, CAR_SCALE } from './config.js';
import { clamp, wrapAngle } from './util.js';

export class Car {
  constructor(spec, gridIndex) {
    this.spec = spec;
    this.gridIndex = gridIndex;
    this.name = spec.name;
    this.color = spec.color;
    this.accent = spec.accent;
    this.shape = spec.shape;
    this.isPlayer = spec.id === 'kestrel';
    this.reset(0, 0, 0);
  }

  reset(x, y, angle) {
    this.x = x;
    this.y = y;
    this.angle = angle;
    this.vx = 0;
    this.vy = 0;
    this.steer = 0;
    this.throttle = 0;
    this.brake = 0;
    this.handbrake = false;
    this.nitroOn = false;
    this.nitro = 0.55;
    this.speed = 0;
    this.slip = 0;
    this.drifting = false;
    this.offTrack = false;
    this.lat = 0;
    this.trackIndex = 0;
    this.progress = 0;
    this.lap = 1;
    this.lapStart = 0;
    this.lapTimes = [];
    this.bestLap = 0;
    this.finished = false;
    this.finishTime = 0;
    this.lastLapTime = 0;
    this.wrongWay = 0;
    this.wallHit = 0;
    this.hint = -1;
  }

  get kmh() {
    return this.speed * METERS_PER_PX * 3.6;
  }

  /** Rear tyre contact points in world space, where skid marks are laid. */
  rearWheels() {
    const c = Math.cos(this.angle);
    const s = Math.sin(this.angle);
    const back = 12 * CAR_SCALE;
    const wide = 9 * CAR_SCALE;
    return [
      { x: this.x - c * back - s * wide, y: this.y - s * back + c * wide },
      { x: this.x - c * back + s * wide, y: this.y - s * back - c * wide },
    ];
  }

  frontWheels() {
    const c = Math.cos(this.angle);
    const s = Math.sin(this.angle);
    const back = 12 * CAR_SCALE;
    const wide = 8 * CAR_SCALE;
    return [
      { x: this.x + c * back - s * wide, y: this.y + s * back + c * wide },
      { x: this.x + c * back + s * wide, y: this.y + s * back - c * wide },
    ];
  }

  /** Advance one fixed step under the given controls and the track's geometry. */
  step(dt, controls, track) {
    const spec = this.spec;
    const near = track.nearest(this.x, this.y, this.hint);
    this.hint = near.i;
    this.trackIndex = near.i;
    this.lat = near.lat;
    this.offTrack = Math.abs(near.lat) > near.half - 5;

    // steering eases in, so a tap of the key is a small correction and a hold is a corner
    const targetSteer = clamp(controls.steer, -1, 1);
    this.steer += (targetSteer - this.steer) * Math.min(1, dt * 14);

    this.throttle = controls.throttle ? 1 : 0;
    this.brake = controls.brake ? 1 : 0;
    this.handbrake = !!controls.handbrake;

    // nitro: only with charge, and it eats the bar
    const wantNitro = !!controls.nitro && this.nitro > 0.001 && !this.finished;
    this.nitroOn = wantNitro;
    if (wantNitro) this.nitro = Math.max(0, this.nitro - PHYS.nitroDrain * dt);

    const c = Math.cos(this.angle);
    const s = Math.sin(this.angle);
    let vLong = this.vx * c + this.vy * s;
    let vLat = -this.vx * s + this.vy * c;

    const top = spec.maxSpeed * (wantNitro ? PHYS.nitroBoost : 1) * (this.offTrack ? 0.62 : 1);

    if (this.throttle) {
      const a = spec.accel * top;
      vLong += a * dt * (1 - clamp(vLong / top, 0, 0.985));
    }
    if (this.brake) {
      vLong -= PHYS.brake * dt;
      if (vLong < -45) vLong = -45;
    }
    if (!this.throttle && !this.brake) vLong *= Math.exp(-PHYS.coast * dt);
    if (this.offTrack) vLong *= Math.exp(-PHYS.sandDrag * dt);
    if (this.handbrake) vLong *= Math.exp(-1.1 * dt);

    const speedAbs = Math.abs(vLong);
    const authority = (1 / (1 + speedAbs / 150)) * clamp(speedAbs / 16, 0, 1);
    const yawRate = this.steer * spec.yaw * authority * (this.handbrake ? PHYS.handbrakeYaw : 1);

    const grip = this.offTrack ? PHYS.sandGrip : this.handbrake ? PHYS.handbrakeGrip : spec.grip;
    vLat *= Math.exp(-grip * dt);
    if (this.offTrack) vLat *= Math.exp(-0.9 * dt);

    this.vx = c * vLong - s * vLat;
    this.vy = s * vLong + c * vLat;
    this.angle = wrapAngle(this.angle + yawRate * dt);

    this.x += this.vx * dt;
    this.y += this.vy * dt;

    this.speed = Math.hypot(this.vx, this.vy);
    this.slip = this.speed > 12 ? Math.abs(Math.atan2(vLat, Math.max(1, Math.abs(vLong)))) : 0;
    this.drifting = (this.slip > 0.13 || this.handbrake) && this.speed > 45;

    // drifting packs nitro back into the bottle
    if (this.drifting) this.nitro = Math.min(1, this.nitro + PHYS.driftFill * 0.42 * dt);

    // walls: the kerb is a shoulder, the rock beyond it is not
    const wall = near.half + 9;
    if (Math.abs(this.lat) > wall) {
      const side = Math.sign(this.lat);
      const nx = -Math.sin(near.angle) * side;
      const ny = Math.cos(near.angle) * side;
      const vn = this.vx * nx + this.vy * ny;
      if (vn > 0) {
        this.vx -= nx * vn * (1 + PHYS.wallBounce);
        this.vy -= ny * vn * (1 + PHYS.wallBounce);
        const loss = Math.min(0.5, 0.06 + vn / 260);
        this.vx *= 1 - loss;
        this.vy *= 1 - loss;
        this.wallHit = Math.max(this.wallHit, vn);
      }
      const clamped = side * wall;
      this.x = near.px + nx * clamped;
      this.y = near.py + ny * clamped;
      this.speed = Math.hypot(this.vx, this.vy);
    }

    // wrong way: the car is pointing well away from the direction of travel
    const along = Math.cos(this.angle - near.angle);
    this.wrongWay = along < -0.25 && this.speed > 30 ? this.wrongWay + dt : 0;
    this.wallHit *= 0.9;
    this.nitro = clamp(this.nitro, 0, 1);
  }

  /** Simple circle used for car-to-car contact. */
  get radius() {
    return 19;
  }
}
