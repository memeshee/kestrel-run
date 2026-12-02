// The race itself: grid, countdown, lap counting from arc-length progress, live positions,
// car-to-car contact and the finish. It owns the cars, the drivers, the skid layer and the
// particles, and it never draws anything.

import { CAR_SPECS, RACE, STEP, VIEW } from './config.js';
import { Car } from './car.js';
import { Driver, makeDrivers } from './ai.js';
import { Effects, SkidLayer } from './effects.js';
import { clamp, wrapAngle } from './util.js';

const GRID = [
  { s: -30, lat: -22 },
  { s: -30, lat: 22 },
  { s: -82, lat: -22 },
  { s: -82, lat: 22 },
];

export class Race {
  constructor(track) {
    this.track = track;
    this.effects = new Effects();
    this.skid = new SkidLayer(VIEW.w, VIEW.h);
    this.cars = [];
    this.drivers = [];
    this.events = [];
    this.paused = false;
    this.build();
  }

  build() {
    this.cars = CAR_SPECS.map((spec, i) => new Car(spec, i));
    this.drivers = makeDrivers(this.cars, this.track);
    const L = this.track.length;
    for (const car of this.cars) {
      const slot = GRID[car.gridIndex];
      const s = ((slot.s % L) + L) % L;
      const p = this.track.at(s);
      const nx = -Math.sin(p.angle);
      const ny = Math.cos(p.angle);
      car.reset(p.x + nx * slot.lat, p.y + ny * slot.lat, p.angle);
      car.progress = slot.s;
      car.lastS = s;
      car.lap = 1;
    }
    this.player = this.cars[0];
    this.effects.clear();
    this.skid.clear();
    this.state = 'title';
    this.countdown = RACE.countdown;
    this.raceTime = 0;
    this.finishTimer = 0;
    this.shake = 0;
    this.banner = null;
    this.bannerTime = 0;
    this.finalLapShown = false;
    this.launchSmoke = 0;
    this.results = null;
    this.titleTime = 0;
  }

  reset(toTitle = false) {
    const track = this.track;
    this.build();
    if (toTitle) this.state = 'title';
    else {
      this.state = 'countdown';
      this.countdown = RACE.countdown;
    }
    void track;
  }

  startRace() {
    if (this.state !== 'title') return;
    this.state = 'countdown';
    this.countdown = RACE.countdown;
    this.events.push({ type: 'ignition' });
  }

  setBanner(text, time = 1.6, accent = false) {
    this.banner = { text, accent };
    this.bannerTime = time;
  }

  /** Live order: finishers by time, everyone else by distance covered. */
  standings() {
    const list = this.cars.slice().sort((a, b) => {
      if (a.finished && b.finished) return a.finishTime - b.finishTime;
      if (a.finished) return -1;
      if (b.finished) return 1;
      return b.progress - a.progress;
    });
    return list;
  }

  playerPosition() {
    const list = this.standings();
    return list.indexOf(this.player) + 1;
  }

  /** Advance the whole race one fixed step. `input` is the player's controls. */
  update(dt, input) {
    if (this.paused) return;
    this.titleTime += dt;
    if (this.bannerTime > 0) {
      this.bannerTime -= dt;
      if (this.bannerTime <= 0) this.banner = null;
    }
    this.shake *= 0.86;

    if (this.state === 'title') return;

    if (this.state === 'countdown') {
      const before = Math.ceil(this.countdown);
      this.countdown -= dt;
      const after = Math.ceil(this.countdown);
      if (after !== before && after >= 1) this.events.push({ type: 'beep', n: after });
      if (this.countdown <= 0) {
        this.state = 'racing';
        this.raceTime = 0;
        this.events.push({ type: 'go' });
        this.setBanner('GO!', 0.95, true);
        this.launchSmoke = 0.55;
      }
      return;
    }

    if (this.state === 'results') return;

    this.raceTime += dt;
    if (this.launchSmoke > 0) {
      this.launchSmoke -= dt;
      for (const car of this.cars) {
        if (car.speed < 40) this.effects.smoke(car.x, car.y, 1);
      }
    }

    for (const car of this.cars) {
      let controls;
      if (car.finished) {
        controls = this.coolDown(car);
      } else if (car.isPlayer) {
        controls = input;
      } else {
        const driver = this.drivers.find((d) => d.car === car);
        controls = driver ? driver.controls(this) : { steer: 0, throttle: 0 };
      }
      car.step(dt, controls, this.track);

      // progress along the loop, unwrapped so a lap is one loop of arc length
      const L = this.track.length;
      const sNow = car.trackIndex * this.track.step;
      let delta = sNow - car.lastS;
      if (delta > L / 2) delta -= L;
      if (delta < -L / 2) delta += L;
      if (Math.abs(delta) < 60) car.progress += delta;
      car.lastS = sNow;

      const lapsDone = Math.max(0, Math.floor(car.progress / L));
      if (lapsDone >= car.lap && lapsDone < RACE.laps + 1) {
        car.lap = lapsDone + 1;
        const lapTime = this.raceTime - car.lapStart;
        car.lapStart = this.raceTime;
        if (lapTime > 3) {
          car.lapTimes.push(lapTime);
          car.lastLapTime = lapTime;
          if (!car.bestLap || lapTime < car.bestLap) car.bestLap = lapTime;
        }
        if (car.isPlayer && car.lap === RACE.laps) {
          this.setBanner('FINAL LAP', 2.2, true);
          this.events.push({ type: 'lap', n: 2 });
        } else if (car.isPlayer) {
          this.events.push({ type: 'lap', n: 1 });
        }
      }

      if (!car.finished && car.progress >= L * RACE.laps) {
        car.finished = true;
        car.finishTime = this.raceTime;
        if (car.isPlayer) {
          this.state = 'finishing';
          this.finishTimer = 0;
          const pos = this.playerPosition();
          this.setBanner(pos === 1 ? 'FINISH — WINNER' : 'FINISH', RACE.finishHold + 1.2, pos === 1);
          this.events.push({ type: 'finish', pos });
        }
      }

      this.emit(car, dt);
    }

    this.collideCars();
    this.effects.update(dt);

    if (this.state === 'finishing') {
      this.finishTimer += dt;
      const everyone = this.cars.every((c) => c.finished);
      if (everyone || this.finishTimer > RACE.resultsDelay) {
        this.state = 'results';
        this.results = this.buildResults();
        this.events.push({ type: 'results' });
      }
    }
    this.poll = (this.poll || 0) + dt;
    if (this.player.wrongWay > 0.8 && !this.banner) this.setBanner('WRONG WAY', 0.6, false);
  }

  /** After the flag a car pulls to the outside and rolls slowly clear of the racing line. */
  coolDown(car) {
    const track = this.track;
    const s = car.trackIndex * track.step;
    const p = track.at(s + 80);
    const side = car.lat >= 0 ? 1 : -1;
    const nx = -Math.sin(p.angle) * side;
    const ny = Math.cos(p.angle) * side;
    const tx = p.x + nx * p.half * 0.55;
    const ty = p.y + ny * p.half * 0.55;
    const want = Math.atan2(ty - car.y, tx - car.x);
    const diff = wrapAngle(want - car.angle);
    return {
      steer: clamp(diff * 2.2, -1, 1),
      throttle: car.speed < 55 ? 1 : 0,
      brake: car.speed > 75 ? 0.4 : 0,
      handbrake: false,
      nitro: false,
    };
  }

  emit(car, dt) {
    if (car.offTrack && car.speed > 25) {
      if (!car._dust || car._dust <= 0) {
        const trail = car.angle + Math.PI;
        this.effects.dust(car.x, car.y, trail, 2);
        car._dust = 0.045;
      }
      car._dust -= dt;
    }
    if (car.drifting) {
      this.skid.lay(car, clamp(car.slip * 2.2, 0.2, 1));
      if (!car._smoke || car._smoke <= 0) {
        const w = car.rearWheels();
        this.effects.smoke((w[0].x + w[1].x) / 2, (w[0].y + w[1].y) / 2, 1);
        car._smoke = 0.06;
      }
      car._smoke -= dt;
    } else {
      this.skid.forget(car);
    }
    if (car.wallHit > 55) {
      this.effects.sparks(car.x, car.y, car.angle + Math.PI, 5);
      this.shake = Math.min(6, this.shake + car.wallHit * 0.02);
      this.events.push({ type: 'hit', power: car.wallHit });
    }
    if (car.nitroOn) {
      const back = { x: car.x - Math.cos(car.angle) * 19, y: car.y - Math.sin(car.angle) * 19 };
      this.effects.flame(back.x, back.y, car.angle, 1);
    }
  }

  collideCars() {
    const cars = this.cars;
    for (let i = 0; i < cars.length; i++) {
      for (let j = i + 1; j < cars.length; j++) {
        const a = cars[i];
        const b = cars[j];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const d = Math.hypot(dx, dy);
        const min = a.radius + b.radius;
        if (d > 0.01 && d < min) {
          const nx = dx / d;
          const ny = dy / d;
          const push = (min - d) * 0.5;
          a.x -= nx * push;
          a.y -= ny * push;
          b.x += nx * push;
          b.y += ny * push;
          const rel = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
          if (rel < 0) {
            const imp = -rel * 0.55;
            a.vx -= nx * imp * 0.5;
            a.vy -= ny * imp * 0.5;
            b.vx += nx * imp * 0.5;
            b.vy += ny * imp * 0.5;
            this.effects.sparks((a.x + b.x) / 2, (a.y + b.y) / 2, Math.atan2(dy, dx), 4);
            if ((a.isPlayer || b.isPlayer) && Math.abs(rel) > 40) this.events.push({ type: 'hit', power: Math.abs(rel) });
          }
        }
      }
    }
  }

  buildResults() {
    const L = this.track.length;
    const order = this.standings();
    const winner = order[0];
    const rows = order.map((car, i) => {
      let total = car.finishTime;
      if (!car.finished) {
        // a rival still running when the flag falls: project its remaining distance at the
        // pace it has actually kept all race, never at the crawl it happens to be doing now
        const remaining = RACE.laps * L - car.progress;
        const average = car.progress / Math.max(1, this.raceTime);
        total = this.raceTime + remaining / Math.max(70, average);
      }
      const gap = i === 0 ? 0 : total - (winner.finishTime || total);
      return {
        position: i + 1,
        name: car.name,
        short: car.spec.short,
        color: car.color,
        isPlayer: car.isPlayer,
        total,
        best: car.bestLap,
        gap: i === 0 ? null : Math.abs(gap),
        finished: car.finished,
      };
    });
    return rows;
  }

  /** Deterministic one-line summary used by the tests and the report. */
  summary() {
    return {
      state: this.state,
      time: Number(this.raceTime.toFixed(2)),
      order: this.standings().map((c) => `${c.spec.short}:${c.lap}:${Math.round(c.progress)}`),
      player: { kmh: Math.round(this.player.kmh), lap: this.player.lap, pos: this.playerPosition() },
    };
  }
}

export { Driver, STEP };
