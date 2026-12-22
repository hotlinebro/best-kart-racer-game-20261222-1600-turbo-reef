// Turbo Reef Grand Prix — rendering: a pre-painted lagoon island circuit,
// chunky karts with drift smoke and boost flames, and a HUD that reads at a
// glance (position, lap, item, minimap). Canvas 2D, no assets, no network.

import { WORLD, SAMPLES, ROAD_HALF, SHORTCUT, BOOST_PADS, pointAt, nearestOnTrack, makeRng } from './track.js';
import { ITEMS, formatTime, standings } from './race.js';

let islandCanvas = null;

function pathThrough(ctx, pts) {
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
  ctx.closePath();
}

function strokeLoop(ctx, width, style, dash = null) {
  ctx.save();
  ctx.lineWidth = width;
  ctx.strokeStyle = style;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  if (dash) ctx.setLineDash(dash);
  ctx.beginPath();
  SAMPLES.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
  ctx.closePath();
  ctx.stroke();
  ctx.restore();
}

function paintIsland() {
  const c = document.createElement('canvas');
  c.width = WORLD.w;
  c.height = WORLD.h;
  const ctx = c.getContext('2d');
  const rng = makeRng(4242);

  // Lagoon water with sun glints.
  const water = ctx.createLinearGradient(0, 0, WORLD.w, WORLD.h);
  water.addColorStop(0, '#1b7fae');
  water.addColorStop(0.55, '#25a7c4');
  water.addColorStop(1, '#17779e');
  ctx.fillStyle = water;
  ctx.fillRect(0, 0, WORLD.w, WORLD.h);
  ctx.strokeStyle = 'rgba(255,255,255,0.20)';
  ctx.lineWidth = 3;
  for (let i = 0; i < 260; i++) {
    const x = rng() * WORLD.w, y = rng() * WORLD.h, w = 26 + rng() * 60;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + w / 2, y - 7, x + w, y);
    ctx.stroke();
  }

  // Sand rim, then grass.
  const blob = (inset) => {
    const pts = [];
    for (let i = 0; i < 40; i++) {
      const a = (i / 40) * Math.PI * 2;
      const rx = WORLD.w / 2 - inset + Math.sin(a * 3 + 1) * 60;
      const ry = WORLD.h / 2 - inset + Math.cos(a * 2) * 46;
      pts.push([WORLD.w / 2 + Math.cos(a) * rx, WORLD.h / 2 + Math.sin(a) * ry]);
    }
    return pts;
  };
  pathThrough(ctx, blob(60));
  ctx.fillStyle = '#f2d492';
  ctx.fill();
  pathThrough(ctx, blob(150));
  const grass = ctx.createLinearGradient(0, 0, 0, WORLD.h);
  grass.addColorStop(0, '#58b84e');
  grass.addColorStop(1, '#3f9c46');
  ctx.fillStyle = grass;
  ctx.fill();

  // Mown stripes and speckles on the grass.
  ctx.save();
  pathThrough(ctx, blob(150));
  ctx.clip();
  ctx.fillStyle = 'rgba(255,255,255,0.05)';
  for (let x = 0; x < WORLD.w; x += 220) ctx.fillRect(x, 0, 110, WORLD.h);
  for (let i = 0; i < 900; i++) {
    ctx.fillStyle = rng() > 0.5 ? 'rgba(0,80,0,0.10)' : 'rgba(255,255,220,0.10)';
    ctx.fillRect(rng() * WORLD.w, rng() * WORLD.h, 5, 5);
  }
  ctx.restore();

  // Dirt shortcut under the asphalt joins.
  ctx.save();
  ctx.lineWidth = 104;
  ctx.strokeStyle = '#b9824e';
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.beginPath();
  SHORTCUT.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
  ctx.stroke();
  ctx.lineWidth = 88;
  ctx.strokeStyle = '#cf9a5f';
  ctx.stroke();
  ctx.restore();

  // Kerbs (red/white), asphalt, edges, centre dashes.
  strokeLoop(ctx, ROAD_HALF * 2 + 26, '#e8e8e8');
  strokeLoop(ctx, ROAD_HALF * 2 + 26, '#d83a34', [64, 64]);
  strokeLoop(ctx, ROAD_HALF * 2, '#4a4f5c');
  strokeLoop(ctx, ROAD_HALF * 2 - 14, '#565c6b');
  strokeLoop(ctx, 5, 'rgba(255,255,255,0.85)', [0, 0]);
  // edge lines drawn as two offset loops via dashes trick: thin white loop
  // under a slightly narrower asphalt pass leaves a clean rim.
  ctx.save();
  ctx.globalAlpha = 0.5;
  strokeLoop(ctx, 4, '#ffffff', [34, 40]);
  ctx.restore();

  // Start/finish checker band across the road at s=0.
  const start = pointAt(0, 0);
  ctx.save();
  ctx.translate(start.x, start.y);
  ctx.rotate(start.angle);
  const sq = 20;
  for (let r = 0; r < 2; r++) {
    for (let i = 0; i < 8; i++) {
      ctx.fillStyle = (r + i) % 2 ? '#14161c' : '#ffffff';
      ctx.fillRect(-sq / 2 + r * sq - sq / 2, -ROAD_HALF + i * sq, sq, sq);
    }
  }
  ctx.restore();

  // Boost pads: glowing chevrons.
  for (const pad of BOOST_PADS) {
    ctx.save();
    ctx.translate(pad.x, pad.y);
    ctx.rotate(pad.angle);
    ctx.fillStyle = 'rgba(30,40,60,0.85)';
    ctx.beginPath();
    ctx.roundRect(-46, -58, 92, 116, 14);
    ctx.fill();
    for (let i = 0; i < 3; i++) {
      ctx.fillStyle = ['#ffd23f', '#ff9f2e', '#ff6b35'][i];
      ctx.beginPath();
      const x = -30 + i * 26;
      ctx.moveTo(x, -40);
      ctx.lineTo(x + 24, 0);
      ctx.lineTo(x, 40);
      ctx.lineTo(x + 12, 0);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  // Grandstand by the start straight.
  ctx.save();
  ctx.translate(980, 1810);
  ctx.fillStyle = '#8a5a3b';
  ctx.fillRect(-330, -16, 660, 120);
  const crowd = ['#ff5d8f', '#ffd23f', '#37c8d9', '#7ee06b', '#ffffff', '#ff8a3d'];
  for (let r = 0; r < 4; r++) {
    for (let i = 0; i < 44; i++) {
      ctx.fillStyle = crowd[Math.floor(rng() * crowd.length)];
      ctx.beginPath();
      ctx.arc(-315 + i * 14.5, 8 + r * 24, 6, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.fillStyle = '#274b73';
  ctx.fillRect(-345, -46, 690, 30);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 24px Trebuchet MS, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('TURBO REEF GRAND PRIX', 0, -24);
  ctx.restore();

  // Lighthouse on the hairpin the shortcut cuts.
  ctx.save();
  ctx.translate(2430, 470);
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.beginPath(); ctx.ellipse(10, 66, 62, 16, 0, 0, Math.PI * 2); ctx.fill();
  for (let i = 0; i < 5; i++) {
    ctx.fillStyle = i % 2 ? '#e33f4e' : '#ffffff';
    const wTop = 34 - i * 3, wBot = 37 - i * 3;
    ctx.beginPath();
    ctx.moveTo(-wBot, 64 - i * 30);
    ctx.lineTo(wBot, 64 - i * 30);
    ctx.lineTo(wTop, 34 - i * 30);
    ctx.lineTo(-wTop, 34 - i * 30);
    ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = '#274b73';
  ctx.fillRect(-24, -122, 48, 34);
  ctx.fillStyle = '#ffe97a';
  ctx.beginPath(); ctx.arc(0, -105, 13, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#d83a34';
  ctx.beginPath();
  ctx.moveTo(-30, -122); ctx.lineTo(30, -122); ctx.lineTo(0, -156);
  ctx.closePath(); ctx.fill();
  ctx.restore();

  // Palms and round trees, kept off the asphalt.
  let placed = 0, guard = 0;
  while (placed < 150 && guard++ < 4000) {
    const x = 180 + rng() * (WORLD.w - 360);
    const y = 180 + rng() * (WORLD.h - 360);
    if (nearestOnTrack(x, y).dist < ROAD_HALF + 58) continue;
    if (Math.hypot(x - 980, y - 1810) < 420) continue;
    placed++;
    ctx.fillStyle = 'rgba(0,0,0,0.16)';
    ctx.beginPath(); ctx.ellipse(x + 12, y + 14, 34, 12, 0, 0, Math.PI * 2); ctx.fill();
    if (rng() > 0.45) {
      ctx.strokeStyle = '#8a5a3b';
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.moveTo(x, y + 16);
      ctx.quadraticCurveTo(x + 8, y - 16, x + 16, y - 34);
      ctx.stroke();
      ctx.strokeStyle = '#2e9e4f';
      ctx.lineWidth = 7;
      ctx.lineCap = 'round';
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + rng() * 0.4;
        ctx.beginPath();
        ctx.moveTo(x + 16, y - 34);
        ctx.quadraticCurveTo(
          x + 16 + Math.cos(a) * 30, y - 34 + Math.sin(a) * 22 - 12,
          x + 16 + Math.cos(a) * 52, y - 34 + Math.sin(a) * 34 + 8);
        ctx.stroke();
      }
    } else {
      ctx.fillStyle = '#2e7d3b';
      ctx.beginPath(); ctx.arc(x, y, 30 + rng() * 14, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#3fa34d';
      ctx.beginPath(); ctx.arc(x - 10, y - 10, 20 + rng() * 8, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#57c256';
      ctx.beginPath(); ctx.arc(x + 6, y - 16, 12, 0, Math.PI * 2); ctx.fill();
    }
  }

  // Beach umbrellas on the sand.
  for (let i = 0; i < 26; i++) {
    const a = rng() * Math.PI * 2;
    const x = WORLD.w / 2 + Math.cos(a) * (WORLD.w / 2 - 105);
    const y = WORLD.h / 2 + Math.sin(a) * (WORLD.h / 2 - 105);
    if (nearestOnTrack(x, y).dist < ROAD_HALF + 40) continue;
    ctx.fillStyle = crowd[Math.floor(rng() * crowd.length)];
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.arc(x, y, 26, Math.PI, 0);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#7a5a34';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y + 22); ctx.stroke();
  }
  return c;
}

export function drawKart(ctx, kart, time) {
  ctx.save();
  ctx.translate(kart.x, kart.y);
  // shadow
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath(); ctx.ellipse(4, 10, 30, 17, 0, 0, Math.PI * 2); ctx.fill();
  ctx.rotate(kart.angle);
  // boost flames
  if (kart.boost > 0) {
    const flick = 26 + Math.sin(time * 40 + kart.id) * 9;
    for (const off of [-11, 11]) {
      const grad = ctx.createLinearGradient(-24, off, -24 - flick - 22, off);
      grad.addColorStop(0, '#fff3b0');
      grad.addColorStop(0.45, '#ff9f2e');
      grad.addColorStop(1, 'rgba(255,80,40,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(-22, off - 7);
      ctx.lineTo(-24 - flick - 22, off);
      ctx.lineTo(-22, off + 7);
      ctx.closePath(); ctx.fill();
    }
  }
  // wheels
  ctx.fillStyle = '#191c22';
  for (const [wx, wy] of [[16, -19], [16, 19], [-17, -20], [-17, 20]]) {
    ctx.beginPath(); ctx.roundRect(wx - 9, wy - 6, 18, 12, 4); ctx.fill();
  }
  ctx.fillStyle = '#3a3f4a';
  for (const [wx, wy] of [[16, -19], [16, 19], [-17, -20], [-17, 20]]) {
    ctx.beginPath(); ctx.arc(wx, wy, 4, 0, Math.PI * 2); ctx.fill();
  }
  // body
  ctx.fillStyle = kart.dark;
  ctx.beginPath(); ctx.roundRect(-26, -19, 52, 38, 13); ctx.fill();
  ctx.fillStyle = kart.color;
  ctx.beginPath(); ctx.roundRect(-24, -17, 50, 34, 12); ctx.fill();
  // nose stripe and spoiler
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.beginPath(); ctx.roundRect(6, -5, 20, 10, 5); ctx.fill();
  ctx.fillStyle = kart.dark;
  ctx.beginPath(); ctx.roundRect(-30, -22, 9, 44, 4); ctx.fill();
  // seat + driver helmet
  ctx.fillStyle = '#23262f';
  ctx.beginPath(); ctx.roundRect(-14, -11, 20, 22, 7); ctx.fill();
  ctx.fillStyle = kart.helmet;
  ctx.beginPath(); ctx.arc(-3, 0, 10.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.beginPath(); ctx.arc(1, 0, 5.5, -1.1, 1.1); ctx.fill();
  ctx.restore();

  if (kart.shield > 0) {
    ctx.save();
    ctx.translate(kart.x, kart.y);
    const pulse = 42 + Math.sin(time * 6) * 3;
    const grad = ctx.createRadialGradient(0, 0, 18, 0, 0, pulse);
    grad.addColorStop(0, 'rgba(140,230,255,0.05)');
    grad.addColorStop(0.8, 'rgba(140,230,255,0.28)');
    grad.addColorStop(1, 'rgba(190,245,255,0.75)');
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.arc(0, 0, pulse, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(220,250,255,0.9)';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.restore();
  }
}

function drawItemBox(ctx, box, time) {
  if (!box.active) return;
  const bob = Math.sin(time * 3.4 + box.x * 0.01) * 5;
  ctx.save();
  ctx.translate(box.x, box.y + bob);
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath(); ctx.ellipse(0, 24 - bob, 20, 7, 0, 0, Math.PI * 2); ctx.fill();
  ctx.rotate(Math.sin(time * 2.2 + box.y * 0.01) * 0.16);
  const grad = ctx.createLinearGradient(-20, -20, 20, 20);
  grad.addColorStop(0, '#ffe97a');
  grad.addColorStop(0.5, '#ffb02e');
  grad.addColorStop(1, '#ff7a3d');
  ctx.fillStyle = grad;
  ctx.strokeStyle = '#fff7d6';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.roundRect(-20, -20, 40, 40, 9); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#7a3c00';
  ctx.font = '900 30px Trebuchet MS, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('?', 0, 2);
  ctx.restore();
}

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.camX = WORLD.w / 2;
    this.camY = WORLD.h / 2;
    this.particles = [];
    if (!islandCanvas) islandCanvas = paintIsland();
  }

  resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    this.w = window.innerWidth;
    this.h = window.innerHeight;
    this.canvas.width = Math.round(this.w * dpr);
    this.canvas.height = Math.round(this.h * dpr);
    this.dpr = dpr;
  }

  spawnParticles(x, y, n, color, speed, life, size) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = speed * (0.35 + Math.random() * 0.85);
      this.particles.push({
        x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v,
        life: life * (0.6 + Math.random() * 0.7), max: life, color, size,
      });
    }
  }

  draw(race, ui) {
    const { ctx } = this;
    const player = race.karts[0];
    const lookX = player.x + Math.cos(player.angle) * 120;
    const lookY = player.y + Math.sin(player.angle) * 120;
    if (ui.snapCamera) { this.camX = lookX; this.camY = lookY; }
    else {
      this.camX += (lookX - this.camX) * 0.08;
      this.camY += (lookY - this.camY) * 0.08;
    }
    const zoom = Math.max(0.52, Math.min(1.05, this.w / 1250));
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.fillStyle = '#17779e';
    ctx.fillRect(0, 0, this.w, this.h);
    ctx.save();
    ctx.translate(this.w / 2, this.h / 2);
    ctx.scale(zoom, zoom);
    ctx.translate(-this.camX, -this.camY);
    ctx.drawImage(islandCanvas, 0, 0);

    for (const box of race.boxes) drawItemBox(ctx, box, ui.time);
    for (const peel of race.peels) {
      ctx.save();
      ctx.translate(peel.x, peel.y);
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      ctx.beginPath(); ctx.ellipse(2, 6, 16, 6, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffd23f';
      ctx.strokeStyle = '#c78f12';
      ctx.lineWidth = 2;
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2 + 0.5;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(Math.cos(a) * 18, Math.sin(a) * 18, Math.cos(a + 0.7) * 13, Math.sin(a + 0.7) * 13);
        ctx.quadraticCurveTo(Math.cos(a + 0.35) * 6, Math.sin(a + 0.35) * 6, 0, 0);
        ctx.fill(); ctx.stroke();
      }
      ctx.restore();
    }
    for (const shell of race.shells) {
      ctx.save();
      ctx.translate(shell.x, shell.y);
      ctx.rotate(shell.angle);
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      ctx.beginPath(); ctx.ellipse(2, 8, 18, 7, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ff5d8f';
      ctx.beginPath(); ctx.arc(0, 0, 15, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffd23f';
      ctx.beginPath(); ctx.arc(0, 0, 9, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.font = '900 15px Trebuchet MS, sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('✦', 0, 1);
      ctx.restore();
    }

    // Drift smoke / boost sparks feed the particle pool.
    for (const kart of race.karts) {
      if (kart.drifting && Math.random() < 0.75) {
        const color = kart.driftTier === 2 ? 'rgba(255,150,40,0.85)'
          : kart.driftTier === 1 ? 'rgba(90,190,255,0.85)' : 'rgba(255,255,255,0.55)';
        this.spawnParticles(kart.x - Math.cos(kart.angle) * 24, kart.y - Math.sin(kart.angle) * 24,
          2, color, 46, 0.55, kart.driftTier ? 6 : 8);
      }
      if (kart.surface === 'off' && Math.abs(kart.speed) > 120 && Math.random() < 0.6) {
        this.spawnParticles(kart.x, kart.y + 8, 2, 'rgba(120,90,50,0.6)', 60, 0.6, 6);
      }
    }
    this.particles = this.particles.filter((p) => (p.life -= 1 / 60) > 0);
    for (const p of this.particles) {
      p.x += p.vx / 60; p.y += p.vy / 60;
      ctx.globalAlpha = Math.max(0, p.life / p.max);
      ctx.fillStyle = p.color;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;

    const sorted = [...race.karts].sort((a, b) => a.y - b.y);
    for (const kart of sorted) drawKart(ctx, kart, ui.time);
    // Name tags + player marker.
    ctx.font = '800 17px Trebuchet MS, sans-serif';
    ctx.textAlign = 'center';
    for (const kart of race.karts) {
      const label = kart.isPlayer ? '▼ YOU' : kart.name;
      ctx.lineWidth = 4;
      ctx.strokeStyle = 'rgba(10,25,45,0.75)';
      ctx.strokeText(label, kart.x, kart.y - 42);
      ctx.fillStyle = kart.isPlayer ? '#ffd23f' : '#ffffff';
      ctx.fillText(label, kart.x, kart.y - 42);
    }
    ctx.restore();

    this.drawHud(race, ui);
  }

  panel(x, y, w, h, r = 16) {
    const { ctx } = this;
    ctx.save();
    ctx.fillStyle = 'rgba(8,28,52,0.72)';
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fill(); ctx.stroke();
    ctx.restore();
  }

  drawHud(race, ui) {
    const { ctx, w, h } = this;
    const player = race.karts[0];
    ctx.textBaseline = 'alphabetic';

    // Lap / time, top-left.
    this.panel(16, 14, 252, 96);
    ctx.fillStyle = '#ffd23f';
    ctx.font = '900 40px Trebuchet MS, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`LAP ${Math.min(3, player.lap)}/3`, 32, 58);
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 21px Trebuchet MS, sans-serif';
    ctx.fillText(`TIME ${formatTime(race.time)}`, 32, 88);
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.font = '700 17px Trebuchet MS, sans-serif';
    ctx.fillText(`BEST ${formatTime(player.bestLap)}`, 158, 88);

    // Position, top-right.
    this.panel(w - 196, 14, 180, 96);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 19px Trebuchet MS, sans-serif';
    ctx.fillText('POSITION', w - 106, 42);
    ctx.fillStyle = player.position <= 3 ? '#ffd23f' : '#ffffff';
    ctx.font = '900 52px Trebuchet MS, sans-serif';
    ctx.fillText(`${player.position}/8`, w - 106, 94);

    // Item slot, bottom-right above touch buttons.
    const ix = w - 176, iy = h - 196;
    this.panel(ix, iy, 160, 104, 18);
    ctx.textAlign = 'center';
    if (player.roulette > 0) {
      const icons = ['»', '◎', '✦', '☾'];
      ctx.fillStyle = '#ffe97a';
      ctx.font = '900 52px Trebuchet MS, sans-serif';
      ctx.fillText(icons[Math.floor(ui.time * 14) % 4], ix + 80, iy + 62);
      ctx.fillStyle = '#ffffff';
      ctx.font = '800 16px Trebuchet MS, sans-serif';
      ctx.fillText('ITEM…', ix + 80, iy + 90);
    } else if (player.item) {
      ctx.fillStyle = '#ffe97a';
      ctx.font = '900 52px Trebuchet MS, sans-serif';
      ctx.fillText(ITEMS[player.item].icon, ix + 80, iy + 62);
      ctx.fillStyle = '#ffffff';
      ctx.font = '900 19px Trebuchet MS, sans-serif';
      ctx.fillText(`${ITEMS[player.item].label}  [SPACE]`, ix + 80, iy + 90);
    } else {
      ctx.fillStyle = 'rgba(255,255,255,0.45)';
      ctx.font = '900 34px Trebuchet MS, sans-serif';
      ctx.fillText('?', ix + 80, iy + 58);
      ctx.font = '800 15px Trebuchet MS, sans-serif';
      ctx.fillText('GRAB A ? BOX', ix + 80, iy + 86);
    }

    // Speed, bottom-centre-right.
    ctx.textAlign = 'right';
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 40px Trebuchet MS, sans-serif';
    ctx.lineWidth = 6;
    ctx.strokeStyle = 'rgba(10,25,45,0.7)';
    const kmh = `${Math.round(Math.abs(player.speed) * 0.32)}`;
    ctx.strokeText(kmh, w - 196, h - 108);
    ctx.fillText(kmh, w - 196, h - 108);
    ctx.font = '800 16px Trebuchet MS, sans-serif';
    ctx.strokeText('km/h', w - 196, h - 86);
    ctx.fillText('km/h', w - 196, h - 86);

    this.drawMinimap(race);

    // Centre banners: countdown, lap calls, wrong way, finish.
    ctx.textAlign = 'center';
    if (race.phase === 'countdown') {
      const n = Math.ceil(race.countdown - 0.6);
      ctx.font = '900 130px Trebuchet MS, sans-serif';
      ctx.lineWidth = 14;
      ctx.strokeStyle = 'rgba(10,25,45,0.8)';
      const label = n >= 1 ? String(n) : 'GO!';
      ctx.strokeText(label, w / 2, h / 2 - 40);
      ctx.fillStyle = n >= 1 ? '#ffffff' : '#7ee06b';
      ctx.fillText(label, w / 2, h / 2 - 40);
    } else if (ui.banner && ui.time < ui.bannerUntil) {
      ctx.font = '900 64px Trebuchet MS, sans-serif';
      ctx.lineWidth = 11;
      ctx.strokeStyle = 'rgba(10,25,45,0.8)';
      ctx.strokeText(ui.banner, w / 2, 168);
      ctx.fillStyle = '#ffd23f';
      ctx.fillText(ui.banner, w / 2, 168);
    }
    if (player.wrongWay && race.phase === 'racing') {
      ctx.font = '900 44px Trebuchet MS, sans-serif';
      ctx.lineWidth = 9;
      ctx.strokeStyle = 'rgba(10,25,45,0.85)';
      ctx.strokeText('WRONG WAY!', w / 2, h - 150);
      ctx.fillStyle = '#ff5d5d';
      ctx.fillText('WRONG WAY!', w / 2, h - 150);
    }
    if (ui.muted) {
      ctx.textAlign = 'left';
      ctx.fillStyle = 'rgba(255,255,255,0.8)';
      ctx.font = '800 16px Trebuchet MS, sans-serif';
      ctx.fillText('MUTED [M]', 20, h - 18);
    }
  }

  drawMinimap(race) {
    const { ctx, h } = this;
    const mw = 236, mh = 168, mx = 16, my = h - mh - 16;
    this.panel(mx, my, mw, mh, 16);
    const sx = (x) => mx + 14 + (x / WORLD.w) * (mw - 28);
    const sy = (y) => my + 12 + (y / WORLD.h) * (mh - 24);
    ctx.save();
    ctx.lineWidth = 9;
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    SAMPLES.forEach((p, i) => (i === 0 ? ctx.moveTo(sx(p.x), sy(p.y)) : ctx.lineTo(sx(p.x), sy(p.y))));
    ctx.closePath();
    ctx.stroke();
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#cf9a5f';
    ctx.beginPath();
    SHORTCUT.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(sx(x), sy(y)) : ctx.lineTo(sx(x), sy(y))));
    ctx.stroke();
    for (const kart of race.karts) {
      ctx.fillStyle = kart.color;
      ctx.strokeStyle = kart.isPlayer ? '#ffffff' : 'rgba(10,25,45,0.8)';
      ctx.lineWidth = kart.isPlayer ? 3 : 1.5;
      ctx.beginPath();
      ctx.arc(sx(kart.x), sy(kart.y), kart.isPlayer ? 7 : 5, 0, Math.PI * 2);
      ctx.fill(); ctx.stroke();
    }
    ctx.restore();
  }

  drawMenu(ui) {
    const { ctx, w, h } = this;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#1b7fae');
    grad.addColorStop(0.6, '#25a7c4');
    grad.addColorStop(1, '#3f9c46');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
    // Island + track as the menu backdrop.
    const scale = Math.min(w / WORLD.w, h / WORLD.h) * 1.02;
    ctx.save();
    ctx.translate(w / 2, h / 2 + 30);
    ctx.scale(scale, scale);
    ctx.translate(-WORLD.w / 2, -WORLD.h / 2);
    ctx.drawImage(islandCanvas, 0, 0);
    ctx.restore();

    ctx.textAlign = 'center';
    ctx.font = '900 84px Trebuchet MS, sans-serif';
    ctx.lineWidth = 15;
    ctx.strokeStyle = 'rgba(10,25,45,0.85)';
    ctx.strokeText('TURBO REEF', w / 2, 108);
    ctx.fillStyle = '#ffd23f';
    ctx.fillText('TURBO REEF', w / 2, 108);
    ctx.font = '900 46px Trebuchet MS, sans-serif';
    ctx.lineWidth = 10;
    ctx.strokeText('GRAND PRIX', w / 2, 160);
    ctx.fillStyle = '#ffffff';
    ctx.fillText('GRAND PRIX', w / 2, 160);

    this.panel(w / 2 - 330, h - 238, 660, 196, 20);
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 21px Trebuchet MS, sans-serif';
    ctx.fillText('3 laps · 8 karts · drift for boost · ? boxes turn races around', w / 2, h - 196);
    ctx.font = '600 19px Trebuchet MS, sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.88)';
    ctx.fillText('Drive: WASD / arrows    Drift: SHIFT (release for boost)', w / 2, h - 162);
    ctx.fillText('Item: SPACE    Pause: P    Mute: M    Restart: R', w / 2, h - 132);
    ctx.fillText('Tip: the dirt cut at the lighthouse is shorter — but slower.', w / 2, h - 102);
    const pulse = 1 + Math.sin(ui.time * 4) * 0.03;
    ctx.save();
    ctx.translate(w / 2, h - 66);
    ctx.scale(pulse, pulse);
    ctx.fillStyle = '#ffcf3f';
    ctx.beginPath(); ctx.roundRect(-170, -26, 340, 52, 26); ctx.fill();
    ctx.fillStyle = '#5a3a00';
    ctx.font = '900 26px Trebuchet MS, sans-serif';
    ctx.fillText('START RACE  [ENTER]', 0, 9);
    ctx.restore();
  }

  drawStandings(race, ui) {
    this.draw(race, ui);
    const { ctx, w, h } = this;
    ctx.fillStyle = 'rgba(6,20,40,0.55)';
    ctx.fillRect(0, 0, w, h);
    const order = standings(race);
    const playerPos = order.findIndex((k) => k.isPlayer) + 1;
    const pw = 560, ph = 540;
    this.panel(w / 2 - pw / 2, h / 2 - ph / 2, pw, ph, 22);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd23f';
    ctx.font = '900 54px Trebuchet MS, sans-serif';
    ctx.fillText(playerPos === 1 ? '🏆 YOU WIN!' : `FINISHED ${playerPos}${['st', 'nd', 'rd'][playerPos - 1] ?? 'th'}`, w / 2, h / 2 - ph / 2 + 72);
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.font = '700 20px Trebuchet MS, sans-serif';
    const player = race.karts[0];
    ctx.fillText(`Your time ${formatTime(player.finishTime)} · best lap ${formatTime(player.bestLap)}`, w / 2, h / 2 - ph / 2 + 106);
    order.forEach((kart, i) => {
      const y = h / 2 - ph / 2 + 152 + i * 42;
      if (kart.isPlayer) {
        ctx.fillStyle = 'rgba(255,207,63,0.22)';
        ctx.beginPath(); ctx.roundRect(w / 2 - pw / 2 + 18, y - 30, pw - 36, 38, 10); ctx.fill();
      }
      ctx.fillStyle = kart.color;
      ctx.beginPath(); ctx.arc(w / 2 - pw / 2 + 52, y - 11, 13, 0, Math.PI * 2); ctx.fill();
      ctx.textAlign = 'left';
      ctx.fillStyle = '#ffffff';
      ctx.font = '900 25px Trebuchet MS, sans-serif';
      ctx.fillText(`${i + 1}.  ${kart.name}`, w / 2 - pw / 2 + 80, y);
      ctx.textAlign = 'right';
      ctx.font = '700 22px Trebuchet MS, sans-serif';
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.fillText(kart.finished ? formatTime(kart.finishTime) : `lap ${Math.min(3, kart.lap)}`, w / 2 + pw / 2 - 36, y);
      ctx.textAlign = 'center';
    });
    ctx.fillStyle = '#ffcf3f';
    ctx.font = '900 24px Trebuchet MS, sans-serif';
    ctx.fillText('RACE AGAIN  [R]', w / 2, h / 2 + ph / 2 - 26);
  }

  drawPaused(race, ui) {
    this.draw(race, ui);
    const { ctx, w, h } = this;
    ctx.fillStyle = 'rgba(6,20,40,0.5)';
    ctx.fillRect(0, 0, w, h);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 64px Trebuchet MS, sans-serif';
    ctx.fillText('PAUSED', w / 2, h / 2 - 10);
    ctx.font = '700 22px Trebuchet MS, sans-serif';
    ctx.fillText('P / ESC to resume · R to restart · M to mute', w / 2, h / 2 + 36);
  }
}
