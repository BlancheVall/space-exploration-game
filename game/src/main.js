// Starlight Survey — the game loop and screens. Owns the canvas, the input,
// the sound, the fixed-step loop, and the title / play / pause / complete
// flow. The rules live in world.js, the drawing in render.js; this file
// only wires them together and steers the ship toward a clicked destination.
import { FIELD, STEP, BEST_KEY } from './config.js';
import { makeRandom } from './random.js';
import { createWorld, EVENT_COMPLETE, EVENT_RESCUED, EVENT_RICH, EVENT_SCAN, EVENT_STRANDED } from './world.js';
import { createInput } from './input.js';
import { createRenderer, SCREEN_COMPLETE, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { createAudio } from './audio.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const statusEl = document.getElementById('status');

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seed = Number(params.get('seed') || '1') || 1;

const world = createWorld(makeRandom(seed));
world.destination = null;
const input = createInput(canvas);
const renderer = createRenderer(canvas);
const audio = createAudio();

let screen = SCREEN_TITLE;
let time = 0;
let bestValue = 0;
// A read-only handle for play-testing and debugging in the browser console.
window.__starlight = { world, input, get screen() { return screen; } };
try { bestValue = Number(localStorage.getItem(BEST_KEY) || '0') || 0; } catch { bestValue = 0; }
world.state.bestValue = bestValue;

function announce(text) {
  if (statusEl) statusEl.textContent = text;
}

function startMission() {
  world.reset();
  world.state.bestValue = bestValue;
  world.state.status = 'play';
  world.destination = null;
  input.clearDestination();
  screen = SCREEN_PLAY;
  audio.unlock();
  audio.blip();
  announce('Survey launched. Scan all 7 planets, then return home.');
}

function restartWithNewSeed() {
  // A fresh survey gets a fresh map: re-seed the world by rebuilding it
  // around a new random source, keeping the same canvas and wiring.
  const fresh = createWorld(makeRandom((Math.random() * 1e9) | 0));
  world.state = fresh.state;
  world.planets = fresh.planets;
  world.ship = fresh.ship;
  world.reset = fresh.reset;
  world.step = fresh.step;
  world.tryScan = fresh.tryScan;
  world.sol = fresh.sol;
  world.nearestUnscanned = fresh.nearestUnscanned;
  startMission();
}

function handleEvents(events) {
  if (events & EVENT_SCAN) {
    audio.scan();
    if (events & EVENT_RICH) audio.rich(); else audio.discovery();
    announce(world.state.message);
  }
  if (events & EVENT_STRANDED) audio.alarm();
  if (events & EVENT_RESCUED) audio.rescued();
  if (events & EVENT_COMPLETE) {
    audio.complete();
    screen = SCREEN_COMPLETE;
    const value = world.state.surveyValue;
    if (value > bestValue) {
      bestValue = value;
      try { localStorage.setItem(BEST_KEY, String(bestValue)); } catch { /* private mode */ }
    }
    world.state.bestValue = bestValue;
    announce(`Mission complete! Survey value ${value}, Helium-3 ${world.state.helium}.`);
  }
}

// Steer toward the clicked destination: aim for a velocity that shrinks
// as the ship closes in, so it brakes and settles instead of overshooting.
function autopilotThrust() {
  const dest = input.destination;
  if (!dest) return { x: 0, y: 0 };
  const s = world.state.ship;
  const dx = dest.x - s.x; const dy = dest.y - s.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 14) { input.clearDestination(); world.destination = null; return { x: 0, y: 0 }; }
  world.destination = dest;
  const speed = Math.min(300, dist * 1.4);
  const wantVx = (dx / dist) * speed;
  const wantVy = (dy / dist) * speed;
  const ax = wantVx - s.vx; const ay = wantVy - s.vy;
  const len = Math.hypot(ax, ay);
  if (len < 1) return { x: 0, y: 0 };
  const mag = Math.min(1, len / 160);
  return { x: (ax / len) * mag, y: (ay / len) * mag };
}

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, (now - (frame.last || now)) / 1000 || 0);
  frame.last = now;
  time += dt;

  // Global keys, whatever the screen (edge-triggered, so a quick tap lands).
  if (input.consumeKey('enter') && screen === SCREEN_TITLE) startMission();
  if (input.consumeKey('r') && (screen === SCREEN_COMPLETE || screen === SCREEN_PAUSED || screen === SCREEN_PLAY)) restartWithNewSeed();
  if (input.consumeKey('m')) { audio.toggleMute(); }
  if (input.consumeKey('p') && (screen === SCREEN_PLAY || screen === SCREEN_PAUSED)) {
    screen = screen === SCREEN_PLAY ? SCREEN_PAUSED : SCREEN_PLAY;
    audio.blip();
  }
  const button = input.consumeButton();
  if (button === 'scan' && screen === SCREEN_PLAY) {
    handleEvents(world.step(0, { x: 0, y: 0 }, true));
  } else if (button === 'pause' && (screen === SCREEN_PLAY || screen === SCREEN_PAUSED)) {
    screen = screen === SCREEN_PLAY ? SCREEN_PAUSED : SCREEN_PLAY;
  }

  if (screen === SCREEN_PLAY) {
    const keys = input.keyboardThrust();
    const thrust = (keys.x !== 0 || keys.y !== 0) ? keys : autopilotThrust();
    if (keys.x !== 0 || keys.y !== 0) { input.clearDestination(); world.destination = null; }
    const wantScan = input.consumeScan();
    let acc = 0;
    let events = 0;
    while (acc + STEP <= dt + 1e-9) { events |= world.step(STEP, thrust, wantScan && acc === 0); acc += STEP; }
    if (acc < dt) events |= world.step(dt - acc, thrust, false);
    handleEvents(events);
    if (world.state.status === 'complete') screen = SCREEN_COMPLETE;
  } else if (screen === SCREEN_TITLE) {
    world.step(dt, { x: 0, y: 0 }, false);
  }

  renderer.draw(world, screen, time);
}

// Screenshot staging: ?shot=start|play|end&seed=1 renders a fixed scene
// from the real rules, so the cover shows the title over the live star map.
if (shotName) {
  const staged = stageShot(shotName, world);
  screen = staged.screen;
  world.state.bestValue = bestValue;
  renderer.draw(world, screen, 6);
} else {
  requestAnimationFrame(frame);
}
