// The three rivals' brains. Each driver reads the racing line ahead, picks a speed it
// believes the corner will take, and steers for a point further down the road. Personal
// skill, line bias and a mild catch-up keep the field together without teleporting anyone.

import { clamp, wrapAngle, makeRandom } from './util.js';

export class Driver {
  constructor(car, track, skill, bias, aggression) {
    this.car = car;
    this.track = track;
    this.skill = skill;
    this.bias = bias;
    this.aggression = aggression;
    this.random = makeRandom(97 + car.gridIndex * 31);
    this.nitroHold = 0;
    this.wobble = 0;
  }

  controls(race) {
    const car = this.car;
    const track = this.track;
    const s = car.trackIndex * track.step;
    const look = 26 + car.speed * 0.33;
    const off = Math.abs(car.lat) > track.half[car.trackIndex] - 8;

    // a little lateral personality, plus room to pass a car that is in the way
    let bias = this.bias;
    for (const other of race.cars) {
      if (other === car) continue;
      const d = Math.hypot(other.x - car.x, other.y - car.y);
      if (d < 52) {
        const otherS = other.trackIndex * track.step;
        let ahead = otherS - s;
        if (ahead < -track.length / 2) ahead += track.length;
        if (ahead > 0 && ahead < 40) {
          const side = other.lat > car.lat ? -1 : 1;
          bias += side * (1 - d / 52) * 26;
        }
      }
    }

    const aim = track.lineAt(s + look);
    const nx = -Math.sin(track.ang[car.trackIndex]);
    const ny = Math.cos(track.ang[car.trackIndex]);
    if (off) bias *= 0.15; // in the sand: get back on the road first, line later
    const tx = aim.x + nx * bias;
    const ty = aim.y + ny * bias;

    const want = Math.atan2(ty - car.y, tx - car.x);
    const diff = wrapAngle(want - car.angle);
    let steer = clamp(diff * 2.6, -1, 1);

    // target speed: the corner profile a little ahead, scaled by this driver's skill
    let target = track.speedAt(s + look * 0.75) * this.skill;
    if (off) target *= 0.72;

    // catch-up: help a rival that has fallen behind the player, hold one that is far ahead
    if (race && race.player) {
      const gap = race.player.progress - car.progress;
      if (gap > 180) target *= 1 + clamp((gap - 180) / 1400, 0, 0.11);
      else if (gap < -180) target *= 1 - clamp((-gap - 180) / 1600, 0, 0.08);
    }

    // if the car is already sliding wide of the line, slow down to gather it up
    if (Math.abs(diff) > 0.35) target *= 0.86;

    const speed = car.speed;
    let throttle = 0;
    let brake = 0;
    if (speed < target - 4) throttle = 1;
    else if (speed > target + 10) brake = 1;
    else throttle = speed < target ? 1 : 0;

    // nitro only on a straight the driver can see the end of
    let nitro = false;
    const ahead = track.speedAt(s + 260);
    if (car.nitro > 0.35 && ahead > 190 && Math.abs(diff) < 0.12 && this.aggression > 0.55) {
      this.nitroHold += 1 / 60;
      if (this.nitroHold > 0.4) nitro = true;
    } else {
      this.nitroHold = 0;
    }

    const handbrake = false;

    return { steer, throttle, brake, handbrake, nitro };
  }
}

/** Build the three rivals behind the prescribed grid slots. */
export function makeDrivers(cars, track) {
  const fine = [
    { skill: 1.0, bias: -10, aggression: 0.8 },
    { skill: 1.012, bias: 12, aggression: 0.55 },
    { skill: 0.988, bias: 0, aggression: 0.35 },
  ];
  return cars
    .filter((c) => !c.isPlayer)
    .map((car, i) => new Driver(car, track, fine[i].skill, fine[i].bias, fine[i].aggression));
}
