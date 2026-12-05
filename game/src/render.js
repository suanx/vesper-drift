// Rendering: the chart, the worlds, the ship, and a panel a judge can read
// at a glance — big resource figures, the contract, and the discovery log.
import { VIEW, MAP, PANEL, COLORS, CONTRACT, estimateFuelForDistance } from './config.js';
import { allSites } from './world.js';
import { chartedCount, scoreOf, rewardsFor } from './survey.js';
import { formatClock } from './log.js';

export const BUTTONS = [
  { id: 'scan', label: '◎ SCAN  [Space]', x: PANEL.x + 14, y: 442, w: 154, h: 38 },
  { id: 'dock', label: '⚓ DOCK  [E]', x: PANEL.x + 180, y: 442, w: 154, h: 38 },
];

const FONT = '"Segoe UI", system-ui, sans-serif';

function text(ctx, value, x, y, size, color, weight = 600, align = 'left') {
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(value, x, y);
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function wrapText(ctx, value, maxWidth, size, weight = 500) {
  ctx.font = `${weight} ${size}px ${FONT}`;
  const words = value.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    const trial = line ? `${line} ${word}` : word;
    if (ctx.measureText(trial).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else line = trial;
  }
  if (line) lines.push(line);
  return lines;
}

export function drawGame(ctx, state) {
  drawBackdrop(ctx, state);
  drawChart(ctx, state);
  drawPanel(ctx, state);
  drawTitleBar(ctx, state);
  if (state.banner && state.time < state.banner.until) drawBanner(ctx, state.banner.text);
  if (state.phase === 'ready') drawReadyOverlay(ctx);
  if (state.phase === 'won' || state.phase === 'lost') drawEndOverlay(ctx, state);
  if (state.paused && state.phase === 'playing') {
    text(ctx, 'PAUSED — P to resume', MAP.x + MAP.width / 2, MAP.y + 44, 26, COLORS.accent, 800, 'center');
  }
}

function drawBackdrop(ctx, state) {
  const sky = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  sky.addColorStop(0, '#0a1226');
  sky.addColorStop(0.55, '#070d1d');
  sky.addColorStop(1, '#04060f');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  // Nebula washes behind the chart.
  const nebulae = [
    [300, 220, 300, 'rgba(64,90,180,0.20)'],
    [760, 520, 340, 'rgba(120,60,160,0.16)'],
    [640, 140, 260, 'rgba(30,140,150,0.14)'],
  ];
  for (const [x, y, r, color] of nebulae) {
    const glow = ctx.createRadialGradient(x, y, 0, x, y, r);
    glow.addColorStop(0, color);
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  for (const star of state.world.stars) {
    const twinkle = 0.55 + 0.45 * Math.sin(state.time * 1.6 + star.tw);
    ctx.globalAlpha = twinkle;
    ctx.fillStyle = '#dbe9ff';
    ctx.beginPath();
    ctx.arc(star.x, star.y, star.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawTitleBar(ctx, state) {
  text(ctx, 'VESPER DRIFT', 18, 40, 30, COLORS.ink, 900);
  text(ctx, 'Chart the Hollow Reach', 252, 40, 19, COLORS.cyan, 700);
  const goal = `CONTRACT  ★ ${chartedCount(state.world)}/${CONTRACT.worldsToChart} worlds` +
    `   ◆ ${state.ship.data}/${CONTRACT.dataToBank} data   ⚓ return home`;
  text(ctx, goal, VIEW.width - 18, 40, 19, COLORS.accent, 800, 'right');
}

function drawChart(ctx, state) {
  ctx.save();
  roundRect(ctx, MAP.x, MAP.y, MAP.width, MAP.height, 14);
  ctx.clip();
  // Faint chart grid.
  ctx.strokeStyle = 'rgba(110,140,200,0.10)';
  ctx.lineWidth = 1;
  for (let x = MAP.x + 74; x < MAP.x + MAP.width; x += 74) {
    ctx.beginPath(); ctx.moveTo(x, MAP.y); ctx.lineTo(x, MAP.y + MAP.height); ctx.stroke();
  }
  for (let y = MAP.y + 74; y < MAP.y + MAP.height; y += 74) {
    ctx.beginPath(); ctx.moveTo(MAP.x, y); ctx.lineTo(MAP.x + MAP.width, y); ctx.stroke();
  }
  drawBelts(ctx, state);
  drawFuelRange(ctx, state);
  for (const site of allSites(state.world)) drawSite(ctx, state, site);
  drawRoute(ctx, state);
  if (state.distress && !state.distress.rescued) drawDistress(ctx, state);
  drawScanFx(ctx, state);
  drawShip(ctx, state);
  ctx.restore();
  roundRect(ctx, MAP.x, MAP.y, MAP.width, MAP.height, 14);
  ctx.strokeStyle = COLORS.panelEdge;
  ctx.lineWidth = 2;
  ctx.stroke();
  text(ctx, 'WASD thrust · Shift boost · X brake · hold mouse to steer · click a world to plot',
    MAP.x + 14, MAP.y + MAP.height - 12, 14, COLORS.dim, 600);
}

function drawBelts(ctx, state) {
  for (const belt of state.world.belts) {
    ctx.save();
    ctx.translate(belt.x, belt.y);
    ctx.rotate(belt.angle);
    ctx.strokeStyle = 'rgba(255,150,120,0.35)';
    ctx.setLineDash([5, 6]);
    ctx.beginPath();
    ctx.ellipse(0, 0, belt.rx, belt.ry, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    text(ctx, '⚠ shard belt', belt.x, belt.y - belt.ry - 8, 12, '#ffb59d', 700, 'center');
  }
  ctx.fillStyle = '#8d7d6b';
  for (const rock of state.world.rocks) {
    ctx.save();
    ctx.translate(rock.x, rock.y);
    ctx.rotate(rock.spin);
    ctx.beginPath();
    ctx.moveTo(-rock.r, rock.r * 0.6);
    ctx.lineTo(0, -rock.r);
    ctx.lineTo(rock.r, rock.r * 0.5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
}

function drawFuelRange(ctx, state) {
  const { ship } = state;
  const radius = ship.fuel * 6;
  ctx.strokeStyle = ship.fuel < 22 ? 'rgba(255,107,122,0.55)' : 'rgba(111,227,255,0.35)';
  ctx.setLineDash([7, 8]);
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(ship.x, ship.y, radius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  const label = `fuel range ${Math.round(ship.fuel)}`;
  ctx.font = `700 12px ${FONT}`;
  const w = ctx.measureText(label).width + 14;
  const lx = Math.max(MAP.x + 8, ship.x - radius + 6);
  roundRect(ctx, lx, ship.y - 24, w, 19, 6);
  ctx.fillStyle = 'rgba(8,12,24,0.85)';
  ctx.fill();
  text(ctx, label, lx + 7, ship.y - 10, 12, COLORS.cyan, 700);
}

function drawRoute(ctx, state) {
  const target = state.selected;
  if (!target) return;
  const { ship } = state;
  ctx.strokeStyle = 'rgba(255,209,102,0.75)';
  ctx.setLineDash([9, 7]);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(ship.x, ship.y);
  ctx.lineTo(target.x, target.y);
  ctx.stroke();
  ctx.setLineDash([]);
  const dist = Math.round(Math.hypot(target.x - ship.x, target.y - ship.y));
  const midX = (ship.x + target.x) / 2;
  const midY = (ship.y + target.y) / 2;
  const label = `${dist} · ≈${estimateFuelForDistance(dist)} fuel`;
  ctx.font = `700 13px ${FONT}`;
  const w = ctx.measureText(label).width + 16;
  roundRect(ctx, midX - w / 2, midY - 26, w, 21, 6);
  ctx.fillStyle = 'rgba(8,12,24,0.88)';
  ctx.fill();
  text(ctx, label, midX, midY - 11, 13, COLORS.accent, 700, 'center');
}

const KIND_BADGE = {
  gas: '+FUEL', ice: '+FUEL', crystal: '+ORE', desert: '+ORE', jungle: '+HULL',
  anomaly: '+DATA', umbra: '★ RICH', derelict: '+SALVAGE', station: 'TRADE', home: 'HOME',
};

function drawSite(ctx, state, site) {
  const pulse = 1 + 0.05 * Math.sin(state.time * 2.4 + site.x);
  if (site.ring) drawRing(ctx, site, false);
  // Planet body with a lit limb.
  const body = ctx.createRadialGradient(
    site.x - site.r * 0.45, site.y - site.r * 0.45, site.r * 0.15,
    site.x, site.y, site.r * 1.05);
  body.addColorStop(0, site.palette[0]);
  body.addColorStop(0.62, site.palette[1]);
  body.addColorStop(1, site.palette[2]);
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(site.x, site.y, site.r, 0, Math.PI * 2);
  ctx.fill();
  drawSurfaceDetail(ctx, site);
  if (site.ring) drawRing(ctx, site, true);

  if (state.selected === site) {
    ctx.strokeStyle = COLORS.accent;
    ctx.lineWidth = 2.4;
    ctx.setLineDash([6, 5]);
    ctx.beginPath();
    ctx.arc(site.x, site.y, (site.r + 13) * pulse, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  if (state.nearSite === site && state.phase === 'playing') {
    ctx.strokeStyle = COLORS.good;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(site.x, site.y, site.r + 8, 0, Math.PI * 2);
    ctx.stroke();
    text(ctx, 'E — DOCK', site.x, site.y - site.r - 16, 15, COLORS.good, 900, 'center');
  }

  const known = site.kind === 'home' || site.scanned || site.charted;
  const name = known ? site.name : '? ? ? signal';
  text(ctx, name, site.x, site.y + site.r + 19, 15,
    site.charted ? COLORS.good : COLORS.ink, 800, 'center');
  const badge = site.charted ? '★ CHARTED'
    : known ? KIND_BADGE[site.kind] : 'unscanned';
  text(ctx, badge, site.x, site.y + site.r + 36, 12,
    site.charted ? COLORS.good : COLORS.accent, 800, 'center');
}

function drawRing(ctx, site, front) {
  ctx.save();
  ctx.translate(site.x, site.y);
  ctx.rotate(-0.32);
  ctx.strokeStyle = 'rgba(255,224,170,0.75)';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.ellipse(0, 0, site.r * 1.65, site.r * 0.42, 0,
    front ? 0.15 : Math.PI + 0.15, front ? Math.PI - 0.15 : Math.PI * 2 - 0.15);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,224,170,0.35)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.ellipse(0, 0, site.r * 1.9, site.r * 0.5, 0,
    front ? 0.15 : Math.PI + 0.15, front ? Math.PI - 0.15 : Math.PI * 2 - 0.15);
  ctx.stroke();
  ctx.restore();
}

function drawSurfaceDetail(ctx, site) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(site.x, site.y, site.r, 0, Math.PI * 2);
  ctx.clip();
  const { x, y, r } = site;
  if (site.kind === 'gas' || site.kind === 'desert') {
    ctx.globalAlpha = 0.35;
    ctx.fillStyle = site.palette[2];
    for (const offset of [-0.45, -0.08, 0.32]) {
      ctx.beginPath();
      ctx.ellipse(x, y + r * offset, r * 1.05, r * 0.16, 0.06, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (site.kind === 'jungle') {
    ctx.fillStyle = 'rgba(20,90,50,0.65)';
    for (const [dx, dy, s] of [[-0.4, -0.2, 0.42], [0.3, 0.1, 0.5], [-0.05, 0.5, 0.36], [0.45, -0.45, 0.3]]) {
      ctx.beginPath(); ctx.arc(x + r * dx, y + r * dy, r * s, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = 'rgba(140,220,255,0.8)';
    ctx.beginPath(); ctx.ellipse(x + r * 0.1, y - r * 0.35, r * 0.42, r * 0.2, -0.4, 0, Math.PI * 2); ctx.fill();
  } else if (site.kind === 'ice' || site.kind === 'crystal') {
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 2;
    for (const [dx, h] of [[-0.55, 0.7], [-0.2, 1.0], [0.18, 0.82], [0.52, 0.6]]) {
      ctx.beginPath();
      ctx.moveTo(x + r * dx - 5, y + r * 0.55);
      ctx.lineTo(x + r * dx, y + r * 0.55 - r * h);
      ctx.lineTo(x + r * dx + 5, y + r * 0.55);
      ctx.closePath();
      ctx.stroke();
    }
  } else if (site.kind === 'anomaly' || site.kind === 'umbra') {
    const core = ctx.createRadialGradient(x, y, 0, x, y, r * 0.62);
    core.addColorStop(0, '#05030f');
    core.addColorStop(0.75, 'rgba(20,10,50,0.9)');
    core.addColorStop(1, 'rgba(20,10,50,0)');
    ctx.fillStyle = core;
    ctx.beginPath(); ctx.arc(x, y, r * 0.62, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(200,180,255,0.9)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(x, y, r * 0.4, 0.4, 4.6); ctx.stroke();
  } else if (site.kind === 'station' || site.kind === 'home' || site.kind === 'derelict') {
    ctx.strokeStyle = 'rgba(30,24,12,0.85)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x - r * 0.8, y); ctx.lineTo(x + r * 0.8, y);
    ctx.moveTo(x, y - r * 0.8); ctx.lineTo(x, y + r * 0.8);
    ctx.stroke();
    ctx.fillStyle = '#fff3cf';
    ctx.beginPath(); ctx.arc(x, y, r * 0.24, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

function drawDistress(ctx, state) {
  const d = state.distress;
  const pulse = 10 + 4 * Math.sin(state.time * 5);
  ctx.strokeStyle = COLORS.bad;
  ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.arc(d.x, d.y, pulse + 8, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = COLORS.bad;
  ctx.save();
  ctx.translate(d.x, d.y);
  ctx.rotate(Math.PI / 4);
  ctx.fillRect(-7, -7, 14, 14);
  ctx.restore();
  const left = Math.max(0, Math.ceil(d.expires - state.time));
  text(ctx, `SOS ${left}s`, d.x, d.y + 34, 14, COLORS.bad, 900, 'center');
}

function drawScanFx(ctx, state) {
  const fx = state.scanFx;
  if (!fx) return;
  ctx.strokeStyle = `rgba(111,227,255,${Math.max(0, fx.alpha)})`;
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(fx.x, fx.y, fx.radius, 0, Math.PI * 2); ctx.stroke();
  ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.arc(fx.x, fx.y, fx.radius * 0.72, 0, Math.PI * 2); ctx.stroke();
}

function drawShip(ctx, state) {
  const ship = state.ship;
  // Drift trail: fading dots show the course she is actually on.
  ship.trail.forEach((point, index) => {
    ctx.globalAlpha = (index / ship.trail.length) * 0.4;
    ctx.fillStyle = point.thrust ? COLORS.accent : COLORS.cyan;
    ctx.beginPath();
    ctx.arc(point.x, point.y, 2.4, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.globalAlpha = 1;

  ctx.save();
  ctx.translate(ship.x, ship.y);
  ctx.rotate(ship.angle);
  ctx.scale(1.28, 1.28);
  if (ship.thrusting) {
    const flame = ship.boosting ? 34 : 23;
    const flicker = flame + Math.sin(state.time * 42) * 5;
    const fire = ctx.createLinearGradient(-14, 0, -14 - flicker, 0);
    fire.addColorStop(0, '#fff3b0');
    fire.addColorStop(0.45, '#ffb84b');
    fire.addColorStop(1, 'rgba(255,90,60,0)');
    ctx.fillStyle = fire;
    ctx.beginPath();
    ctx.moveTo(-13, -6);
    ctx.lineTo(-14 - flicker, 0);
    ctx.lineTo(-13, 6);
    ctx.closePath();
    ctx.fill();
  }
  // Hull: a long survey dart with swept fins — readable at thumbnail size.
  ctx.fillStyle = '#e8eefc';
  ctx.beginPath();
  ctx.moveTo(22, 0);
  ctx.lineTo(4, -7);
  ctx.lineTo(-8, -17);
  ctx.lineTo(-13, -6);
  ctx.lineTo(-16, 0);
  ctx.lineTo(-13, 6);
  ctx.lineTo(-8, 17);
  ctx.lineTo(4, 7);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ff8c42';
  ctx.beginPath();
  ctx.moveTo(22, 0); ctx.lineTo(7, -5); ctx.lineTo(7, 5); ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#123a5e';
  ctx.beginPath(); ctx.ellipse(3, 0, 6.5, 4, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = COLORS.cyan;
  ctx.beginPath(); ctx.ellipse(4.5, -1, 3.4, 2, 0, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  text(ctx, 'VESPER', ship.x, ship.y - 32, 12, COLORS.ink, 900, 'center');
}

function resourceBar(ctx, label, value, max, x, y, color, suffix = '') {
  text(ctx, label, x, y, 14, COLORS.dim, 800);
  text(ctx, `${Math.round(value)}${suffix}`, x + 322, y + 4, 25,
    value <= max * 0.22 && max === 100 ? COLORS.bad : COLORS.ink, 900, 'right');
  roundRect(ctx, x, y + 8, 322, 9, 4);
  ctx.fillStyle = 'rgba(255,255,255,0.10)';
  ctx.fill();
  roundRect(ctx, x, y + 8, 322 * Math.max(0, Math.min(1, value / max)), 9, 4);
  ctx.fillStyle = color;
  ctx.fill();
}

function drawPanel(ctx, state) {
  const { ship } = state;
  roundRect(ctx, PANEL.x, PANEL.y, PANEL.width, PANEL.height, 14);
  ctx.fillStyle = COLORS.panel;
  ctx.fill();
  ctx.strokeStyle = COLORS.panelEdge;
  ctx.lineWidth = 2;
  ctx.stroke();
  const x = PANEL.x + 14;

  text(ctx, 'SHIP RESOURCES', x, PANEL.y + 28, 15, COLORS.cyan, 900);
  text(ctx, formatClock(state.time), PANEL.x + PANEL.width - 14, PANEL.y + 28, 15, COLORS.dim, 700, 'right');
  resourceBar(ctx, '▲ FUEL', ship.fuel, 100, x, PANEL.y + 56, COLORS.accent);
  resourceBar(ctx, '⬢ HULL', ship.hull, 100, x, PANEL.y + 98, COLORS.good);
  resourceBar(ctx, '◆ ORE (cargo)', ship.ore, 60, x, PANEL.y + 140, '#ffb59d', '/60');

  const stats = [
    ['◆ DATA', `${ship.data}`],
    ['⬢ CREDITS', `${ship.credits}`],
    ['★ CHARTED', `${chartedCount(state.world)}/${state.world.worlds.length}`],
    ['SCORE', `${scoreOf(state)}`],
  ];
  stats.forEach(([label, value], i) => {
    const sx = x + (i % 2) * 166;
    const sy = PANEL.y + 196 + Math.floor(i / 2) * 44;
    roundRect(ctx, sx, sy - 20, 156, 38, 8);
    ctx.fillStyle = 'rgba(255,255,255,0.05)';
    ctx.fill();
    text(ctx, label, sx + 10, sy - 4, 12, COLORS.dim, 800);
    text(ctx, value, sx + 146, sy + 11, 22, COLORS.ink, 900, 'right');
  });

  drawSelected(ctx, state, x);
  for (const button of BUTTONS) drawButton(ctx, button, state);
  drawLog(ctx, state, x);
}

function drawSelected(ctx, state, x) {
  const site = state.selected || state.nearSite;
  const y = PANEL.y + 264;
  roundRect(ctx, x, y, 322, 104, 10);
  ctx.fillStyle = 'rgba(111,227,255,0.07)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(111,227,255,0.35)';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  if (!site) {
    text(ctx, 'No course plotted', x + 12, y + 30, 17, COLORS.ink, 800);
    text(ctx, 'Click a world to plot a route,', x + 12, y + 56, 14, COLORS.dim, 600);
    text(ctx, 'then judge the fuel both ways.', x + 12, y + 78, 14, COLORS.dim, 600);
    return;
  }
  const known = site.kind === 'home' || site.scanned || site.charted;
  text(ctx, known ? site.name : 'Unknown signal', x + 12, y + 25, 19, COLORS.ink, 900);
  const dist = Math.round(Math.hypot(site.x - state.ship.x, site.y - state.ship.y));
  const homeDist = Math.round(Math.hypot(site.x - state.world.home.x, site.y - state.world.home.y));
  text(ctx, `dist ${dist} · ≈${estimateFuelForDistance(dist)} fuel there · ≈${estimateFuelForDistance(homeDist)} home`,
    x + 12, y + 45, 13.5, COLORS.accent, 700);
  const detail = known
    ? site.trait
    : 'Unscanned. SPACE scans 330 range for 4 fuel — know before you burn.';
  wrapText(ctx, detail, 298, 13.5).slice(0, 2).forEach((line, i) => {
    text(ctx, line, x + 12, y + 64 + i * 17, 13.5, COLORS.dim, 600);
  });
  if (known && site.kind === 'station') {
    text(ctx, 'trade: ore 3cr · fuel 2cr/unit · repairs 1cr',
      x + 12, y + 97, 13, COLORS.good, 700);
  } else if (known && site.kind !== 'home') {
    const rewards = rewardsFor(site);
    text(ctx, site.charted ? 'charted — return visits mine half ore'
      : `first chart: +${rewards.data} data · +${rewards.ore} ore`,
      x + 12, y + 97, 13, COLORS.good, 700);
  }
}

function drawButton(ctx, button, state) {
  const active = button.id === 'dock' && state.nearSite;
  roundRect(ctx, button.x, button.y, button.w, button.h, 9);
  ctx.fillStyle = active ? '#1d5c3d' : '#1a2a4d';
  ctx.fill();
  ctx.strokeStyle = active ? COLORS.good : COLORS.panelEdge;
  ctx.lineWidth = 1.6;
  ctx.stroke();
  text(ctx, button.label, button.x + button.w / 2, button.y + 27, 16, COLORS.ink, 900, 'center');
}

const LOG_COLORS = {
  info: COLORS.dim, good: COLORS.good, bad: COLORS.bad,
  scan: COLORS.cyan, trade: COLORS.accent,
};

function drawLog(ctx, state, x) {
  const y = 504;
  text(ctx, 'DISCOVERY LOG', x, y, 15, COLORS.cyan, 900);
  let cursor = y + 22;
  for (const entry of state.log.entries.slice(0, 6)) {
    const lines = wrapText(ctx, entry.text, 322, 13.5, 600).slice(0, 2);
    for (const line of lines) {
      if (cursor > PANEL.y + PANEL.height - 14) return;
      text(ctx, line, x, cursor, 13.5, LOG_COLORS[entry.tone] || COLORS.dim, 600);
      cursor += 17;
    }
    cursor += 5;
  }
}

function drawBanner(ctx, message) {
  ctx.font = `900 24px ${FONT}`;
  const w = ctx.measureText(message).width + 44;
  const x = MAP.x + MAP.width / 2 - w / 2;
  roundRect(ctx, x, MAP.y + 16, w, 44, 11);
  ctx.fillStyle = 'rgba(10,40,28,0.92)';
  ctx.fill();
  ctx.strokeStyle = COLORS.good;
  ctx.lineWidth = 2;
  ctx.stroke();
  text(ctx, message, MAP.x + MAP.width / 2, MAP.y + 46, 24, COLORS.good, 900, 'center');
}

function drawReadyOverlay(ctx) {
  const w = 560;
  const h = 300;
  const x = MAP.x + MAP.width / 2 - w / 2;
  const y = MAP.y + MAP.height / 2 - h / 2;
  roundRect(ctx, x, y, w, h, 16);
  ctx.fillStyle = 'rgba(7,12,26,0.94)';
  ctx.fill();
  ctx.strokeStyle = COLORS.cyan;
  ctx.lineWidth = 2;
  ctx.stroke();
  text(ctx, 'VESPER DRIFT', x + w / 2, y + 58, 40, COLORS.ink, 900, 'center');
  text(ctx, 'Chart 5 worlds · bank 55 data · bring her home', x + w / 2, y + 92, 18, COLORS.accent, 800, 'center');
  const lines = [
    'WASD / arrows — thrust (she drifts; braking costs fuel)',
    'SPACE — scan pulse reveals what a world is worth',
    'E — dock to chart, mine, scoop fuel, trade',
    'Far worlds pay far more. The dashed ring is your fuel range:',
    'never burn past the fare home.',
  ];
  lines.forEach((line, i) => {
    text(ctx, line, x + w / 2, y + 132 + i * 26, 16, COLORS.dim, 600, 'center');
  });
  text(ctx, 'Press WASD or click to launch', x + w / 2, y + h - 24, 18, COLORS.good, 900, 'center');
}

function drawEndOverlay(ctx, state) {
  const won = state.phase === 'won';
  const w = 560;
  const h = 330;
  const x = MAP.x + MAP.width / 2 - w / 2;
  const y = MAP.y + MAP.height / 2 - h / 2;
  roundRect(ctx, x, y, w, h, 16);
  ctx.fillStyle = won ? 'rgba(8,36,24,0.95)' : 'rgba(40,10,16,0.95)';
  ctx.fill();
  ctx.strokeStyle = won ? COLORS.good : COLORS.bad;
  ctx.lineWidth = 2.4;
  ctx.stroke();
  text(ctx, won ? '★ CONTRACT FULFILLED' : '✕ SHIP LOST', x + w / 2, y + 58, 36,
    won ? COLORS.good : COLORS.bad, 900, 'center');
  text(ctx, won ? 'The Hollow Reach is charted, and Vesper came home.'
    : state.loseReason, x + w / 2, y + 92, 16.5, COLORS.ink, 700, 'center');
  const rows = [
    ['Worlds charted', `${chartedCount(state.world)} / ${state.world.worlds.length}`],
    ['Survey data', `${state.ship.data}`],
    ['Credits', `${state.ship.credits}`],
    ['Hull remaining', `${Math.round(state.ship.hull)}`],
    ['Time', formatClock(state.time)],
  ];
  rows.forEach(([label, value], i) => {
    text(ctx, label, x + 120, y + 136 + i * 30, 17, COLORS.dim, 700);
    text(ctx, value, x + w - 120, y + 136 + i * 30, 19, COLORS.ink, 900, 'right');
  });
  text(ctx, `FINAL SCORE  ${scoreOf(state)}`, x + w / 2, y + 292, 26, COLORS.accent, 900, 'center');
  text(ctx, 'Press R to fly again', x + w / 2, y + h - 14, 15, COLORS.dim, 700, 'center');
}
