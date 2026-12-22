// Turbo Reef Grand Prix — race simulation: eight karts, three laps, drift
// boosts, item comebacks and rubber-banded rivals. Pure logic with a seeded
// RNG (no DOM, no clock), stepped by main.js and exercised by the tests.

import {
  TRACK_LENGTH, LAPS, pointAt, nearestOnTrack, surfaceAt,
  itemBoxSpots, BOOST_PADS, curvatureAhead, makeRng,
} from './track.js';

export const RACERS = [
  { name: 'YOU', color: '#ffcf3f', dark: '#c78f12', helmet: '#e33f4e' },
  { name: 'MIRA', color: '#ff5d8f', dark: '#c2335f', helmet: '#fff3f6' },
  { name: 'KOBO', color: '#37c8d9', dark: '#1d8fa3', helmet: '#123a5e' },
  { name: 'PIP', color: '#7ee06b', dark: '#49a83a', helmet: '#ff8a3d' },
  { name: 'SABLE', color: '#9b6bff', dark: '#6c3fd4', helmet: '#1c1430' },
  { name: 'ROOK', color: '#ff8a3d', dark: '#cc5f1a', helmet: '#2e7d5b' },
  { name: 'NIX', color: '#4d7cff', dark: '#2b4fc4', helmet: '#ffe9a8' },
  { name: 'TANSY', color: '#f2f2f2', dark: '#b9c2cc', helmet: '#37c8d9' },
];

export const ITEMS = {
  turbo: { label: 'TURBO', icon: '»' },
  shield: { label: 'BUBBLE', icon: '◎' },
  shell: { label: 'SHELL', icon: '✦' },
  peel: { label: 'PEEL', icon: '☾' },
};

const TOP_SPEED = 448;
const ACCEL = 330;
const BRAKE = 520;
const REVERSE_MAX = 130;

function wrapDelta(d) {
  const L = TRACK_LENGTH;
  while (d > L / 2) d -= L;
  while (d < -L / 2) d += L;
  return d;
}

function angleLerpTurn(current, target, maxStep) {
  let d = target - current;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return current + Math.max(-maxStep, Math.min(maxStep, d));
}

export function createRace(seed = 1) {
  const rng = makeRng(seed * 7919 + 13);
  const karts = RACERS.map((r, i) => {
    // Grid: two columns behind the start line, player in the back row so the
    // first corner is a fight through the pack.
    const row = Math.floor(i / 2), col = i % 2;
    const gridS = -70 - row * 78;
    const p = pointAt(gridS, col === 0 ? -38 : 38);
    return {
      id: i, name: r.name, color: r.color, dark: r.dark, helmet: r.helmet,
      isPlayer: i === 0,
      x: p.x, y: p.y, angle: p.angle, vx: 0, vy: 0, speed: 0,
      s: gridS, prevS: gridS, total: gridS, lap: 1, lapStart: 0,
      bestLap: null, lastLap: null, finished: false, finishTime: null,
      position: i + 1, surface: 'road',
      item: null, roulette: 0, shield: 0, boost: 0, spin: 0, stun: 0,
      drifting: false, driftDir: 0, driftCharge: 0, driftTier: 0,
      skill: i === 0 ? 1 : 0.9 + rng() * 0.13,
      lane: (rng() - 0.5) * 70, lanePhase: rng() * Math.PI * 2,
      itemTimer: 2 + rng() * 5, wrongWay: false, padCooldown: 0,
    };
  });
  return {
    seed, rng, karts,
    boxes: itemBoxSpots().map((b) => ({ ...b, active: true, respawn: 0 })),
    shells: [], peels: [], events: [],
    time: 0, countdown: 3.6, phase: 'countdown', // countdown -> racing -> done
    playerFinishAt: null,
  };
}

export function standings(race) {
  return [...race.karts].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.total - a.total;
  });
}

function rollItem(race, kart) {
  const pos = kart.position; // 1..8, trailing karts draw stronger comebacks
  const r = race.rng();
  if (pos <= 2) return r < 0.42 ? 'peel' : r < 0.78 ? 'shield' : 'turbo';
  if (pos <= 5) return r < 0.34 ? 'turbo' : r < 0.62 ? 'shell' : r < 0.84 ? 'shield' : 'peel';
  return r < 0.44 ? 'turbo' : r < 0.8 ? 'shell' : 'shield';
}

export function giveItem(race, kart, item = null) {
  kart.item = item ?? rollItem(race, kart);
  kart.roulette = 0;
  return kart.item;
}

export function useItem(race, kart) {
  if (!kart.item || kart.spin > 0 || kart.finished) return false;
  const item = kart.item;
  kart.item = null;
  if (item === 'turbo') {
    kart.boost = Math.max(kart.boost, 1.7);
    race.events.push({ type: 'boost', kart: kart.id });
  } else if (item === 'shield') {
    kart.shield = 9;
    race.events.push({ type: 'shield', kart: kart.id });
  } else if (item === 'shell') {
    const ahead = standings(race).filter((k) => k.id !== kart.id && !k.finished && k.total > kart.total);
    race.shells.push({
      x: kart.x + Math.cos(kart.angle) * 44, y: kart.y + Math.sin(kart.angle) * 44,
      angle: kart.angle, speed: 640, owner: kart.id,
      target: ahead.length ? ahead[ahead.length - 1].id : null, life: 6,
    });
    race.events.push({ type: 'shell', kart: kart.id });
  } else if (item === 'peel') {
    race.peels.push({
      x: kart.x - Math.cos(kart.angle) * 46, y: kart.y - Math.sin(kart.angle) * 46,
      owner: kart.id, life: 25, arm: 0.8,
    });
    race.events.push({ type: 'peel', kart: kart.id });
  }
  return true;
}

// A hit spins a kart exactly once; a bubble shield eats the hit instead.
export function hitKart(race, kart, source) {
  if (kart.finished || kart.spin > 0) return false;
  if (kart.shield > 0) {
    kart.shield = 0;
    race.events.push({ type: 'shield-block', kart: kart.id, source });
    return false;
  }
  kart.spin = 1.15;
  kart.boost = 0;
  kart.drifting = false;
  kart.driftCharge = 0;
  race.events.push({ type: 'spin', kart: kart.id, source });
  return true;
}

function aiInput(race, kart, dt) {
  const player = race.karts[0];
  const gap = kart.total - player.total; // >0 ahead of the player
  // Rubber-banding: rivals far ahead ease off, rivals left behind dig in.
  const band = Math.max(-0.09, Math.min(0.1, -gap / 9000));
  const curve = curvatureAhead(kart.s, 300);
  const lane = kart.lane + Math.sin(race.time * 0.35 + kart.lanePhase) * 26;
  const target = pointAt(kart.s + 190 + kart.speed * 0.32, lane);
  const want = Math.atan2(target.y - kart.y, target.x - kart.x);
  let d = want - kart.angle;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  const steer = Math.max(-1, Math.min(1, d * 2.4));
  const cornerSpeed = TOP_SPEED * kart.skill * (1 + band) * (1 - Math.min(0.42, curve * 0.34));
  kart.itemTimer -= dt;
  let use = false;
  if (kart.item && kart.itemTimer <= 0) {
    use = true;
    kart.itemTimer = 3 + race.rng() * 6;
  }
  return {
    steer,
    gas: kart.speed < cornerSpeed + 30,
    brake: kart.speed > cornerSpeed + 85 && curve > 0.55,
    drift: curve > 0.85 && kart.speed > 300 && Math.abs(steer) > 0.55,
    useItem: use,
    aiTop: TOP_SPEED * kart.skill * (1 + band),
  };
}

function stepKart(race, kart, input, dt) {
  const near = nearestOnTrack(kart.x, kart.y);
  kart.surface = surfaceAt(kart.x, kart.y, near.dist);
  kart.wrongWay = kart.speed > 60 &&
    (Math.cos(kart.angle) * near.tx + Math.sin(kart.angle) * near.ty) < -0.35;

  if (kart.spin > 0) {
    kart.spin -= dt;
    kart.angle += dt * 11;
    kart.speed = Math.max(0, kart.speed - 380 * dt);
  } else if (race.phase === 'racing' && !kart.finished) {
    const surfaceCap = kart.surface === 'off' ? 0.44 : kart.surface === 'dirt' ? 0.78 : 1;
    let top = (input.aiTop ?? TOP_SPEED) * surfaceCap;
    if (kart.boost > 0) top *= 1.52;
    if (input.gas) kart.speed += ACCEL * (kart.boost > 0 ? 1.5 : 1) * dt;
    if (input.brake) {
      kart.speed -= (kart.speed > 12 ? BRAKE : ACCEL * 0.55) * dt;
      if (kart.speed < -REVERSE_MAX) kart.speed = -REVERSE_MAX;
    }
    // Drag toward the surface cap: grass visibly bleeds speed.
    if (kart.speed > top) kart.speed = Math.max(top, kart.speed - 430 * dt);
    if (!input.gas && !input.brake) {
      kart.speed -= Math.sign(kart.speed) * Math.min(Math.abs(kart.speed), 95 * dt);
    }
    if (kart.speed > top + 130) kart.speed = top + 130;

    const grip = Math.min(1, Math.abs(kart.speed) / 190);
    const wantDrift = input.drift && Math.abs(input.steer) > 0.25 && kart.speed > 215;
    if (wantDrift && !kart.drifting) {
      kart.drifting = true;
      kart.driftDir = Math.sign(input.steer);
      kart.driftCharge = 0;
    }
    if (kart.drifting) {
      if (!input.drift || kart.speed < 150) {
        // Release: the charge pays out as boost, blue then orange tier.
        if (kart.driftCharge >= 0.55) {
          kart.boost = Math.max(kart.boost, kart.driftCharge >= 1.25 ? 1.5 : 0.85);
          race.events.push({ type: 'drift-boost', kart: kart.id, tier: kart.driftTier });
        }
        kart.drifting = false;
        kart.driftCharge = 0;
        kart.driftTier = 0;
      } else {
        kart.driftCharge += dt;
        kart.driftTier = kart.driftCharge >= 1.25 ? 2 : kart.driftCharge >= 0.55 ? 1 : 0;
        kart.angle += kart.driftDir * 2.55 * grip * dt;
        kart.speed = Math.max(190, kart.speed - 26 * dt);
      }
    }
    if (!kart.drifting) {
      kart.angle += input.steer * 2.35 * grip * Math.sign(kart.speed || 1) * dt;
    }
  } else {
    kart.speed = Math.max(0, kart.speed - 260 * dt);
  }

  if (kart.boost > 0) kart.boost -= dt;
  if (kart.shield > 0) kart.shield -= dt;
  if (kart.padCooldown > 0) kart.padCooldown -= dt;

  // Velocity blends toward heading; drifting keeps a slide angle.
  const slide = kart.drifting ? kart.driftDir * 0.42 : 0;
  const moveAngle = kart.angle - slide * 0.55;
  const tx = Math.cos(moveAngle) * kart.speed;
  const ty = Math.sin(moveAngle) * kart.speed;
  const blend = kart.drifting ? 3.2 : 9;
  kart.vx += (tx - kart.vx) * Math.min(1, blend * dt);
  kart.vy += (ty - kart.vy) * Math.min(1, blend * dt);
  kart.x += kart.vx * dt;
  kart.y += kart.vy * dt;
  kart.x = Math.max(40, Math.min(2760, kart.x));
  kart.y = Math.max(40, Math.min(1960, kart.y));

  // Progress: unwrap arc position so laps and positions never jump.
  const after = nearestOnTrack(kart.x, kart.y);
  const delta = wrapDelta(after.s - kart.prevS);
  if (Math.abs(delta) < 420) kart.total += delta;
  kart.prevS = after.s;
  kart.s = after.s;
  kart.lateral = after.lateral;

  const lapNow = Math.min(LAPS, Math.floor(Math.max(0, kart.total) / TRACK_LENGTH) + 1);
  if (lapNow > kart.lap && !kart.finished) {
    kart.lastLap = race.time - kart.lapStart;
    if (kart.bestLap === null || kart.lastLap < kart.bestLap) kart.bestLap = kart.lastLap;
    kart.lapStart = race.time;
    kart.lap = lapNow;
    race.events.push({ type: 'lap', kart: kart.id, lap: lapNow });
  }
  if (!kart.finished && kart.total >= LAPS * TRACK_LENGTH) {
    kart.finished = true;
    kart.finishTime = race.time;
    kart.lastLap = race.time - kart.lapStart;
    if (kart.bestLap === null || kart.lastLap < kart.bestLap) kart.bestLap = kart.lastLap;
    race.events.push({ type: 'finish', kart: kart.id });
    if (kart.isPlayer) race.playerFinishAt = race.time;
  }

  // Item boxes and boost pads.
  if (race.phase === 'racing' && !kart.finished) {
    for (const box of race.boxes) {
      if (box.active && !kart.item && kart.roulette <= 0 &&
          Math.hypot(kart.x - box.x, kart.y - box.y) < 40) {
        box.active = false;
        box.respawn = 6;
        kart.roulette = 0.75;
        race.events.push({ type: 'pickup', kart: kart.id });
      }
    }
    if (kart.roulette > 0) {
      kart.roulette -= dt;
      if (kart.roulette <= 0) giveItem(race, kart);
    }
    if (kart.padCooldown <= 0) {
      for (const pad of BOOST_PADS) {
        if (Math.hypot(kart.x - pad.x, kart.y - pad.y) < 52 && kart.surface === 'road') {
          kart.boost = Math.max(kart.boost, 0.95);
          kart.padCooldown = 2.5;
          race.events.push({ type: 'pad', kart: kart.id });
        }
      }
    }
  }
  if (input.useItem) useItem(race, kart);
}

function stepProjectiles(race, dt) {
  for (const shell of race.shells) {
    shell.life -= dt;
    const target = race.karts[shell.target];
    if (target && !target.finished) {
      const want = Math.atan2(target.y - shell.y, target.x - shell.x);
      shell.angle = angleLerpTurn(shell.angle, want, 2.6 * dt);
    }
    shell.x += Math.cos(shell.angle) * shell.speed * dt;
    shell.y += Math.sin(shell.angle) * shell.speed * dt;
    for (const kart of race.karts) {
      if (kart.id === shell.owner || kart.finished) continue;
      if (Math.hypot(kart.x - shell.x, kart.y - shell.y) < 36) {
        hitKart(race, kart, 'shell');
        shell.life = 0;
        break;
      }
    }
  }
  race.shells = race.shells.filter((s) => s.life > 0);

  for (const peel of race.peels) {
    peel.life -= dt;
    if (peel.arm > 0) peel.arm -= dt;
    for (const kart of race.karts) {
      if (kart.finished || (kart.id === peel.owner && peel.arm > 0)) continue;
      if (Math.hypot(kart.x - peel.x, kart.y - peel.y) < 34) {
        hitKart(race, kart, 'peel');
        peel.life = 0;
        break;
      }
    }
  }
  race.peels = race.peels.filter((p) => p.life > 0);
}

function collideKarts(race) {
  const karts = race.karts;
  for (let i = 0; i < karts.length; i++) {
    for (let j = i + 1; j < karts.length; j++) {
      const a = karts[i], b = karts[j];
      const dx = b.x - a.x, dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      if (d > 0.01 && d < 46) {
        const push = (46 - d) / 2;
        const nx = dx / d, ny = dy / d;
        a.x -= nx * push; a.y -= ny * push;
        b.x += nx * push; b.y += ny * push;
        const avg = (a.speed + b.speed) / 2;
        a.speed += (avg - a.speed) * 0.35;
        b.speed += (avg - b.speed) * 0.35;
      }
    }
  }
}

// Advance the whole race. playerInput: {steer -1..1, gas, brake, drift, useItem}
export function stepRace(race, playerInput, dt) {
  race.events.length = 0;
  if (race.phase === 'countdown') {
    race.countdown -= dt;
    if (race.countdown <= 0) {
      race.phase = 'racing';
      race.time = 0;
      for (const k of race.karts) k.lapStart = 0;
      race.events.push({ type: 'go' });
    }
    return race;
  }
  race.time += dt;
  for (const box of race.boxes) {
    if (!box.active) {
      box.respawn -= dt;
      if (box.respawn <= 0) box.active = true;
    }
  }
  for (const kart of race.karts) {
    const input = kart.isPlayer ? playerInput : aiInput(race, kart, dt);
    stepKart(race, kart, input, dt);
  }
  collideKarts(race);
  stepProjectiles(race, dt);
  const order = standings(race);
  order.forEach((kart, i) => { kart.position = i + 1; });
  if (race.playerFinishAt !== null && race.time > race.playerFinishAt + 2.2) {
    race.phase = 'done';
  }
  if (race.karts.every((k) => k.finished)) race.phase = 'done';
  return race;
}

export function formatTime(sec) {
  if (sec === null || sec === undefined || !isFinite(sec)) return '--:--.-';
  const m = Math.floor(sec / 60);
  const s = sec - m * 60;
  return `${m}:${s.toFixed(1).padStart(4, '0')}`;
}
