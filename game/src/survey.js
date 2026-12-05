// Survey actions: scan, dock, chart, trade — and the contract's win/lose.
// Far worlds pay more data and ore; each kind also bends the next decision
// (free fuel here, repairs there, radiation at the edge of the chart).
import { ECONOMY, CONTRACT } from './config.js';
import { addLog, formatClock } from './log.js';

export function chartedCount(world) {
  return world.worlds.filter((w) => w.charted).length;
}

export function scoreOf(state) {
  const { ship, world } = state;
  return Math.round(
    ship.data * 10 + chartedCount(world) * 120 +
    ship.credits * 2 + ship.ore * 6 + ship.hull,
  );
}

// Rewards scale with distance from home: going further is worth it, if the
// fuel maths still closes on the way back.
export function rewardsFor(site) {
  const far = site.distanceFromHome / 100;
  return {
    data: Math.round(5 + far * 2.2),
    ore: Math.round(3 + far * 2.0),
  };
}

export function scanPulse(state) {
  const { ship, world, log } = state;
  if (ship.fuel < ECONOMY.scanFuel) {
    addLog(log, formatClock(state.time), 'Scan refused: not enough fuel.', 'bad');
    return false;
  }
  ship.fuel -= ECONOMY.scanFuel;
  state.scanFx = { x: ship.x, y: ship.y, radius: 0, alpha: 1 };
  let found = 0;
  for (const site of world.worlds) {
    const d = Math.hypot(site.x - ship.x, site.y - ship.y);
    if (!site.scanned && d <= ECONOMY.scanRange) {
      site.scanned = true;
      found++;
      addLog(log, formatClock(state.time),
        `Scan: ${site.name} — ${site.trait}.`, 'scan');
    }
  }
  if (found === 0) {
    addLog(log, formatClock(state.time),
      'Scan pulse answered by static. Nothing new in range.', 'info');
  }
  state.sfx.push('scan');
  return true;
}

function gainOre(state, amount) {
  const room = ECONOMY.cargoCap - state.ship.ore;
  const taken = Math.max(0, Math.min(room, amount));
  state.ship.ore += taken;
  return taken;
}

function buyFuelAndRepairs(state, fuelPrice, where) {
  const { ship, log } = state;
  const fuelWanted = Math.floor(100 - ship.fuel);
  const fuelBought = Math.max(0, Math.min(fuelWanted, Math.floor(ship.credits / fuelPrice)));
  ship.credits -= fuelBought * fuelPrice;
  ship.fuel += fuelBought;
  const hullWanted = Math.floor(100 - ship.hull);
  const repaired = Math.max(0, Math.min(hullWanted, ship.credits));
  ship.credits -= repaired * ECONOMY.repairPricePerHull;
  ship.hull += repaired;
  if (fuelBought > 0 || repaired > 0) {
    addLog(log, formatClock(state.time),
      `${where}: +${fuelBought} fuel, +${repaired} hull. Credits ${ship.credits}.`, 'trade');
  } else if (fuelWanted > 4) {
    addLog(log, formatClock(state.time),
      `${where}: no credits for fuel. Sell ore or scoop a gas giant.`, 'bad');
  }
}

export function dockAtSite(state, site) {
  const { ship, world, log } = state;
  if (!site) {
    addLog(log, formatClock(state.time), 'No world in docking range. Fly closer.', 'bad');
    return false;
  }
  site.visits++;
  const firstChart = site.kind !== 'home' && site.kind !== 'station' && !site.charted;
  const rewards = rewardsFor(site);

  if (site.kind === 'home') {
    if (ship.ore > 0) {
      const earned = ship.ore * ECONOMY.orePriceAtHome;
      ship.credits += earned;
      addLog(log, formatClock(state.time),
        `Home Beacon: sold ${ship.ore} ore for ${earned} credits.`, 'trade');
      ship.ore = 0;
    }
    buyFuelAndRepairs(state, ECONOMY.fuelPriceAtHome, 'Home Beacon');
    addLog(log, formatClock(state.time),
      `Contract: ${chartedCount(world)}/${CONTRACT.worldsToChart} worlds, ` +
      `${ship.data}/${CONTRACT.dataToBank} data banked.`, 'info');
    if (chartedCount(world) >= CONTRACT.worldsToChart && ship.data >= CONTRACT.dataToBank) {
      state.phase = 'won';
      addLog(log, formatClock(state.time),
        'Contract fulfilled. The Hollow Reach is charted.', 'good');
    }
    state.sfx.push('dock');
    return true;
  }

  if (site.kind === 'station') {
    if (ship.ore > 0) {
      const earned = ship.ore * 3;
      ship.credits += earned;
      addLog(log, formatClock(state.time),
        `Lowlight Station: sold ${ship.ore} ore for ${earned} credits.`, 'trade');
      ship.ore = 0;
    }
    buyFuelAndRepairs(state, ECONOMY.fuelPriceAtStation, 'Lowlight Station');
    if (firstChart) chartWorld(state, site, Math.round(rewards.data / 2), 0);
    state.sfx.push('dock');
    return true;
  }

  // A chartable world: first landing pays full data; return visits mine less.
  if (firstChart) {
    chartWorld(state, site, rewards.data, rewards.ore);
  } else {
    const ore = gainOre(state, Math.ceil(rewards.ore / 2));
    addLog(log, formatClock(state.time),
      `${site.name}: mined ${ore} more ore. Cargo ${ship.ore}/${ECONOMY.cargoCap}.`, 'info');
  }

  // Each kind bends the route from here.
  if (site.kind === 'gas' || site.kind === 'ice') {
    const scooped = Math.min(100 - ship.fuel, site.kind === 'gas' ? 42 : 30);
    ship.fuel += scooped;
    addLog(log, formatClock(state.time),
      `${site.name}: scooped +${Math.round(scooped)} fuel. Tank ${Math.round(ship.fuel)}.`, 'good');
  }
  if (site.kind === 'jungle') {
    const patched = Math.min(100 - ship.hull, 34);
    ship.hull += patched;
    addLog(log, formatClock(state.time),
      `Kess-Ochu: biomass patched +${Math.round(patched)} hull.`, 'good');
  }
  if (site.kind === 'derelict') {
    ship.credits += 25;
    const patched = Math.min(100 - ship.hull, 20);
    ship.hull += patched;
    addLog(log, formatClock(state.time),
      "Wren's Grave: salvaged spares (+25 credits, +hull).", 'good');
  }
  if (site.kind === 'desert' || site.kind === 'crystal') {
    ship.hull = Math.max(0, ship.hull - 7);
    addLog(log, formatClock(state.time),
      `${site.name}: harsh landing, hull -7. Now ${Math.round(ship.hull)}.`, 'bad');
  }
  if (site.kind === 'anomaly' || site.kind === 'umbra') {
    const burn = site.kind === 'umbra' ? 14 : 9;
    ship.hull = Math.max(0, ship.hull - burn);
    addLog(log, formatClock(state.time),
      `${site.name}: radiation burn, hull -${burn}. Now ${Math.round(ship.hull)}.`, 'bad');
  }

  state.sfx.push(firstChart ? 'discover' : 'dock');
  maybeRaiseDistress(state);
  return true;
}

function chartWorld(state, site, data, ore) {
  const { ship, log } = state;
  site.charted = true;
  site.scanned = true;
  ship.data += data;
  const taken = gainOre(state, ore);
  addLog(log, formatClock(state.time),
    `★ CHARTED ${site.name}: +${data} data, +${taken} ore.`, 'good');
  addLog(log, formatClock(state.time), site.log, 'info');
  state.banner = { text: `★ ${site.name} charted  +${data} data`, until: state.time + 3.2 };
}

// After two charts a distress beacon lights far away: rescue pays well and
// drags the route off its comfortable loop.
function maybeRaiseDistress(state) {
  if (state.distress || chartedCount(state.world) < 2) return;
  state.distress = { x: 762, y: 646, expires: state.time + 95, rescued: false };
  addLog(state.log, formatClock(state.time),
    'Distress beacon, far south-east! Rescue pays 60 credits + 12 data.', 'scan');
}

export function checkDistress(state) {
  const d = state.distress;
  if (!d || d.rescued) return;
  if (state.time > d.expires) {
    state.distress = null;
    addLog(state.log, formatClock(state.time), 'The distress beacon went silent.', 'bad');
    return;
  }
  if (Math.hypot(state.ship.x - d.x, state.ship.y - d.y) < 44) {
    d.rescued = true;
    state.ship.credits += 60;
    state.ship.data += 12;
    state.banner = { text: 'Rescue complete  +60 credits  +12 data', until: state.time + 3.2 };
    addLog(state.log, formatClock(state.time),
      'Rescued the beacon crew. +60 credits, +12 data.', 'good');
    state.sfx.push('discover');
  }
}

export function checkStranded(state) {
  const { ship } = state;
  if (state.phase !== 'playing') return;
  if (ship.hull <= 0) {
    state.phase = 'lost';
    state.loseReason = 'Hull breached. The Reach keeps another chart.';
  } else if (ship.fuel <= 0 && Math.hypot(ship.vx, ship.vy) < 6) {
    state.phase = 'lost';
    state.loseReason = 'Out of fuel and drifting. Always keep the fare home.';
  }
}
