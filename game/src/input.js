// Keyboard: raw key state becomes a driving control set, and the menu keys (Enter, R, P/Esc)
// are latched so the race loop sees each press exactly once.

const THROTTLE = ['ArrowUp', 'KeyW', 'KeyZ'];
const BRAKE = ['ArrowDown', 'KeyS'];
const LEFT = ['ArrowLeft', 'KeyA', 'KeyQ'];
const RIGHT = ['ArrowRight', 'KeyD'];
const NITRO = ['ShiftLeft', 'ShiftRight', 'KeyN'];

export class Input {
  constructor(target = window) {
    this.down = new Set();
    this.latched = new Set();
    this.firstInput = null;
    this.target = target;

    target.addEventListener('keydown', (e) => {
      if ([...THROTTLE, ...BRAKE, ...LEFT, ...RIGHT, 'Space'].includes(e.code)) e.preventDefault();
      if (e.repeat) return;
      this.down.add(e.code);
      if (e.code === 'Enter' || e.code === 'NumpadEnter') this.latched.add('start');
      if (e.code === 'KeyR') this.latched.add('restart');
      if (e.code === 'KeyP' || e.code === 'Escape') this.latched.add('pause');
      if (this.firstInput) {
        this.firstInput();
        this.firstInput = null;
      }
    });
    target.addEventListener('keyup', (e) => this.down.delete(e.code));
    target.addEventListener('blur', () => this.down.clear());
  }

  any(...codes) {
    return codes.some((c) => this.down.has(c));
  }

  controls() {
    return {
      throttle: this.any(...THROTTLE) ? 1 : 0,
      brake: this.any(...BRAKE) ? 1 : 0,
      steer: (this.any(...RIGHT) ? 1 : 0) - (this.any(...LEFT) ? 1 : 0),
      handbrake: this.down.has('Space'),
      nitro: this.any(...NITRO),
    };
  }

  take(action) {
    if (!this.latched.has(action)) return false;
    this.latched.delete(action);
    return true;
  }

  clearLatched() {
    this.latched.clear();
  }
}
