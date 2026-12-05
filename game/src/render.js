// Starlight Survey — all drawing, in canvas only: the star map, planets,
// the ship, and the HUD (resource figures, fuel gauge, sol, objective and
// the discovery log). Nothing is loaded from the network; every star,
// planet and the ship silhouette is drawn here. Text is large and
// high-contrast so the screenshots read at a glance when shrunk.
import { FIELD, FUEL, HOME, PALETTE, FONT } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_COMPLETE = 'complete';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawStars(ctx, stars, time) {
  for (const s of stars) {
    const a = 0.45 + 0.55 * Math.abs(Math.sin(time * 0.7 + s.tw));
    ctx.globalAlpha = a;
    ctx.fillStyle = PALETTE.star;
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawNebula(ctx) {
  const blobs = [
    { x: 260, y: 160, r: 220, c: 'rgba(38,68,150,0.20)' },
    { x: 1020, y: 560, r: 260, c: 'rgba(90,40,110,0.20)' },
    { x: 700, y: 620, r: 180, c: 'rgba(20,90,110,0.16)' },
  ];
  for (const b of blobs) {
    const g = ctx.createRadialGradient(b.x, b.y, 0, b.x, b.y, b.r);
    g.addColorStop(0, b.c);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(b.x - b.r, b.y - b.r, b.r * 2, b.r * 2);
  }
}

function drawHome(ctx, time) {
  const pulse = 1 + 0.06 * Math.sin(time * 2);
  ctx.save();
  ctx.translate(HOME.x, HOME.y);
  ctx.strokeStyle = '#7dd3fc';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(0, 0, HOME.radius * pulse, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = '#164e63';
  ctx.beginPath(); ctx.arc(0, 0, HOME.radius * 0.72, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#e0f2fe';
  ctx.fillRect(-18, -5, 36, 10);
  ctx.fillRect(-5, -18, 10, 36);
  ctx.fillStyle = '#facc15';
  ctx.beginPath(); ctx.arc(0, 0, 5, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  ctx.fillStyle = '#bae6fd';
  ctx.font = 'bold 15px ' + FONT;
  ctx.textAlign = 'center';
  ctx.fillText('HEARTH STATION — HOME', HOME.x, HOME.y + HOME.radius + 20);
  ctx.font = '13px ' + FONT;
  ctx.fillStyle = PALETTE.muted;
  ctx.fillText('Dock here to refuel', HOME.x, HOME.y + HOME.radius + 38);
}

function drawPlanet(ctx, p, time) {
  ctx.save();
  ctx.translate(p.x, p.y);
  if (p.ring) {
    ctx.strokeStyle = 'rgba(226,232,240,0.55)';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(0, 0, p.radius + 12, (p.radius + 12) * 0.32, -0.4, 0, Math.PI * 2); ctx.stroke();
  }
  const g = ctx.createRadialGradient(-p.radius * 0.35, -p.radius * 0.35, 2, 0, 0, p.radius);
  g.addColorStop(0, p.colour);
  g.addColorStop(1, '#0b1020');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(0, 0, p.radius, 0, Math.PI * 2); ctx.fill();
  // Craters / surface marks.
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath(); ctx.arc(-p.radius * 0.3, p.radius * 0.2, p.radius * 0.22, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(p.radius * 0.35, -p.radius * 0.25, p.radius * 0.16, 0, Math.PI * 2); ctx.fill();
  if (p.scanned) {
    ctx.strokeStyle = '#4ade80';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(0, 0, p.radius + 5, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#4ade80';
    ctx.font = 'bold 20px ' + FONT;
    ctx.textAlign = 'center';
    ctx.fillText('✓', p.radius + 12, -p.radius - 4);
  }
  ctx.restore();
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.text;
  ctx.font = 'bold 16px ' + FONT;
  ctx.fillText(p.name, p.x, p.y + p.radius + 20);
  ctx.font = '13px ' + FONT;
  ctx.fillStyle = p.scanned ? '#4ade80' : PALETTE.bright;
  ctx.fillText(p.scanned ? `${p.find} · +${p.helium} He-3 ✓` : 'Unsurveyed — scan up close', p.x, p.y + p.radius + 38);
}

function drawShip(ctx, ship, destination) {
  if (destination) {
    ctx.strokeStyle = 'rgba(125,211,252,0.9)';
    ctx.setLineDash([6, 6]);
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(ship.x, ship.y); ctx.lineTo(destination.x, destination.y); ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeStyle = '#7dd3fc';
    ctx.beginPath(); ctx.arc(destination.x, destination.y, 10, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(destination.x - 14, destination.y); ctx.lineTo(destination.x + 14, destination.y); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(destination.x, destination.y - 14); ctx.lineTo(destination.x, destination.y + 14); ctx.stroke();
  }
  ctx.save();
  ctx.translate(ship.x, ship.y);
  ctx.rotate(ship.angle);
  if (ship.thrusting) {
    ctx.fillStyle = PALETTE.flame;
    ctx.beginPath();
    ctx.moveTo(-14, -6); ctx.lineTo(-26 - Math.random() * 6, 0); ctx.lineTo(-14, 6); ctx.closePath(); ctx.fill();
  }
  // Ship silhouette: a dart with swept wings and a bright cockpit.
  ctx.fillStyle = PALETTE.ship;
  ctx.beginPath();
  ctx.moveTo(20, 0); ctx.lineTo(-12, -12); ctx.lineTo(-6, 0); ctx.lineTo(-12, 12); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#38bdf8';
  ctx.beginPath(); ctx.arc(6, 0, 4, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function drawHud(ctx, state, world, screen) {
  const total = state.planets.length;
  // Top bar.
  ctx.fillStyle = 'rgba(8,14,32,0.92)';
  ctx.fillRect(0, 0, FIELD.width, 58);
  ctx.fillStyle = PALETTE.hudBorder;
  ctx.fillRect(0, 58, FIELD.width, 2);
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.text;
  ctx.font = 'bold 21px ' + FONT;
  ctx.fillText(`Helium-3: ${state.helium}`, 18, 36);
  ctx.fillStyle = PALETTE.bright;
  ctx.fillText(`Survey value: ${state.surveyValue}`, 210, 36);
  // Fuel gauge.
  ctx.fillStyle = PALETTE.text;
  ctx.fillText('FUEL', 470, 36);
  const fw = 170;
  ctx.fillStyle = '#1e293b';
  roundRect(ctx, 530, 20, fw, 18, 5); ctx.fill();
  ctx.fillStyle = state.fuel > 30 ? PALETTE.fuelGood : PALETTE.fuelLow;
  roundRect(ctx, 530, 20, fw * (state.fuel / FUEL.max), 18, 5); ctx.fill();
  ctx.fillStyle = PALETTE.text;
  ctx.font = 'bold 16px ' + FONT;
  ctx.fillText(`${Math.round(state.fuel)}`, 708, 36);
  ctx.font = 'bold 21px ' + FONT;
  ctx.fillText(`Sol ${world.sol()}`, 780, 36);
  ctx.fillStyle = PALETTE.bright;
  ctx.fillText(`Surveyed ${state.scannedCount}/${total}`, 880, 36);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = '15px ' + FONT;
  ctx.fillText(state.scannedCount >= total ? 'Return to Hearth Station!' : 'Objective: survey all 7 sites', 1050, 36);
  void screen;

  // Discovery log panel (right side, below the top bar).
  ctx.fillStyle = 'rgba(8,14,32,0.88)';
  roundRect(ctx, 968, 70, 296, 218, 10); ctx.fill();
  ctx.strokeStyle = PALETTE.hudBorder;
  ctx.lineWidth = 1.5;
  roundRect(ctx, 968, 70, 296, 218, 10); ctx.stroke();
  ctx.fillStyle = PALETTE.bright;
  ctx.font = 'bold 17px ' + FONT;
  ctx.textAlign = 'left';
  ctx.fillText('📋 DISCOVERY LOG', 982, 96);
  ctx.font = '14px ' + FONT;
  let ly = 120;
  for (const line of state.log.slice(0, 7)) {
    ctx.fillStyle = line.startsWith('Found:') || line.startsWith('Mission') ? '#4ade80' : PALETTE.text;
    ctx.fillText('• ' + line, 982, ly, 268);
    ly += 22;
  }

  // Message line above the bottom hints.
  if (state.message) {
    ctx.fillStyle = PALETTE.bright;
    ctx.font = 'bold 16px ' + FONT;
    ctx.textAlign = 'center';
    ctx.fillText(state.message, FIELD.width / 2, 668);
  }
  ctx.fillStyle = PALETTE.muted;
  ctx.font = '14px ' + FONT;
  ctx.textAlign = 'left';
  ctx.fillText('WASD / arrows: thrust  •  Click: fly to  •  Space: scan  •  P: pause  •  M: sound', 18, 700);

  // On-canvas buttons (positions matched by input.js).
  ctx.fillStyle = '#1d4ed8';
  roundRect(ctx, 1130, 640, 126, 44, 8); ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 17px ' + FONT;
  ctx.textAlign = 'center';
  ctx.fillText('SCAN [Space]', 1193, 668);
  ctx.fillStyle = '#334155';
  roundRect(ctx, 1130, 592, 126, 40, 8); ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.fillText('PAUSE [P]', 1193, 618);
}

function overlay(ctx, title, lines, accent) {
  ctx.fillStyle = 'rgba(3,6,18,0.72)';
  ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  ctx.fillStyle = 'rgba(8,14,32,0.95)';
  roundRect(ctx, 290, 150, 700, 400, 16); ctx.fill();
  ctx.strokeStyle = accent;
  ctx.lineWidth = 2;
  roundRect(ctx, 290, 150, 700, 400, 16); ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = accent;
  ctx.font = 'bold 52px ' + FONT;
  ctx.fillText(title, 640, 230);
  ctx.fillStyle = PALETTE.text;
  ctx.font = '19px ' + FONT;
  let y = 285;
  for (const line of lines) { ctx.fillText(line, 640, y); y += 32; }
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  function resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.floor(canvas.clientWidth * dpr);
    canvas.height = Math.floor(canvas.clientHeight * dpr);
  }
  window.addEventListener('resize', resize);
  resize();

  function draw(world, screen, time) {
    const state = world.state;
    const scale = Math.min(canvas.width / FIELD.width, canvas.height / FIELD.height);
    const ox = (canvas.width - FIELD.width * scale) / 2;
    const oy = (canvas.height - FIELD.height * scale) / 2;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = PALETTE.space;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(scale, 0, 0, scale, ox, oy);
    drawNebula(ctx);
    drawStars(ctx, state.stars, time);
    drawHome(ctx, time);
    for (const p of state.planets) drawPlanet(ctx, p, time);
    // Scan ring expanding from the scanned planet.
    if (state.scanRing > 0) {
      const t = 1 - state.scanRing / 0.9;
      ctx.strokeStyle = `rgba(74,222,128,${1 - t})`;
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(state.scanRingX, state.scanRingY, 20 + t * 130, 0, Math.PI * 2); ctx.stroke();
    }
    drawShip(ctx, state.ship, world.destination);
    drawHud(ctx, state, world, screen);

    if (screen === SCREEN_TITLE) {
      overlay(ctx, 'STARLIGHT SURVEY', [
        'Pilot the survey ship across a new star system.',
        'Scan all 7 planets — each hides a resource worth Helium-3.',
        'Fuel burns with every thrust. Dock at Hearth Station to refuel.',
        'Running dry costs a whole sol for the rescue tug.',
        '',
        'Press ENTER or click to launch  •  WASD / arrows to thrust',
        'Click a planet to fly there  •  Space to scan',
      ], '#7dd3fc');
    } else if (screen === SCREEN_PAUSED) {
      overlay(ctx, 'PAUSED', ['The survey waits. Your fuel and the sols do too.', '', 'Press P to resume  •  R to restart the mission'], '#facc15');
    } else if (screen === SCREEN_COMPLETE) {
      overlay(ctx, 'MISSION COMPLETE!', [
        `All 7 sites surveyed and home safe.`,
        `Helium-3 collected: ${state.helium}    Survey value: ${state.surveyValue}`,
        `Mission time: Sol ${world.sol()} — ${Math.floor(state.elapsed / 60)}m ${Math.floor(state.elapsed % 60)}s`,
        '',
        `Best survey value: ${Math.max(state.bestValue, state.surveyValue)}`,
        'Press R to fly a new survey (new seed, new map).',
      ], '#4ade80');
    } else if (state.status === 'stranded') {
      overlay(ctx, 'OUT OF FUEL', ['The rescue tug is on its way…', 'It will cost you a whole sol.', ''], '#f87171');
    }
  }
  return { draw, resize };
}
