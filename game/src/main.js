// Vesper Drift entry point: game state, the frame loop, and screenshot poses
// (?shot=cover|scan|station|contract) that stage real states for the dossier.
import { VIEW, ECONOMY } from './config.js';
import { createWorld, nearestSite, allSites } from './world.js';
import { createShip, stepShip } from './ship.js';
import { scanPulse, dockAtSite, checkDistress, checkStranded } from './survey.js';
import { createLog, addLog, formatClock } from './log.js';
import { createInput } from './input.js';
import { drawGame, BUTTONS } from './render.js';
import { playSfx } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusLine = document.getElementById('status');

function fitCanvas() {
  const scale = Math.min(window.innerWidth / VIEW.width, window.innerHeight / VIEW.height);
  canvas.style.width = `${Math.floor(VIEW.width * scale)}px`;
  canvas.style.height = `${Math.floor(VIEW.height * scale)}px`;
}
window.addEventListener('resize', fitCanvas);
fitCanvas();

function createState() {
  const world = createWorld(7);
  const ship = createShip(world.home);
  const log = createLog();
  const state = {
    world, ship, log,
    phase: 'ready',
    paused: false,
    time: 0,
    selected: null,
    nearSite: null,
    scanFx: null,
    banner: null,
    distress: null,
    sfx: [],
    loseReason: '',
    warnedLowFuel: false,
    lastScrapeLog: -10,
  };
  addLog(log, formatClock(0), 'Contract signed: chart 5 worlds, bank 55 data, return home.', 'info');
  addLog(log, formatClock(0), 'Vesper undocked. Tank full, chart mostly blank.', 'info');
  return state;
}

let state = createState();

function launch() {
  if (state.phase === 'ready') {
    state.phase = 'playing';
    addLog(state.log, formatClock(state.time), 'Thrusters lit. The Reach is open.', 'scan');
  }
}

function doScan() {
  launch();
  if (state.phase === 'playing' && !state.paused) scanPulse(state);
}

function doDock() {
  launch();
  if (state.phase !== 'playing' || state.paused) return;
  dockAtSite(state, state.nearSite);
}

function restart() {
  state = createState();
  state.phase = 'playing';
}

const input = createInput(canvas, {
  onScan: doScan,
  onDock: doDock,
  onRestart: restart,
  onPause: () => { state.paused = !state.paused; },
  onPointer: (point) => {
    launch();
    for (const button of BUTTONS) {
      if (point.x >= button.x && point.x <= button.x + button.w &&
          point.y >= button.y && point.y <= button.y + button.h) {
        if (button.id === 'scan') doScan();
        if (button.id === 'dock') doDock();
        return true;
      }
    }
    for (const site of allSites(state.world)) {
      if (Math.hypot(site.x - point.x, site.y - point.y) <= site.r + 16) {
        state.selected = site;
        return true;
      }
    }
    return false; // empty space: hold to thrust toward the pointer
  },
});

function step(dt) {
  if (state.phase !== 'playing' || state.paused) return;
  state.time += dt;
  const events = [];
  stepShip(state.ship, state.world, input.poll(state.ship), dt, events);
  state.nearSite = nearestSite(state.world, state.ship, ECONOMY.dockRange);
  if (state.nearSite && !state.selected) state.selected = state.nearSite;

  if (events.some((e) => e.type === 'belt-scrape') &&
      state.time - state.lastScrapeLog > 2.5) {
    state.lastScrapeLog = state.time;
    addLog(state.log, formatClock(state.time),
      `Shard belt scraping the hull! Hull ${Math.round(state.ship.hull)}.`, 'bad');
    state.sfx.push('alarm');
  }
  if (!state.warnedLowFuel && state.ship.fuel < 22 && state.ship.fuel > 0) {
    state.warnedLowFuel = true;
    addLog(state.log, formatClock(state.time),
      'LOW FUEL. Scoop a gas giant, or make for home.', 'bad');
    state.sfx.push('alarm');
  }
  if (state.scanFx) {
    state.scanFx.radius += 260 * dt;
    state.scanFx.alpha = 1 - state.scanFx.radius / ECONOMY.scanRange;
    if (state.scanFx.radius > ECONOMY.scanRange) state.scanFx = null;
  }
  checkDistress(state);
  checkStranded(state);
  statusLine.textContent =
    `Fuel ${Math.round(state.ship.fuel)}, hull ${Math.round(state.ship.hull)}, ` +
    `data ${state.ship.data}, ore ${state.ship.ore}.`;
}

let lastTimestamp = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - lastTimestamp) / 1000);
  lastTimestamp = now;
  if (state.phase === 'ready') {
    const polled = input.poll(state.ship);
    if (polled.ax !== 0 || polled.ay !== 0) launch();
  }
  step(dt);
  drawGame(ctx, state);
  while (state.sfx.length > 0) playSfx(state.sfx.shift());
  requestAnimationFrame(frame);
}

// --- Screenshot poses: staged mid-game states, rendered by the real code. ---
function stageShip(x, y, angle, trailFrom) {
  const ship = state.ship;
  ship.x = x; ship.y = y; ship.angle = angle;
  ship.vx = Math.cos(angle) * 90;
  ship.vy = Math.sin(angle) * 90;
  ship.thrusting = true;
  ship.trail = [];
  for (let i = 0; i < 26; i++) {
    const t = i / 25;
    ship.trail.push({
      x: trailFrom.x + (x - trailFrom.x) * t,
      y: trailFrom.y + (y - trailFrom.y) * t + Math.sin(t * 5) * 7,
      thrust: i > 16,
    });
  }
}

function markWorld(id, { scanned = true, charted = false } = {}) {
  const site = state.world.worlds.find((w) => w.id === id);
  site.scanned = scanned;
  site.charted = charted;
  return site;
}

function applyShotPose(name) {
  state.phase = 'playing';
  state.time = 118;
  state.log.entries = [];
  if (name === 'cover') {
    markWorld('veyra', { charted: true });
    markWorld('salt', { charted: true });
    markWorld('kess', { charted: true });
    markWorld('hollow');
    markWorld('amber');
    markWorld('palisade');
    state.selected = markWorld('umbra');
    Object.assign(state.ship, { fuel: 62, hull: 84, ore: 23, data: 38, credits: 74 });
    stageShip(522, 434, -0.62, { x: 398, y: 500 });
    state.scanFx = { x: 522, y: 434, radius: 196, alpha: 0.62 };
    state.distress = { x: 762, y: 646, expires: state.time + 61, rescued: false };
    state.banner = { text: '★ Kess-Ochu charted  +13 data', until: state.time + 99 };
    addLog(state.log, 'Day 2 · 31h', 'Veyra Drift: scooped +42 fuel. Tank 88.', 'good');
    addLog(state.log, 'Day 3 · 09h', 'Saltspire: harsh landing, hull -7. Now 84.', 'bad');
    addLog(state.log, 'Day 3 · 24h', '★ CHARTED Kess-Ochu: +13 data, +10 ore.', 'good');
    addLog(state.log, 'Day 3 · 24h', 'Canopy lights blink back at our lamp. Noted.', 'info');
    addLog(state.log, 'Day 3 · 28h', 'Distress beacon, far south-east! Rescue pays 60 credits + 12 data.', 'scan');
  } else if (name === 'scan') {
    state.time = 62;
    markWorld('veyra', { charted: true });
    markWorld('salt', { charted: true });
    state.selected = markWorld('hollow');
    markWorld('amber');
    markWorld('kess');
    markWorld('palisade');
    Object.assign(state.ship, { fuel: 71, hull: 93, ore: 14, data: 21, credits: 46 });
    stageShip(428, 266, -0.7, { x: 348, y: 346 });
    state.scanFx = { x: 428, y: 266, radius: 238, alpha: 0.72 };
    addLog(state.log, 'Day 1 · 38h', 'Veyra Drift: scooped +42 fuel. Tank 91.', 'good');
    addLog(state.log, 'Day 2 · 04h', '★ CHARTED Saltspire: +11 data, +8 ore.', 'good');
    addLog(state.log, 'Day 2 · 12h', 'Scan: The Amber Reach — glass desert, deep ore seams.', 'scan');
    addLog(state.log, 'Day 2 · 12h', 'Scan: Hollow Meridian — hollow world, huge data, gravity lies here.', 'scan');
  } else if (name === 'station') {
    state.time = 168;
    markWorld('veyra', { charted: true });
    markWorld('kess', { charted: true });
    markWorld('amber', { charted: true });
    markWorld('palisade', { charted: true });
    state.selected = markWorld('lowlight');
    state.nearSite = state.selected;
    Object.assign(state.ship, { fuel: 18, hull: 57, ore: 31, data: 47, credits: 22 });
    stageShip(756, 472, -0.65, { x: 652, y: 540 });
    state.ship.thrusting = false;
    addLog(state.log, 'Day 3 · 40h', 'Shard belt scraping the hull! Hull 57.', 'bad');
    addLog(state.log, 'Day 4 · 02h', '★ CHARTED The Amber Reach: +16 data, +13 ore.', 'good');
    addLog(state.log, 'Day 4 · 15h', 'Palisade IX: scooped +30 fuel. Tank 44.', 'good');
    addLog(state.log, 'Day 4 · 19h', 'LOW FUEL. Scoop a gas giant, or make for home.', 'bad');
  } else if (name === 'contract') {
    state.time = 248;
    for (const id of ['veyra', 'salt', 'kess', 'amber', 'palisade', 'umbra']) {
      markWorld(id, { charted: true });
    }
    markWorld('hollow');
    markWorld('lowlight');
    state.selected = state.world.home;
    state.nearSite = state.world.home;
    Object.assign(state.ship, { fuel: 34, hull: 71, ore: 0, data: 74, credits: 168 });
    stageShip(158, 362, 2.6, { x: 262, y: 300 });
    state.ship.thrusting = false;
    state.phase = 'won';
    addLog(state.log, 'Day 5 · 33h', '★ CHARTED Umbra Shelf: +21 data, +18 ore.', 'good');
    addLog(state.log, 'Day 5 · 33h', 'Umbra Shelf: radiation burn, hull -14. Now 71.', 'bad');
    addLog(state.log, 'Day 6 · 08h', 'Home Beacon: sold 26 ore for 104 credits.', 'trade');
    addLog(state.log, 'Day 6 · 08h', 'Contract fulfilled. The Hollow Reach is charted.', 'good');
  }
  drawGame(ctx, state);
}

const shotName = new URLSearchParams(window.location.search).get('shot');
if (shotName) {
  applyShotPose(shotName);
} else {
  requestAnimationFrame(frame);
}
