// The Hollow Reach: nine chartable worlds, home, hazards and the starfield.
// Distance from home is the difficulty dial — far worlds pay far more, and
// every one of them changes what the sensible next move is.
import { MAP } from './config.js';

// kind drives the survey outcome in survey.js; palette drives render.js.
const WORLD_DEFS = [
  { id: 'veyra',   name: 'Veyra Drift',    kind: 'gas',     x: 262, y: 196, r: 36,
    palette: ['#f7c98b', '#d98a4b', '#8a4b2a'], ring: true,  gravity: 26,
    trait: 'Ringed gas giant — scoop fuel from the rings',
    log: 'Rings hum faintly. Fuel scoop drinks ice dust.' },
  { id: 'salt',    name: 'Saltspire',      kind: 'crystal', x: 338, y: 528, r: 27,
    palette: ['#c9f4ff', '#6fc7e8', '#2b6f9e'], ring: false, gravity: 14,
    trait: 'Crystal spires — rich ore, brittle landing',
    log: 'Spires leak ionized vapor over white salt.' },
  { id: 'kess',    name: 'Kess-Ochu',      kind: 'jungle',  x: 438, y: 322, r: 31,
    palette: ['#9fe8a8', '#3fae6a', '#14532d'], ring: false, gravity: 18,
    trait: 'Living ocean-jungle — biomass patches the hull',
    log: 'Canopy lights blink back at our lamp. Noted.' },
  { id: 'hollow',  name: 'Hollow Meridian', kind: 'anomaly', x: 548, y: 176, r: 29,
    palette: ['#d9c9ff', '#7c5cd6', '#2a1a5e'], ring: true,  gravity: 52,
    trait: 'Hollow world — huge data, gravity lies here',
    log: 'A planet with a missing core. Compasses spin.' },
  { id: 'amber',   name: 'The Amber Reach', kind: 'desert', x: 578, y: 496, r: 33,
    palette: ['#ffe3a3', '#e8a34b', '#8a5416'], ring: false, gravity: 18,
    trait: 'Glass desert — deep ore seams, searing dayside',
    log: 'Sand fused to mirrors. Ore seams glow at dusk.' },
  { id: 'palisade', name: 'Palisade IX',   kind: 'ice',     x: 692, y: 268, r: 28,
    palette: ['#ffffff', '#a8d8f0', '#4b7ba8'], ring: false, gravity: 15,
    trait: 'Ice palisades — crack fuel ice from the cliffs',
    log: 'Cliffs of blue ice sing under the drill.' },
  { id: 'wren',    name: "Wren's Grave",   kind: 'derelict', x: 724, y: 572, r: 19,
    palette: ['#cfd6e4', '#7d8aa5', '#39435a'], ring: false, gravity: 6,
    trait: 'Derelict mapper — her charts and spares remain',
    log: "Found a mapper's beacon. Her log ends mid-word." },
  { id: 'lowlight', name: 'Lowlight Station', kind: 'station', x: 820, y: 412, r: 21,
    palette: ['#ffe9b0', '#c9a24b', '#5e4a1a'], ring: true,  gravity: 8,
    trait: 'Waystation — fuel and repairs, at station prices',
    log: 'Dockmaster trades fairly and asks no questions.' },
  { id: 'umbra',   name: 'Umbra Shelf',    kind: 'umbra',   x: 812, y: 156, r: 37,
    palette: ['#8fa8ff', '#3d4fa8', '#101736'], ring: true,  gravity: 30,
    trait: 'Edge of the chart — richest survey, radiation',
    log: 'Edge of the chart. Turning back, or going dark.' },
];

export const HOME = {
  id: 'home', name: 'Home Beacon', kind: 'home', x: 104, y: 398, r: 20,
  palette: ['#ffe9b0', '#ffb84b', '#7a4a12'], ring: false, gravity: 8,
  trait: 'Sell ore, refuel, bank the contract here',
  log: 'Home beacon holds its steady amber note.',
};

// Asteroid belts: slow, damaging lanes that cut across the cheap routes.
export const BELTS = [
  { x: 472, y: 212, rx: 96, ry: 30, angle: -0.5, label: 'shard belt' },
  { x: 648, y: 404, rx: 110, ry: 34, angle: 0.45, label: 'shard belt' },
];

// Deterministic starfield + belt rocks so every screenshot is the same sky.
function seededRandom(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function createWorld(seed = 7) {
  const rand = seededRandom(seed);
  const stars = Array.from({ length: 260 }, () => ({
    x: MAP.x + rand() * MAP.width,
    y: MAP.y + rand() * MAP.height,
    r: 0.6 + rand() * 1.7,
    tw: rand() * Math.PI * 2,
  }));
  const rocks = [];
  for (const belt of BELTS) {
    for (let i = 0; i < 46; i++) {
      const a = rand() * Math.PI * 2;
      const d = Math.sqrt(rand());
      const lx = Math.cos(a) * belt.rx * d;
      const ly = Math.sin(a) * belt.ry * d;
      rocks.push({
        x: belt.x + lx * Math.cos(belt.angle) - ly * Math.sin(belt.angle),
        y: belt.y + lx * Math.sin(belt.angle) + ly * Math.cos(belt.angle),
        r: 2 + rand() * 5,
        spin: rand() * Math.PI,
      });
    }
  }
  const worlds = WORLD_DEFS.map((def) => ({
    ...def,
    scanned: false,
    charted: false,
    visits: 0,
    distanceFromHome: Math.round(Math.hypot(def.x - HOME.x, def.y - HOME.y)),
  }));
  return { worlds, home: { ...HOME }, stars, rocks, belts: BELTS };
}

export function allSites(world) {
  return [world.home, ...world.worlds];
}

export function nearestSite(world, ship, maxDistance) {
  let best = null;
  let bestDistance = maxDistance;
  for (const site of allSites(world)) {
    const d = Math.hypot(site.x - ship.x, site.y - ship.y) - site.r;
    if (d < bestDistance) { best = site; bestDistance = d; }
  }
  return best;
}
