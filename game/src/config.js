// Aurora Run — tuning, palette and mission definitions.
// Every number a pilot feels lives here, so the simulation and the renderer
// never disagree about how the world behaves.

export const STEP = 1 / 60;
export const WORLD = {
  size: 9000,            // the bay is a square, metres, centred on 0,0
  seaLevel: 0,
  runway: { x: -1450, z: 1500, heading: 0.5, length: 950, width: 46 },
  fogNear: 500,
  fogFar: 3600,
};

export const PLANE = {
  minSpeed: 26,
  cruiseSpeed: 62,
  maxSpeed: 118,
  stallSpeed: 34,
  accel: 16,             // m/s gained per second at full throttle
  drag: 0.055,
  pitchRate: 0.95,       // radians per second at full stick
  rollRate: 2.4,
  turnPerBank: 0.62,     // heading change per radian of bank, per second
  liftSink: 7.5,         // sink at stall, m/s
  startFuel: 100,
  fuelBurn: 0.62,        // per second at full throttle
  ringFuelBonus: 4,
  ringRadius: 26,
};

export const PALETTE = {
  skyTop: '#2e6db4',
  skyMid: '#7db3dd',
  skyLow: '#f6c98b',
  sun: '#fff3c4',
  sea: '#2b6f8e',
  seaDeep: '#1d5069',
  sand: '#d9bd8a',
  grass: '#5d8f4e',
  meadow: '#79a85b',
  rock: '#8a7f74',
  snow: '#f4f6f7',
  canyon: '#b0714a',
  canyonDark: '#8a5433',
  runway: '#3c4148',
  runwayLine: '#f5f2e6',
  planeBody: '#e8542f',
  planeTrim: '#f7f3e8',
  planeWing: '#c73e22',
  gold: '#ffc93c',
  goldDim: '#a87f22',
  hud: '#eaf6ff',
  hudDim: '#9fc3dd',
  danger: '#ff5a4e',
  good: '#7be382',
};

export const MISSIONS = [
  {
    id: 'bay-rings',
    name: 'Sortie 1 — Bay Rings',
    brief: 'Thread 8 golden rings over Solace Bay. Each ring pays score, time and a splash of fuel.',
    rings: 8,
    time: 150,
    ceiling: 620,
    scorePerRing: 250,
  },
  {
    id: 'canyon-thread',
    name: 'Sortie 2 — Canyon Thread',
    brief: 'Ten rings thread Ember Canyon, low and tight. Watch the walls and keep your speed honest.',
    rings: 10,
    time: 170,
    ceiling: 430,
    scorePerRing: 350,
  },
  {
    id: 'dawn-approach',
    name: 'Sortie 3 — Dawn Approach',
    brief: 'Six rings home, then land on the Solace runway: slow, low, wings level, nose on the centreline.',
    rings: 6,
    time: 190,
    ceiling: 520,
    scorePerRing: 300,
    landing: true,
  },
];

export const SCREEN_TITLE = 'title';
export const SCREEN_BRIEF = 'brief';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSE = 'pause';
export const SCREEN_CRASH = 'crash';
export const SCREEN_LANDED = 'landed';
export const SCREEN_COMPLETE = 'complete';
