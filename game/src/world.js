// Starlight Survey — the rules and state, with no drawing and no browser in
// it: the survey ship (thrust, drift, fuel), the star system (home station
// plus seven named planets, each hiding a resource), scanning, the discovery
// log, mission time in sols, rescue after running dry, and the win condition
// (survey every site, then fly home). step() advances one fixed step and
// returns what happened as bit flags, so the caller can react with sound or
// a screen change without the world knowing about either.
import { FIELD, FUEL, HOME, PLANET_COUNT, SCAN, SHIP, SOL_SECONDS } from './config.js';
import { range } from './random.js';

export const EVENT_SCAN = 1;
export const EVENT_COMPLETE = 2;
export const EVENT_STRANDED = 4;
export const EVENT_RESCUED = 8;
export const EVENT_REFUEL = 16;
export const EVENT_RICH = 32;

// Original survey sites. Each entry is a place worth flying to: a name, a
// colour, a find, and the Helium-3 and survey value it is worth.
const SITE_DEFS = [
  { name: "Kepler's Rest", colour: '#e07856', find: 'Crystal caves', helium: 18, value: 240 },
  { name: 'Ember-9', colour: '#f59e0b', find: 'Magma vents', helium: 22, value: 310 },
  { name: 'Tidepool', colour: '#38bdf8', find: 'Brine seas', helium: 14, value: 190 },
  { name: 'Verdant Hollow', colour: '#4ade80', find: 'Spore forests', helium: 16, value: 220 },
  { name: 'Cinder Drift', colour: '#a78bfa', find: 'Ash dunes', helium: 12, value: 170 },
  { name: 'Frostfall Reach', colour: '#bae6fd', find: 'Ice caverns', helium: 20, value: 280 },
  { name: 'Lumen Reef', colour: '#f472b6', find: 'Glow coral', helium: 24, value: 340 },
];

// Fixed, hand-placed anchor spots (jittered by the seed) so the map always
// reads as a spread-out system with far sites worth the fuel to reach.
const SITE_SPOTS = [
  { x: 430, y: 170 }, { x: 700, y: 120 }, { x: 980, y: 200 },
  { x: 1120, y: 470 }, { x: 830, y: 560 }, { x: 520, y: 580 },
  { x: 330, y: 330 },
];

function distance(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

export function createWorld(random) {
  const stars = [];
  for (let i = 0; i < 170; i += 1) {
    stars.push({ x: random() * FIELD.width, y: random() * FIELD.height, r: 0.6 + random() * 1.7, tw: random() * Math.PI * 2 });
  }
  const planets = SITE_DEFS.slice(0, PLANET_COUNT).map((def, i) => {
    const spot = SITE_SPOTS[i];
    return {
      name: def.name, colour: def.colour, find: def.find,
      helium: def.helium, value: def.value,
      x: spot.x + range(random, -36, 36), y: spot.y + range(random, -30, 30),
      radius: 26 + Math.floor(random() * 12),
      ring: random() < 0.45, scanned: false,
    };
  });
  const ship = { x: HOME.x + 70, y: HOME.y, vx: 0, vy: 0, angle: 0, thrusting: false };
  const state = {
    ship, planets, stars,
    log: [], helium: 0, surveyValue: 0, fuel: FUEL.max,
    elapsed: 0, scannedCount: 0, status: 'title',
    scanCooldown: 0, scanRing: 0, scanRingX: 0, scanRingY: 0,
    rescueTimer: 0, bestValue: 0, message: '',
  };

  function logLine(text) {
    state.log.unshift(text);
    if (state.log.length > 7) state.log.length = 7;
  }

  function reset() {
    ship.x = HOME.x + 70; ship.y = HOME.y; ship.vx = 0; ship.vy = 0; ship.angle = 0; ship.thrusting = false;
    for (const p of planets) p.scanned = false;
    state.log = ['Survey launched from Hearth Station.', 'Scan a planet up close to reveal its find.'];
    state.helium = 0; state.surveyValue = 0; state.fuel = FUEL.max;
    state.elapsed = 0; state.scannedCount = 0; state.status = 'title';
    state.scanCooldown = 0; state.scanRing = 0; state.rescueTimer = 0; state.message = '';
  }

  function sol() {
    return 1 + Math.floor(state.elapsed / SOL_SECONDS);
  }

  function nearestUnscanned() {
    let best = null; let bestD = Infinity;
    for (const p of planets) {
      if (p.scanned) continue;
      const d = distance(ship.x, ship.y, p.x, p.y);
      if (d < bestD) { bestD = d; best = p; }
    }
    return best;
  }

  // Scan the closest planet in range. A rich find changes the next move:
  // it is worth the fuel to detour for a high-value site before heading home.
  function tryScan() {
    if (state.scanCooldown > 0 || state.status !== 'play') return 0;
    let target = null; let bestD = Infinity;
    for (const p of planets) {
      if (p.scanned) continue;
      const d = distance(ship.x, ship.y, p.x, p.y);
      if (d < SCAN.range + p.radius && d < bestD) { bestD = d; target = p; }
    }
    if (!target) {
      state.scanCooldown = 0.3;
      state.message = 'Nothing in scan range — fly closer to a planet.';
      return 0;
    }
    target.scanned = true;
    state.scannedCount += 1;
    state.helium += target.helium;
    state.surveyValue += target.value;
    state.scanCooldown = SCAN.cooldown;
    state.scanRing = SCAN.ringSeconds; state.scanRingX = target.x; state.scanRingY = target.y;
    logLine(`Found: ${target.find} on ${target.name} (+${target.helium} He-3)`);
    state.message = `${target.name} surveyed! +${target.helium} He-3, +${target.value} value.`;
    let events = EVENT_SCAN;
    if (target.helium >= 20) events |= EVENT_RICH;
    if (state.scannedCount >= planets.length) {
      logLine('All sites surveyed — return to Hearth Station!');
      state.message = 'All 7 sites surveyed! Return home to finish.';
    }
    return events;
  }

  /**
   * One fixed step. `thrust` is a {x, y} vector (length 0..1) from keyboard
   * or from the click-to-fly autopilot; `wantScan` requests a scan.
   */
  function step(dt, thrust, wantScan) {
    let events = 0;
    if (state.status === 'stranded') {
      state.rescueTimer -= dt;
      state.elapsed += dt;
      if (state.rescueTimer <= 0) {
        ship.x = HOME.x + 70; ship.y = HOME.y; ship.vx = 0; ship.vy = 0;
        state.fuel = FUEL.rescueRefill;
        state.status = 'play';
        logLine('Rescue tug towed you home (-1 sol, fuel 60).');
        state.message = 'Rescued! Fuel refilled to 60. Survey on.';
        events |= EVENT_RESCUED;
      }
      return events;
    }
    if (state.status !== 'play') {
      // Title backdrop: the ship drifts gently so the map feels alive.
      ship.x += Math.sin(state.elapsed * 0.4) * 6 * dt;
      ship.y += Math.cos(state.elapsed * 0.3) * 4 * dt;
      state.elapsed += dt;
      return 0;
    }
    state.elapsed += dt;
    if (state.scanCooldown > 0) state.scanCooldown -= dt;
    if (state.scanRing > 0) state.scanRing -= dt;

    const mag = Math.min(1, Math.hypot(thrust.x, thrust.y));
    const hasFuel = state.fuel > 0;
    ship.thrusting = mag > 0.05 && hasFuel;
    if (ship.thrusting) {
      const nx = thrust.x / (Math.hypot(thrust.x, thrust.y) || 1);
      const ny = thrust.y / (Math.hypot(thrust.x, thrust.y) || 1);
      ship.vx += nx * SHIP.thrust * mag * dt;
      ship.vy += ny * SHIP.thrust * mag * dt;
      ship.angle = Math.atan2(ny, nx);
      state.fuel = Math.max(0, state.fuel - SHIP.fuelPerSecond * mag * dt);
    } else {
      state.fuel = Math.max(0, state.fuel - SHIP.idleFuelPerSecond * dt);
    }
    // Drift: velocity decays slowly, so stopping takes planning.
    const drag = Math.max(0, 1 - SHIP.drag * dt);
    ship.vx *= drag; ship.vy *= drag;
    const speed = Math.hypot(ship.vx, ship.vy);
    if (speed > SHIP.maxSpeed) { ship.vx *= SHIP.maxSpeed / speed; ship.vy *= SHIP.maxSpeed / speed; }
    ship.x += ship.vx * dt;
    ship.y += ship.vy * dt;
    // Soft bounce off the map edge.
    if (ship.x < 20) { ship.x = 20; ship.vx = Math.abs(ship.vx) * 0.5; }
    if (ship.x > FIELD.width - 20) { ship.x = FIELD.width - 20; ship.vx = -Math.abs(ship.vx) * 0.5; }
    if (ship.y < 20) { ship.y = 20; ship.vy = Math.abs(ship.vy) * 0.5; }
    if (ship.y > FIELD.height - 20) { ship.y = FIELD.height - 20; ship.vy = -Math.abs(ship.vy) * 0.5; }

    if (wantScan) events |= tryScan();

    // Refuel at home: docking near Hearth Station refills the tank.
    const homeD = distance(ship.x, ship.y, HOME.x, HOME.y);
    if (homeD < HOME.dockRange && state.fuel < FUEL.max) {
      state.fuel = Math.min(FUEL.max, state.fuel + FUEL.refuelPerSecond * dt);
      events |= EVENT_REFUEL;
      if (state.scannedCount >= planets.length) {
        state.status = 'complete';
        state.bestValue = Math.max(state.bestValue, state.surveyValue);
        logLine(`Mission complete! Survey value ${state.surveyValue}, He-3 ${state.helium}.`);
        events |= EVENT_COMPLETE;
        return events;
      }
    }

    if (state.fuel <= 0 && state.status === 'play') {
      state.status = 'stranded';
      state.rescueTimer = 2.0;
      state.elapsed += SOL_SECONDS; // rescue costs a whole sol
      logLine('Out of fuel! Rescue tug on its way (-1 sol).');
      state.message = 'Out of fuel — rescue tug incoming…';
      events |= EVENT_STRANDED;
    }
    return events;
  }

  reset();
  return { state, reset, step, tryScan, sol, nearestUnscanned, planets, ship };
}
