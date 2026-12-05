// Starlight Survey — the screenshot scenes behind ?shot=start|play|end.
// Each one plays the real rules forward from a fresh world with a simple
// autopilot (thrust toward the nearest unsurveyed planet, scan on arrival,
// then head for the next), so every frame is what a real game looks like
// and the same seed always gives the same frame.
import { STEP } from './config.js';
import { EVENT_COMPLETE, EVENT_SCAN } from './world.js';
import { SCREEN_COMPLETE, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 4;
const PLAY_SECONDS = 55;

/** Thrust vector toward a point: aim for a velocity that shrinks as the
 *  ship closes in, so it brakes and settles instead of overshooting. */
function steerToward(world, tx, ty) {
  const s = world.state.ship;
  const dx = tx - s.x; const dy = ty - s.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 12) return { x: 0, y: 0 };
  const speed = Math.min(300, dist * 1.4);
  const wantVx = (dx / dist) * speed;
  const wantVy = (dy / dist) * speed;
  const ax = wantVx - s.vx; const ay = wantVy - s.vy;
  const len = Math.hypot(ax, ay);
  if (len < 1) return { x: 0, y: 0 };
  const mag = Math.min(1, len / 160);
  return { x: (ax / len) * mag, y: (ay / len) * mag };
}

// One autopilot step: fly to the nearest unsurveyed planet, scan it, repeat.
// Returns true once the ship should head home (all surveyed).
function autopilotStep(world, dt) {
  const state = world.state;
  const target = world.nearestUnscanned();
  if (!target) {
    const thrust = steerToward(world, 150, 360);
    return world.step(dt, thrust, false);
  }
  const d = Math.hypot(target.x - state.ship.x, target.y - state.ship.y);
  const wantScan = d < target.radius + 70;
  const thrust = steerToward(world, target.x, target.y);
  return world.step(dt, thrust, wantScan);
}

/**
 * Set `world` to the named scene (start, play or end; any other name is
 * start) and return the screen to draw over it.
 */
export function stageShot(name, world) {
  world.reset();
  world.state.status = 'play';
  if (name !== 'play' && name !== 'end') {
    world.state.status = 'title';
    for (let i = 0; i < START_SECONDS / STEP; i += 1) world.step(STEP, { x: 0, y: 0 }, false);
    return { screen: SCREEN_TITLE };
  }
  // Play: survey three planets, then park near a fourth with the log full.
  let scanned = 0;
  let steps = 0;
  const maxSteps = PLAY_SECONDS / STEP;
  while (steps < maxSteps && scanned < 3) {
    const before = world.state.scannedCount;
    autopilotStep(world, STEP);
    if (world.state.scannedCount > before) scanned = world.state.scannedCount;
    steps += 1;
    if (world.state.status !== 'play') break;
  }
  if (name === 'play') {
    // Drift toward the next planet so the ship sits near a site, mid-mission.
    const next = world.nearestUnscanned();
    if (next) {
      for (let i = 0; i < 90; i += 1) world.step(STEP, steerToward(world, next.x, next.y), false);
    }
    return { screen: SCREEN_PLAY };
  }
  // End: finish the survey and fly home to complete the mission.
  let guard = 0;
  while (world.state.status === 'play' && guard < 60 / STEP) {
    const ev = autopilotStep(world, STEP);
    if (ev & EVENT_SCAN && world.state.scannedCount >= world.state.planets.length) {
      // All surveyed: autopilotStep now steers home automatically.
    }
    guard += 1;
  }
  return { screen: world.state.status === 'complete' ? SCREEN_COMPLETE : SCREEN_PLAY };
}
