// KESTREL RUN — tuning constants: the circuit's control points, the palette of the
// canyon at golden hour, the arcade physics numbers and the four car specifications.

export const VIEW = { w: 1280, h: 720 };
export const DPR = 2;                    // the canvas is drawn at 2x and shown at 1280x720
export const STEP = 1 / 60;              // the simulation runs on a fixed 60 Hz step
export const METERS_PER_PX = 0.28;       // so a 218 px/s car reads 220 km/h
export const CAR_SCALE = 1.55;           // the drawn car is 1.55x its collision footprint

// The circuit, clockwise, as [x, y, roadWidth] control points. The first point is midway
// down the start/finish straight; the spline closes the loop. Width pinches at the tight
// corners so the fast parts feel open and the technical parts feel narrow. The layout is
// authored compactly and expanded here to fill a 1280x720 frame edge to edge.
const LAYOUT = [
  [ 300, 200, 100],   // pit straight, heading east
  [ 430, 197, 100],
  [ 560, 196, 100],
  [ 700, 197, 100],
  [ 830, 201, 100],
  [ 915, 212,  98],   // MESA BEND turn-in: a long right sweep
  [ 985, 240,  96],
  [1035, 285,  94],
  [1064, 340,  92],
  [1072, 396,  88],
  [1060, 438,  84],   // brake here for the arch
  [1032, 470,  80],
  [ 995, 490,  78],   // ARCH HAIRPIN apex
  [ 952, 496,  78],
  [ 900, 500,  90],   // out of the hook, along the bottom
  [ 800, 504,  92],
  [ 700, 506,  92],   // tunnel runs 700..600
  [ 600, 508,  92],
  [ 500, 510,  92],
  [ 410, 508,  90],
  [ 330, 500,  88],   // THE ANVIL, bottom-left
  [ 254, 488,  84],
  [ 214, 456,  80],
  [ 194, 420,  76],   // DUST CHICANE: a gentle S up the left side
  [ 196, 388,  76],
  [ 208, 368,  76],
  [ 218, 340,  76],
  [ 212, 312,  78],
  [ 198, 288,  82],
  [ 194, 258,  88],   // banked final corner
  [ 206, 228,  92],
  [ 240, 208,  96],
];

const SX = 1.12;
const SY = 1.15;
const SW = 1.14;
export const TRACK_POINTS = LAYOUT.map(([x, y, w]) => [
  Math.round(640 + (x - 636) * SX),
  Math.round(366 + (y - 353) * SY),
  Math.round(w * SW),
]);

/** Map a point written in the compact authoring layout into the frame's coordinates. */
export function fromLayout(x, y) {
  return [640 + (x - 636) * SX, 366 + (y - 353) * SY];
}

export const COLOR = {
  sand:        '#c98a4b',
  sandLight:   '#dda364',
  sandDark:    '#a96b36',
  rock:        '#8c3f2c',
  rockLight:   '#b25a3c',
  rockDark:    '#5d2a20',
  rockShadow:  '#3d1c17',
  asphalt:     '#2a2530',
  asphaltWorn: '#332c38',
  kerbRed:     '#d8362b',
  kerbWhite:   '#e8ded2',
  lineWhite:   '#d9d2c6',
  coral:       '#ff5a4e',
  teal:        '#2fbfa6',
  sun:         '#ffcf3f',
  ghost:       '#eef0f2',
  nitro:       '#4fe3ff',
  ink:         '#1a0f14',
  dusk:        '#3a1b2a',
};

export const CAR_SPECS = [
  {
    id: 'kestrel', name: 'KESTREL 07', short: 'YOU', color: '#ff5a4e', accent: '#fff4e8',
    shape: 'falcon', maxSpeed: 218, accel: 0.32, grip: 9.4, yaw: 2.95, mass: 1.0,
  },
  {
    id: 'viper', name: 'VIPER', short: 'VIP', color: '#2fbfa6', accent: '#062b26',
    shape: 'arrow', maxSpeed: 214, accel: 0.31, grip: 9.0, yaw: 3.05, mass: 0.95,
  },
  {
    id: 'sunbird', name: 'SUNBIRD', short: 'SUN', color: '#ffcf3f', accent: '#3a2a05',
    shape: 'wedge', maxSpeed: 221, accel: 0.30, grip: 8.7, yaw: 2.80, mass: 1.08,
  },
  {
    id: 'ghost', name: 'GHOST', short: 'GHO', color: '#eef0f2', accent: '#2b2f36',
    shape: 'gt', maxSpeed: 211, accel: 0.34, grip: 9.7, yaw: 2.86, mass: 1.05,
  },
];

export const RACE = {
  laps: 3,
  countdown: 3.6,          // seconds of 3-2-1-GO before the field is released
  finishHold: 1.6,         // seconds the FINISH banner holds before the results table
  resultsDelay: 5.5,       // cap on waiting for the AI to complete their last lap
};

// Physics feel
export const PHYS = {
  brake: 520,              // px/s^2
  coast: 0.55,             // exponential coast deceleration per second
  sandDrag: 2.1,           // extra drag off the asphalt
  sandGrip: 4.2,
  wallBounce: 0.28,
  wallLoss: 0.55,
  handbrakeGrip: 1.7,
  handbrakeYaw: 1.45,
  nitroBoost: 1.35,
  nitroDrain: 0.36,        // bar per second
  nitroFill: 0.20,         // bar per second while drifting
  driftFill: 0.34,
};
