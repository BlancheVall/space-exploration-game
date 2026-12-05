// Starlight Survey — keyboard and mouse input. WASD / arrows thrust, Space
// scans, P pauses, R restarts, M mutes, Enter starts. Clicking sets a
// destination (click a planet to fly to it); the ship steers itself there
// until the player thrusts by hand. All canvas coordinates are converted
// into the fixed 1280x720 logical field.
import { FIELD } from './config.js';

export function createInput(canvas) {
  const keys = new Set();
  // Edge-triggered presses: a quick tap must not be lost between frames.
  const pressed = new Set();
  let destination = null;
  let scanPressed = false;
  let clickedButton = null; // 'scan' | 'pause' | null, consumed by main.js

  // Convert a pointer event into logical field coordinates, undoing the
  // renderer's letterboxing (scale + centred offset), so a click lands
  // exactly on the planet or spot the player tapped.
  function toLogical(event) {
    const rect = canvas.getBoundingClientRect();
    const scale = Math.min(rect.width / FIELD.width, rect.height / FIELD.height);
    const ox = (rect.width - FIELD.width * scale) / 2;
    const oy = (rect.height - FIELD.height * scale) / 2;
    return {
      x: (event.clientX - rect.left - ox) / scale,
      y: (event.clientY - rect.top - oy) / scale,
    };
  }

  function onKeyDown(event) {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(event.key)) event.preventDefault();
    if (!event.repeat) pressed.add(event.key.toLowerCase());
    keys.add(event.key.toLowerCase());
    if (event.key === ' ') scanPressed = true;
  }
  function onKeyUp(event) {
    keys.delete(event.key.toLowerCase());
  }
  function onMouse(event) {
    const p = toLogical(event);
    // Bottom-right on-canvas buttons (kept in sync with render.js).
    if (p.x > 1130 && p.x < 1256 && p.y > 640 && p.y < 684) { clickedButton = 'scan'; return; }
    if (p.x > 1130 && p.x < 1256 && p.y > 592 && p.y < 632) { clickedButton = 'pause'; return; }
    destination = p;
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('pointerdown', onMouse);

  // Thrust vector from the held keys, length 0..1.
  function keyboardThrust() {
    let x = 0; let y = 0;
    if (keys.has('a') || keys.has('arrowleft')) x -= 1;
    if (keys.has('d') || keys.has('arrowright')) x += 1;
    if (keys.has('w') || keys.has('arrowup')) y -= 1;
    if (keys.has('s') || keys.has('arrowdown')) y += 1;
    const len = Math.hypot(x, y);
    return len > 0 ? { x: x / len, y: y / len } : { x: 0, y: 0 };
  }

  function hasKey(key) { return keys.has(key); }
  // True once per physical press, however short the tap was.
  function consumeKey(key) { const v = pressed.has(key); pressed.delete(key); return v; }
  function consumeScan() { const v = scanPressed; scanPressed = false; return v; }
  function consumeButton() { const v = clickedButton; clickedButton = null; return v; }
  function clearDestination() { destination = null; }

  return { keys, keyboardThrust, hasKey, consumeKey, consumeScan, consumeButton, clearDestination, get destination() { return destination; } };
}
