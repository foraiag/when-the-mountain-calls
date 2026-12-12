// Headless tests + bot playthrough. Run: node tests/run.mjs
import assert from 'node:assert';
import {
  createGame, move, findPath, region, foeAt, dist, throwStone, ringBell,
  interact, rest, waitTurn, DIRS,
} from '../game/src/game.js';
import { GEAR } from '../game/src/data.js';
import { renderMap, minimap, tacticsText, dangerTiles, hpPips } from '../game/src/render.js';
import { stageShot } from '../game/src/shots.js';

function dirToward(state, foe) {
  for (const [name, [dx, dy]] of Object.entries(DIRS)) {
    if (state.player.x + dx === foe.x && state.player.y + dy === foe.y) return name;
  }
  return null;
}

function botStep(state) {
  const r = region(state);
  const p = state.player;
  // Fight or flee: strike adjacent foes, stone-stun when hurt.
  const adjacent = r.foes.filter((f) => f.hp > 0 && dist(p, f) <= 1);
  if (adjacent.length) {
    if (p.hp <= 5 && p.stones > 0) { throwStone(state); return; }
    if (adjacent.length >= 2 && p.gear.has('bell') && p.bellCooldown === 0) { ringBell(state); return; }
    move(state, dirToward(state, adjacent[0]));
    return;
  }
  // Rest when hurt and a fire is near: walk to a tile beside the fire,
  // rest only once actually beside it (resting from afar never advances).
  if (p.hp <= 7 && p.rations > 0 && r.campfire && dist(p, r.campfire) <= 6) {
    if (dist(p, r.campfire) <= 1) { rest(state); return; }
    for (const [dx, dy] of Object.values(DIRS)) {
      const path = findPath(state, r.campfire.x + dx, r.campfire.y + dy);
      if (path && path.length) { move(state, path[0]); return; }
    }
    // Fire unreachable: fall through and keep moving instead of looping.
  }
  // Decide the target tile.
  let target = null;
  const gearHere = r.items.find((i) => i.kind === 'gear' && !p.gear.has(i.gearId));
  if (!state.objectiveDone && gearHere && dist(p, gearHere) <= 1) {
    // Step straight onto adjacent gear; pathing can orbit it in wind.
    const step = Object.entries(DIRS).find(([, [dx, dy]]) => p.x + dx === gearHere.x && p.y + dy === gearHere.y);
    if (step) { move(state, step[0]); return; }
  }
  if (!state.objectiveDone && gearHere) target = gearHere;
  else if (!state.objectiveDone && state.regionIndex === 8) {
    if (state.questType === 'beast') {
      const beast = r.foes.find((f) => f.kind === 'beast' && f.hp > 0);
      if (beast) {
        if (p.gear.has('bell') && dist(p, beast) <= 2 && p.bellCooldown === 0) { ringBell(state); return; }
        target = beast;
      }
    } else {
      const shrine = state.regions[8].shrine;
      if (dist(p, shrine) <= 1) { interact(state); return; }
      target = { x: shrine.x - 1, y: shrine.y };
    }
  } else if (!state.objectiveDone) target = r.exit;
  else target = r.entry;
  if (!target) { move(state, 'w'); return; }
  // Path to the target, or beside it when the target itself is solid/a foe.
  let path = findPath(state, target.x, target.y);
  if (!path || !path.length) {
    for (const [dx, dy] of Object.values(DIRS)) {
      path = findPath(state, target.x + dx, target.y + dy);
      if (path && path.length) break;
    }
  }
  if (path && path.length) { move(state, path[0]); return; }
  // Blocked by a foe on the path: go fight it. A foe's own tile is solid to
  // findPath, so path to a tile beside the nearest foe we can actually reach.
  const blockers = r.foes.filter((f) => f.hp > 0).sort((a, b) => dist(p, a) - dist(p, b));
  for (const blocker of blockers) {
    for (const [dx, dy] of Object.values(DIRS)) {
      const bp = findPath(state, blocker.x + dx, blocker.y + dy);
      if (bp && bp.length) { move(state, bp[0]); return; }
    }
  }
  // No route at all (gate gear missing?): wait a turn so foes move off.
  waitTurn(state);
}

function playBot(seed, maxTurns = 4000) {
  const state = createGame(seed);
  state.phase = 'play';
  let steps = 0;
  const seen = new Map();
  while (state.phase === 'play' && steps < maxTurns) {
    const here = `${state.regionIndex}:${state.player.x},${state.player.y}:${state.objectiveDone}`;
    seen.set(here, (seen.get(here) || 0) + 1);
    if (seen.get(here) > 14) {
      // Anti-loop nudge: sidestep like a human who noticed the ice.
      move(state, ['n', 's', 'e', 'w'][steps % 4]);
      seen.clear();
    } else {
      botStep(state);
    }
    steps += 1;
  }
  return { state, steps };
}

// Determinism: same seed, same quest and pass.
{
  const a = createGame('42');
  const b = createGame('42');
  assert.equal(a.questType, b.questType);
  assert.equal(JSON.stringify(a.regions[4].tiles), JSON.stringify(b.regions[4].tiles));
  console.log(`determinism ok (seed 42 quest: ${a.questType})`);
}

// Every seed: nine regions, gear before its gate, clue names the quest.
{
  const quests = new Set();
  for (let seed = 1; seed <= 60; seed += 1) {
    const s = createGame(String(seed));
    quests.add(s.questType);
    assert.equal(s.regions.length, 9);
    assert.ok(s.clue.includes('Summit Shrine'));
    for (const [id, gear] of Object.entries(GEAR)) {
      const placed = s.regions[gear.where - 1].items.some((i) => i.gearId === id);
      assert.ok(placed, `${id} placed in region ${gear.where} (seed ${seed})`);
    }
  }
  assert.equal(quests.size, 3, 'all three quest types appear');
  console.log('60 seeds: 9 regions, gear placement, all 3 quests ok');
}

// Presentation telegraphs: the lunge lane is drawn on the map, foe HP shows
// as pips, the minimap names all nine regions, death shows its outcome.
{
  const cover = stageShot('cover', createGame('7'));
  const map = renderMap(cover);
  assert.ok(map.includes('danger-lunge'), 'cover draws the wolf lunge lane');
  assert.ok(map.includes('p-danger'), 'player tile flagged in the lane');
  assert.ok(minimap(cover).includes('9★'), 'minimap marks the quest region');
  assert.ok(!minimap(cover).includes('?'), 'minimap never hides a region number');
  assert.ok(tacticsText(cover).includes('●'), 'tactics show foe HP pips');
  assert.equal(hpPips({ kind: 'wolf', hp: 2 }), '●●○');
  assert.ok(dangerTiles(cover).size >= 2, 'danger tiles cover lane + player');
  const end = stageShot('end', createGame('7'));
  assert.equal(end.phase, 'dead');
  assert.ok(end.outcome.includes('Died'), 'death outcome is reported');
  console.log('telegraphs, pips, minimap, death outcome ok');
}

// Bot playthroughs across seeds and quest types.
{
  let wins = 0;
  let deaths = 0;
  let stuck = 0;
  const byQuest = {};
  const SEEDS = Number(process.env.BOT_SEEDS || 200);
  for (let seed = 1; seed <= SEEDS; seed += 1) {
    const { state, steps } = playBot(String(seed));
    byQuest[state.questType] = byQuest[state.questType] || { w: 0, d: 0, s: 0 };
    if (state.phase === 'won') { wins += 1; byQuest[state.questType].w += 1; }
    else if (state.phase === 'dead') { deaths += 1; byQuest[state.questType].d += 1; }
    else { stuck += 1; byQuest[state.questType].s += 1; }
    console.log(`seed ${seed} ${state.questType}: ${state.phase} in ${steps} steps, hp ${state.player.hp}, gear ${[...state.player.gear].join(',')}`);
  }
  console.log(`bot: ${wins} wins, ${deaths} deaths, ${stuck} stuck of ${SEEDS}`, byQuest);
  assert.ok(wins >= SEEDS * 0.4, `bot should win a good share, won ${wins}/${SEEDS}`);
  assert.equal(stuck, 0, 'bot must never get permanently stuck');
}

console.log('ALL TESTS PASSED');
