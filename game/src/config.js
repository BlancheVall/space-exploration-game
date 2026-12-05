// Starlight Survey — every tuning number and colour in one place.
// The star map is a fixed 1280x720 logical area; the renderer scales it to
// the window, so no rule below depends on the screen size.
export const FIELD = { width: 1280, height: 720 };

// Fixed simulation step, in seconds: 60 updates a second whatever the rate.
export const STEP = 1 / 60;

// One mission sol lasts this many seconds of flight time.
export const SOL_SECONDS = 45;

export const SHIP = {
  radius: 14,
  // Acceleration while thrusting, in pixels per second squared.
  thrust: 430,
  // How fast drift decays when no thrust is applied (per second).
  drag: 0.55,
  maxSpeed: 340,
  // Fuel burned per second of full thrust.
  fuelPerSecond: 5.5,
  // Slow background burn for life support, per second.
  idleFuelPerSecond: 0.25,
};

export const FUEL = { max: 100, rescueRefill: 60, refuelPerSecond: 30 };

export const SCAN = { range: 120, cooldown: 0.8, ringSeconds: 0.9 };

export const HOME = { x: 150, y: 360, radius: 34, dockRange: 120 };

export const PLANET_COUNT = 7;

export const PALETTE = {
  space: '#050914',
  nebulaA: '#16224d',
  nebulaB: '#3d1d4e',
  star: '#ffffff',
  hud: '#0b1226',
  hudBorder: '#3b82f6',
  text: '#f2f6ff',
  bright: '#ffd166',
  helium: '#7dd3fc',
  fuelGood: '#4ade80',
  fuelLow: '#f87171',
  muted: '#9fb0d0',
  ship: '#e8f4ff',
  flame: '#fb923c',
  logPanel: '#0a1122',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

export const BEST_KEY = 'starlight-survey.best-value';
