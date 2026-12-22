// Turbo Reef Grand Prix — race logic tests (node tests/race.test.mjs).
// Simulates whole races headlessly: laps, positions, items, drift, finish.
import assert from 'node:assert';
import { createRace, stepRace, giveItem, useItem, hitKart, standings } from '../game/src/race.js';
import { TRACK_LENGTH, pointAt } from '../game/src/track.js';

const idle = { steer: 0, gas: false, brake: false, drift: false, useItem: false };
const gas = { ...idle, gas: true };

function run(race, seconds, input = gas) {
  const steps = Math.round(seconds * 60);
  for (let i = 0; i < steps; i++) stepRace(race, input, 1 / 60);
}

// 1. Countdown gates movement, then the field launches.
{
  const race = createRace(7);
  const startX = race.karts[1].x;
  run(race, 2);
  assert.equal(race.phase, 'countdown');
  assert.equal(race.karts[1].x, startX, 'karts hold on the grid during countdown');
  run(race, 3);
  assert.equal(race.phase, 'racing');
  assert.ok(race.karts[1].total > 100, 'AI launches after GO');
  console.log('ok countdown + launch');
}

// 2. A full AI race finishes: someone crosses after 3 laps, standings sorted,
//    lap times recorded, positions 1..8 unique.
{
  const race = createRace(11);
  run(race, 4); // countdown
  let t = 0;
  while (!race.karts.some((k) => k.finished) && t < 240) {
    run(race, 1);
    t++;
  }
  assert.ok(race.karts.some((k) => k.finished), `a kart finishes 3 laps (t=${t}s)`);
  const winner = standings(race)[0];
  assert.ok(winner.finished && winner.finishTime > 40 && winner.finishTime < 200,
    `winner time sane: ${winner.finishTime}`);
  assert.ok(winner.bestLap > 12, `best lap recorded: ${winner.bestLap}`);
  const positions = race.karts.map((k) => k.position).sort((a, b) => a - b);
  assert.deepEqual(positions, [1, 2, 3, 4, 5, 6, 7, 8]);
  console.log(`ok full race, winner ${winner.name} in ${winner.finishTime.toFixed(1)}s, best lap ${winner.bestLap.toFixed(1)}s`);
}

// 3. Lap counting: teleporting progress across the line increments the lap
//    exactly once and records a lap time.
{
  const race = createRace(3);
  run(race, 4);
  const ai = race.karts[1];
  const p = pointAt(TRACK_LENGTH - 30, 0);
  ai.x = p.x; ai.y = p.y; ai.angle = p.angle; ai.speed = 420;
  ai.vx = Math.cos(p.angle) * 420; ai.vy = Math.sin(p.angle) * 420;
  ai.s = TRACK_LENGTH - 30; ai.prevS = ai.s; ai.total = TRACK_LENGTH - 30;
  ai.lap = 1; ai.lapStart = race.time - 30;
  run(race, 1.2);
  assert.equal(ai.lap, 2, 'crossing the line starts lap 2');
  assert.ok(ai.lastLap > 29 && ai.lastLap < 33, `lap time ~30s: ${ai.lastLap}`);
  console.log('ok lap counting');
}

// 4. Items: shell spins the kart ahead exactly once; shield eats a hit;
//    peel drops and arms; turbo boosts.
{
  const race = createRace(5);
  run(race, 4);
  const player = race.karts[0];
  const rival = race.karts[1];
  // Put the rival 260 units ahead on the road, both at speed.
  const base = pointAt(600, 0);
  const ahead = pointAt(860, 0);
  Object.assign(player, { x: base.x, y: base.y, angle: base.angle, speed: 400, total: 600, s: 600, prevS: 600 });
  Object.assign(rival, { x: ahead.x, y: ahead.y, angle: ahead.angle, speed: 400, total: 860, s: 860, prevS: 860 });
  player.vx = Math.cos(base.angle) * 400; player.vy = Math.sin(base.angle) * 400;
  giveItem(race, player, 'shell');
  assert.ok(useItem(race, player));
  assert.equal(race.shells.length, 1);
  let spun = false;
  for (let i = 0; i < 180 && !spun; i++) {
    stepRace(race, gas, 1 / 60);
    if (rival.spin > 0) spun = true;
  }
  assert.ok(spun, 'shell finds and spins the rival');
  const spinOnce = hitKart(race, rival, 'shell');
  assert.equal(spinOnce, false, 'a spinning kart is not spun again');

  rival.spin = 0;
  rival.shield = 5;
  assert.equal(hitKart(race, rival, 'peel'), false, 'shield blocks the hit');
  assert.equal(rival.shield, 0, 'shield is consumed');
  assert.equal(rival.spin, 0);

  giveItem(race, player, 'turbo');
  useItem(race, player);
  assert.ok(player.boost > 1, 'turbo boosts');
  giveItem(race, player, 'peel');
  useItem(race, player);
  assert.equal(race.peels.length, 1, 'peel drops behind');
  console.log('ok items: shell/shield/turbo/peel');
}

// 5. Drift: holding drift through a steer charges, releasing pays out boost.
{
  const race = createRace(9);
  run(race, 4);
  const player = race.karts[0];
  const p = pointAt(900, 0);
  Object.assign(player, { x: p.x, y: p.y, angle: p.angle, speed: 420, total: 900, s: 900, prevS: 900 });
  player.vx = Math.cos(p.angle) * 420; player.vy = Math.sin(p.angle) * 420;
  for (let i = 0; i < 90; i++) {
    stepRace(race, { steer: 1, gas: true, brake: false, drift: true, useItem: false }, 1 / 60);
  }
  assert.ok(player.drifting && player.driftTier >= 1,
    `drift charged (tier ${player.driftTier}, charge ${player.driftCharge.toFixed(2)})`);
  stepRace(race, { steer: 0, gas: true, brake: false, drift: false, useItem: false }, 1 / 60);
  assert.ok(!player.drifting && player.boost > 0.5, 'release pays out drift boost');
  console.log('ok drift charge + boost');
}

// 6. Off-track bleeds speed; item boxes hand out items via roulette.
{
  const race = createRace(13);
  run(race, 4);
  const player = race.karts[0];
  // Island centre is grass, far from the road.
  Object.assign(player, { x: 1400, y: 1000, angle: 0, speed: 440, vx: 440, vy: 0 });
  run(race, 1.6);
  assert.equal(player.surface, 'off');
  assert.ok(player.speed < 260, `grass caps speed: ${player.speed.toFixed(0)}`);

  const box = race.boxes[0];
  Object.assign(player, { x: box.x, y: box.y, angle: 0, speed: 200, item: null, roulette: 0 });
  run(race, 1.4);
  assert.ok(player.item, `item box gave ${player.item}`);
  assert.equal(box.active, false, 'box consumed and respawning');
  console.log('ok off-track slowdown + item box');
}

console.log('ALL RACE TESTS PASSED');
