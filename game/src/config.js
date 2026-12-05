// Vesper Drift tuning: one place for the numbers that make a route a decision.
export const VIEW = { width: 1280, height: 720 };
export const MAP = { x: 16, y: 66, width: 884, height: 638 };
export const PANEL = { x: 914, y: 66, width: 350, height: 638 };

export const SHIP = {
  thrust: 150,          // px/s^2 while a thruster key (or the mouse) is held
  boostMultiplier: 1.9, // Shift: faster, and it drinks fuel
  dragPerSecond: 0.16,  // light drag only — the ship mostly drifts
  brakePerSecond: 2.6,  // X / BRAKE button bleeds velocity, costs a little fuel
  maxSpeed: 260,
  radius: 13,
};

export const ECONOMY = {
  startFuel: 72,
  startHull: 100,
  startCredits: 30,
  thrustFuelPerSecond: 6.0,
  boostFuelPerSecond: 14.0,
  brakeFuelPerSecond: 1.2,
  scanFuel: 4,
  scanRange: 330,
  dockRange: 58,
  orePriceAtHome: 4,      // credits per ore when you dock at the home beacon
  fuelPriceAtHome: 1,     // credits per fuel unit, bought automatically on docking
  fuelPriceAtStation: 2,  // Lowlight Station charges double — plan the route
  repairPricePerHull: 1,
  cargoCap: 60,
};

// The contract: chart this many worlds, bank this much survey data, come home.
export const CONTRACT = { worldsToChart: 5, dataToBank: 55 };

// Rough fuel to cross a distance at cruise, shown next to a selected world so
// the player can judge "can I get there AND back?" before committing.
export function estimateFuelForDistance(distance) {
  return Math.max(1, Math.round(distance / 26));
}

export const COLORS = {
  ink: '#eaf2ff',
  dim: '#93a7c9',
  faint: '#5d7196',
  panel: 'rgba(13,20,38,0.92)',
  panelEdge: '#2b3d63',
  accent: '#ffd166',
  good: '#5ee8a6',
  bad: '#ff6b7a',
  cyan: '#6fe3ff',
  violet: '#b79cff',
};
