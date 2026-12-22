// Turbo Reef Grand Prix — entry point: menu, countdown, the race itself,
// pause and standings, wiring input, simulation, rendering and audio.
// Screenshot staging lives here too (?shot=pack|drift|item|finish&seed=1):
// each stages a real race state, then holds it for the camera.

import { createRace, stepRace, giveItem, useItem, standings } from './race.js';
import { TRACK_LENGTH, pointAt } from './track.js';
import { Renderer } from './render.js';
import { Input } from './input.js';
import { GameAudio } from './audio.js';

const canvas = document.getElementById('game');
const renderer = new Renderer(canvas);
const audio = new GameAudio();
const params = new URLSearchParams(location.search);
const shot = params.get('shot');
const seed = Number(params.get('seed') ?? 1) || 1;

let race = createRace(seed);
let screen = 'menu'; // menu | race | paused | standings
let ui = { time: 0, banner: null, bannerUntil: 0, muted: false, snapCamera: true };
let lastCountdownBeep = 99;

function startRace(newSeed) {
  race = createRace(newSeed ?? (Math.random() * 1e9) | 0);
  screen = 'race';
  ui.snapCamera = true;
  ui.banner = null;
  lastCountdownBeep = 99;
  audio.ensure();
}

const input = new Input((action) => {
  if (action === 'start' && screen === 'menu') startRace();
  if (action === 'pause') {
    if (screen === 'race') screen = 'paused';
    else if (screen === 'paused') screen = 'race';
  }
  if (action === 'mute') {
    ui.muted = !ui.muted;
    audio.ensure();
    audio.setMuted(ui.muted);
  }
  if (action === 'restart' && screen !== 'menu') startRace();
});
canvas.addEventListener('pointerdown', () => {
  audio.ensure();
  if (screen === 'menu') startRace();
  else if (screen === 'standings') startRace();
});

function placeKart(kart, s, lateral, speed, total) {
  const p = pointAt(s, lateral);
  kart.x = p.x; kart.y = p.y; kart.angle = p.angle;
  kart.speed = speed;
  kart.vx = Math.cos(p.angle) * speed;
  kart.vy = Math.sin(p.angle) * speed;
  kart.s = ((s % TRACK_LENGTH) + TRACK_LENGTH) % TRACK_LENGTH;
  kart.prevS = kart.s;
  kart.total = total;
  kart.lap = Math.min(3, Math.floor(Math.max(0, total) / TRACK_LENGTH) + 1);
}

function stageShot(name) {
  race = createRace(seed);
  race.phase = 'racing';
  screen = 'race';
  ui.snapCamera = true;
  const L = TRACK_LENGTH;
  const k = race.karts;
  if (name === 'pack') {
    // Lap 2, the whole field bunched on the start straight past the
    // grandstand, item boxes ahead, player fighting in 4th with a shell.
    race.time = 24.7;
    const offsets = [0, 150, 105, 58, -64, -118, -172, -226];
    const lanes = [-30, 34, -40, 28, -44, 40, -26, 30];
    k.forEach((kart, i) => placeKart(kart, 150 + offsets[i], lanes[i], 395, L + 150 + offsets[i]));
    k[0].bestLap = 16.8;
    giveItem(race, k[0], 'shell');
    giveItem(race, k[4], 'turbo');
    k[2].shield = 6;
  } else if (name === 'drift') {
    // Mid-drift through the lighthouse hairpin, orange sparks, boost loaded.
    race.time = 41.5;
    const s = L * 0.345;
    const offsets = [0, 128, -96, 210, -190, -285, 305, -380];
    const lanes = [18, -36, 40, 30, -30, 42, -20, 24];
    k.forEach((kart, i) => placeKart(kart, s + offsets[i], lanes[i], 372, L + s + offsets[i]));
    const player = k[0];
    player.drifting = true;
    player.driftDir = 1;
    player.driftCharge = 1.4;
    player.driftTier = 2;
    player.angle += 0.5;
    player.lap = 2;
    player.bestLap = 16.4;
    giveItem(race, player, 'turbo');
    for (let i = 0; i < 46; i++) {
      renderer.spawnParticles(
        player.x - Math.cos(player.angle) * (26 + i * 3.4),
        player.y - Math.sin(player.angle) * (26 + i * 3.4) + (Math.random() - 0.5) * 22,
        1, i % 3 ? 'rgba(255,150,40,0.9)' : 'rgba(255,255,255,0.6)', 24, 1.4, 6.5);
    }
  } else if (name === 'item') {
    // The shell is already flying at Mira; Kobo's bubble is up, a peel waits.
    race.time = 52.6;
    const s = L * 0.52;
    const offsets = [0, 235, 150, 330, -120, -215, -310, 430];
    const lanes = [-24, 12, -42, 30, 38, -34, 22, -28];
    k.forEach((kart, i) => placeKart(kart, s + offsets[i], lanes[i], 408, 2 * L + s + offsets[i]));
    k[0].lap = 3;
    k[0].bestLap = 16.1;
    giveItem(race, k[0], 'shell');
    useItem(race, k[0]);
    if (race.shells[0]) {
      const shell = race.shells[0];
      shell.x = k[0].x + Math.cos(k[0].angle) * 150;
      shell.y = k[0].y + Math.sin(k[0].angle) * 150 - 26;
      shell.target = 1;
      for (let i = 0; i < 20; i++) {
        renderer.spawnParticles(shell.x - i * 7, shell.y + i * 1.4, 1,
          'rgba(255,120,170,0.8)', 16, 1.2, 5);
      }
    }
    k[2].shield = 7;
    giveItem(race, k[0], 'peel');
    race.peels.push({ x: k[4].x + 60, y: k[4].y + 30, owner: 4, life: 20, arm: 0 });
    ui.banner = 'FINAL LAP!';
    ui.bannerUntil = ui.time + 999;
  } else if (name === 'finish') {
    race.time = 49.8;
    race.phase = 'done';
    screen = 'standings';
    const times = [49.8, 50.9, 51.7, 52.6, 53.8, 55.1, 56.4, 58.3];
    k.forEach((kart, i) => {
      placeKart(kart, 240 - i * 70, i % 2 ? 36 : -36, 300, 3 * L + 240 - i * 70);
      kart.finished = true;
      kart.finishTime = times[i];
      kart.lap = 3;
    });
    k[0].bestLap = 15.9;
    race.playerFinishAt = 49.8;
    for (let i = 0; i < 130; i++) {
      renderer.spawnParticles(k[0].x + (Math.random() - 0.5) * 520,
        k[0].y - 160 + Math.random() * 220, 1,
        ['#ffd23f', '#ff5d8f', '#37c8d9', '#7ee06b'][i % 4], 60, 2.4, 6);
    }
  }
  const order = standings(race);
  order.forEach((kart, i) => { kart.position = i + 1; });
  // Settle physics a few steps so poses, surfaces and HUD are the game's own.
  if (name !== 'finish') {
    for (let i = 0; i < 8; i++) stepRace(race, { steer: 0, gas: true, brake: false, drift: name === 'drift', useItem: false }, 1 / 60);
    if (name === 'drift') { k[0].drifting = true; k[0].driftTier = 2; k[0].driftCharge = 1.4; }
    if (name === 'item') {
      // Hold the shell mid-flight between the player and Mira for the camera
      // (the settle steps may already have landed it).
      if (!race.shells.length) {
        race.shells.push({ x: 0, y: 0, angle: 0, speed: 640, owner: 0, target: 1, life: 6 });
      }
      const shell = race.shells[0];
      shell.x = (k[0].x + k[1].x) / 2;
      shell.y = (k[0].y + k[1].y) / 2 - 34;
      shell.angle = Math.atan2(k[1].y - shell.y, k[1].x - shell.x);
      for (let i = 0; i < 16; i++) {
        renderer.spawnParticles(
          shell.x - Math.cos(shell.angle) * i * 9,
          shell.y - Math.sin(shell.angle) * i * 9, 1,
          'rgba(255,120,170,0.85)', 10, 1.6, 5.5);
      }
    }
  }
}

function handleEvents() {
  for (const ev of race.events) {
    const player = race.karts[0];
    if (ev.type === 'go') { ui.banner = 'GO!'; ui.bannerUntil = ui.time + 1.1; }
    if (ev.kart !== 0) continue;
    if (ev.type === 'pickup') audio.pickup();
    if (ev.type === 'boost' || ev.type === 'drift-boost' || ev.type === 'pad') audio.boost();
    if (ev.type === 'shield') audio.shield();
    if (ev.type === 'shell') audio.shell();
    if (ev.type === 'spin') { audio.spin(); ui.banner = 'SPUN OUT!'; ui.bannerUntil = ui.time + 1.2; }
    if (ev.type === 'shield-block') { audio.shieldBlock(); ui.banner = 'BUBBLE SAVED YOU!'; ui.bannerUntil = ui.time + 1.2; }
    if (ev.type === 'lap') {
      audio.lap(ev.lap === 3);
      ui.banner = ev.lap === 3 ? 'FINAL LAP!' : `LAP ${ev.lap}`;
      ui.bannerUntil = ui.time + 1.6;
    }
    if (ev.type === 'finish') {
      audio.finish(player.position === 1);
      ui.banner = player.position === 1 ? 'YOU WIN!' : 'FINISH!';
      ui.bannerUntil = ui.time + 2.2;
      renderer.spawnParticles(player.x, player.y - 30, 90, '#ffd23f', 240, 1.6, 6);
    }
  }
}

let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  ui.time += dt;
  renderer.resize();

  if (shot) {
    if (screen === 'standings') renderer.drawStandings(race, ui);
    else renderer.draw(race, ui);
    ui.snapCamera = false;
    return;
  }

  if (screen === 'menu') {
    renderer.drawMenu(ui);
    return;
  }
  if (screen === 'paused') {
    renderer.drawPaused(race, ui);
    audio.engine(0, false);
    return;
  }
  if (screen === 'standings') {
    renderer.drawStandings(race, ui);
    audio.engine(0, false);
    return;
  }

  // Fixed-step simulation for stable handling at any refresh rate.
  const steps = Math.max(1, Math.round(dt / (1 / 120)));
  const playerInput = input.read();
  for (let i = 0; i < steps; i++) {
    stepRace(race, i === 0 ? playerInput : { ...playerInput, useItem: false }, dt / steps);
    handleEvents();
  }
  if (race.phase === 'countdown') {
    const n = Math.ceil(race.countdown - 0.6);
    if (n !== lastCountdownBeep && n >= 0) {
      lastCountdownBeep = n;
      audio.countdown(n === 0);
    }
  }
  const player = race.karts[0];
  audio.engine(player.speed / 448, race.phase === 'racing');
  audio.music(dt, race.phase === 'racing');
  renderer.draw(race, ui);
  ui.snapCamera = false;
  if (race.phase === 'done') screen = 'standings';
}

if (shot) stageShot(shot);
requestAnimationFrame(frame);
