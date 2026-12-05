// The survey ship Vesper: thrust, drift, gravity wells and belt damage.
// She keeps her velocity — burning fuel to stop is part of the route maths.
import { MAP, SHIP, ECONOMY } from './config.js';
import { allSites } from './world.js';

export function createShip(home) {
  return {
    x: home.x + 46, y: home.y - 30,
    vx: 26, vy: -14,
    angle: -0.5,
    fuel: ECONOMY.startFuel,
    hull: ECONOMY.startHull,
    ore: 0,
    data: 0,
    credits: ECONOMY.startCredits,
    thrusting: false,
    boosting: false,
    braking: false,
    trail: [],
  };
}

export function speedOf(ship) {
  return Math.hypot(ship.vx, ship.vy);
}

// input: {ax, ay} desired thrust direction (unit-ish), boost, brake flags.
export function stepShip(ship, world, input, dt, events) {
  ship.thrusting = false;
  ship.boosting = false;
  ship.braking = false;

  const wantThrust = (input.ax !== 0 || input.ay !== 0) && ship.fuel > 0;
  if (wantThrust) {
    const boost = input.boost && ship.fuel > 0;
    const power = SHIP.thrust * (boost ? SHIP.boostMultiplier : 1);
    const len = Math.hypot(input.ax, input.ay) || 1;
    ship.vx += (input.ax / len) * power * dt;
    ship.vy += (input.ay / len) * power * dt;
    ship.angle = Math.atan2(input.ay, input.ax);
    ship.fuel = Math.max(0, ship.fuel -
      (boost ? ECONOMY.boostFuelPerSecond : ECONOMY.thrustFuelPerSecond) * dt);
    ship.thrusting = true;
    ship.boosting = boost;
  } else if (speedOf(ship) > 4) {
    ship.angle = Math.atan2(ship.vy, ship.vx);
  }

  if (input.brake && ship.fuel > 0 && speedOf(ship) > 1) {
    const keep = Math.max(0, 1 - SHIP.brakePerSecond * dt);
    ship.vx *= keep;
    ship.vy *= keep;
    ship.fuel = Math.max(0, ship.fuel - ECONOMY.brakeFuelPerSecond * dt);
    ship.braking = true;
  }

  // Gravity wells: close passes bend the course; Hollow Meridian bites.
  for (const site of allSites(world)) {
    const dx = site.x - ship.x;
    const dy = site.y - ship.y;
    const dist = Math.max(46, Math.hypot(dx, dy));
    if (dist < 190) {
      const pull = (site.gravity * 900) / (dist * dist);
      ship.vx += (dx / dist) * pull * dt * 10;
      ship.vy += (dy / dist) * pull * dt * 10;
    }
  }

  const drag = Math.max(0, 1 - SHIP.dragPerSecond * dt);
  ship.vx *= drag;
  ship.vy *= drag;
  const speed = speedOf(ship);
  if (speed > SHIP.maxSpeed) {
    ship.vx = (ship.vx / speed) * SHIP.maxSpeed;
    ship.vy = (ship.vy / speed) * SHIP.maxSpeed;
  }

  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;

  // Chart edge: soft bounce off the surveyed boundary.
  const minX = MAP.x + 18, maxX = MAP.x + MAP.width - 18;
  const minY = MAP.y + 18, maxY = MAP.y + MAP.height - 18;
  if (ship.x < minX) { ship.x = minX; ship.vx = Math.abs(ship.vx) * 0.55; }
  if (ship.x > maxX) { ship.x = maxX; ship.vx = -Math.abs(ship.vx) * 0.55; }
  if (ship.y < minY) { ship.y = minY; ship.vy = Math.abs(ship.vy) * 0.55; }
  if (ship.y > maxY) { ship.y = maxY; ship.vy = -Math.abs(ship.vy) * 0.55; }

  // Shard belts scrape the hull and slow the ship — the shortcut has a price.
  for (const belt of world.belts) {
    const dx = ship.x - belt.x;
    const dy = ship.y - belt.y;
    const lx = dx * Math.cos(-belt.angle) - dy * Math.sin(-belt.angle);
    const ly = dx * Math.sin(-belt.angle) + dy * Math.cos(-belt.angle);
    const inside = (lx * lx) / (belt.rx * belt.rx) + (ly * ly) / (belt.ry * belt.ry) < 1;
    if (inside && speed > 55) {
      ship.hull = Math.max(0, ship.hull - 6.5 * dt);
      ship.vx *= 1 - 0.5 * dt;
      ship.vy *= 1 - 0.5 * dt;
      events.push({ type: 'belt-scrape' });
    }
  }

  ship.trail.push({ x: ship.x, y: ship.y, thrust: ship.thrusting });
  if (ship.trail.length > 42) ship.trail.shift();
}
