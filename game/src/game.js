// Game rules: turns, tactical combat, gear gates, the quest and the changed return.
// Pure logic with no DOM, so tests and the screenshot staging can drive it directly.

import { makeRng } from './rng.js';
import { GEAR, FOES, QUESTS, WIDTH, HEIGHT } from './data.js';
import { generatePass, changePass, key, inBounds } from './world.js';

export const DIRS = {
  n: [0, -1], s: [0, 1], w: [-1, 0], e: [1, 0],
  ne: [1, -1], nw: [-1, -1], se: [1, 1], sw: [-1, 1],
};

export function createGame(seed) {
  const rng = makeRng(seed);
  const questType = rng.pick(Object.keys(QUESTS));
  const regions = generatePass(rng, questType);
  const quest = QUESTS[questType];
  const state = {
    seed: String(seed),
    rng,
    questType,
    quest,
    regions,
    regionIndex: 0,
    player: {
      x: 2, y: 10, hp: 16, maxHp: 16, stamina: 10, maxStamina: 10,
      stones: 3, rations: 2, oil: 2, gear: new Set(), bellCooldown: 0,
    },
    turn: 0,
    phase: 'title', // title | play | dead | won
    objectiveDone: false,
    returning: false,
    channel: 0,
    bellRings: 0,
    kills: 0,
    log: [],
    banner: '',
    outcome: '',
    shoveMode: false,
    windDir: 1,
    clue: `True clue: ${quest.target} waits at the Summit Shrine (region 9 of 9). ` +
      `The way is gated by scree, darkness and a chasm — find pitons, a lantern and a rope. ${quest.clueTail}`,
  };
  regions[0].visited = true;
  log(state, 'The mountain calls. Read the clue cairn (!), then head east (>).');
  return state;
}

export function log(state, text) {
  state.log.push(text);
  if (state.log.length > 40) state.log.shift();
}

export const region = (state) => state.regions[state.regionIndex];
export const tileAt = (state, x, y) => (inBounds(x, y) ? region(state).tiles[y][x] : '#');
export const foeAt = (state, x, y) => region(state).foes.find((f) => foeHp(f) > 0 && f.x === x && f.y === y);

export function foeHp(foe) {
  if (foe.hp === undefined) foe.hp = FOES[foe.kind].hp;
  return foe.hp;
}

function passable(state, x, y, forFoe = false) {
  if (!inBounds(x, y)) return false;
  const t = tileAt(state, x, y);
  if (t === '#' || t === 'T' || t === '&' || t === '!' || t === 'O') return false;
  if (t === '^') return !forFoe && state.player.gear.has('pitons');
  if (t === '=') {
    if (forFoe) return false;
    const gate = region(state).gate;
    return state.player.gear.has('rope') && gate && y === gate.bridgeY;
  }
  return true;
}

export function hasGear(state, id) {
  return state.player.gear.has(id);
}

function damagePlayer(state, amount, source) {
  if (amount <= 0 || state.phase !== 'play') return;
  state.player.hp -= amount;
  log(state, `${source} hits you for ${amount}. HP ${Math.max(0, state.player.hp)}/${state.player.maxHp}.`);
  if (state.player.hp <= 0) {
    state.phase = 'dead';
    state.outcome = `Died in ${region(state).name} on turn ${state.turn}. ` +
      `Quest ${state.objectiveDone ? 'settled, but the mountain kept you' : 'unfinished'}. Seed ${state.seed}.`;
    log(state, 'Death ends the run.');
  }
}

function completeObjective(state, how) {
  if (state.objectiveDone) return;
  state.objectiveDone = true;
  state.returning = true;
  const changes = changePass(state.regions, state.rng);
  state.banner = 'THE PASS HAS CHANGED — GET HOME (<)';
  log(state, how);
  for (const change of changes) log(state, change);
  state.windDir = -1;
}

function hurtFoe(state, foe, amount, how) {
  foeHp(foe);
  if (foe.kind === 'wraith' && !foe.stunned && !(hasGear(state, 'lantern') && dist(state.player, foe) <= 5)) {
    log(state, 'Your blow passes through the wraith. Lantern light or the bell first.');
    return false;
  }
  foe.hp -= amount;
  log(state, `${how} ${FOES[foe.kind].name} for ${amount}.`);
  if (foe.kind === 'beast' && state.questType === 'beast' && foe.hp <= FOES.beast.hp / 2 && foe.hp > 0) {
    foe.hp = 0;
    completeObjective(state, 'Wounded and bell-shy, the Pale Beast flees over the ridge. Driven out!');
    return true;
  }
  if (foe.hp <= 0) {
    state.kills += 1;
    log(state, `${FOES[foe.kind].name} is down.`);
    if (state.rng.chance(0.5)) {
      region(state).items.push({ kind: state.rng.chance(0.6) ? 'stone' : 'ration', x: foe.x, y: foe.y });
    }
  }
  return true;
}

export const dist = (a, b) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));

function pickup(state) {
  const items = region(state).items;
  const idx = items.findIndex((i) => i.x === state.player.x && i.y === state.player.y);
  if (idx === -1) return;
  const [item] = items.splice(idx, 1);
  if (item.kind === 'gear') {
    state.player.gear.add(item.gearId);
    log(state, `Gear found: ${GEAR[item.gearId].name}. ${GEAR[item.gearId].use}`);
  } else if (item.kind === 'stone') {
    state.player.stones += 1;
    log(state, `Picked up a throwing stone (${state.player.stones}).`);
  } else if (item.kind === 'ration') {
    state.player.rations += 1;
    log(state, `Picked up a ration (${state.player.rations}). Rest at a campfire with R.`);
  }
}

function enterRegion(state, index, fromEast) {
  state.regionIndex = index;
  const r = region(state);
  r.visited = true;
  for (const foe of r.foes) foeHp(foe);
  state.player.x = fromEast ? WIDTH - 3 : 2;
  state.player.y = fromEast ? r.exit.y : r.entry.y;
  if (!passable(state, state.player.x, state.player.y)) {
    outer: for (let y = 2; y < HEIGHT - 2; y += 1) {
      for (let x = 1; x < WIDTH - 1; x += 1) {
        if (passable(state, x, y) && !foeAt(state, x, y)) {
          state.player.x = x; state.player.y = y; break outer;
        }
      }
    }
  }
  log(state, `Region ${index + 1}/9: ${r.name}. ${r.blurb}`);
  if (r.changed && state.returning) log(state, 'This place is not as you left it.');
}

function terrainEffects(state) {
  const t = tileAt(state, state.player.x, state.player.y);
  const p = state.player;
  if (t === '~' && !hasGear(state, 'snowshoes')) {
    p.stamina -= 1;
    if (p.stamina <= 0) { p.stamina = 0; damagePlayer(state, 1, 'The cold'); }
    else log(state, `Deep snow saps you. Stamina ${p.stamina}. Snowshoes would help.`);
  } else if (p.stamina < p.maxStamina && state.turn % 3 === 0) {
    p.stamina += 1;
  }
  if (t === '^') log(state, 'Pitons bite. You climb the scree, slowly and surely.');
  if (t === '=') log(state, 'Your rope holds. Do not look down.');
}

function slideOnIce(state, dx, dy) {
  // Black ice: keep sliding while the next tile is also ice and free.
  let guard = 0;
  while (tileAt(state, state.player.x, state.player.y) === '*' && guard < 6) {
    guard += 1;
    const nx = state.player.x + dx;
    const ny = state.player.y + dy;
    if (!passable(state, nx, ny) || foeAt(state, nx, ny)) break;
    if (tileAt(state, nx, ny) !== '*') break;
    state.player.x = nx;
    state.player.y = ny;
  }
  if (guard > 1) log(state, 'The ice carries you further than you meant to go.');
}

export function move(state, dirName) {
  if (state.phase !== 'play') return false;
  const [dx, dy] = DIRS[dirName];
  const nx = state.player.x + dx;
  const ny = state.player.y + dy;
  const foe = foeAt(state, nx, ny);
  if (state.shoveMode) {
    state.shoveMode = false;
    if (foe) return shove(state, foe, dx, dy);
    log(state, 'Nothing there to shove.');
    return false;
  }
  if (foe) {
    const dmg = hasGear(state, 'axe') ? 3 : 2;
    hurtFoe(state, foe, dmg, 'You strike');
    return endTurn(state);
  }
  const t = tileAt(state, nx, ny);
  if (t === '^' && !hasGear(state, 'pitons')) {
    log(state, 'Scree wall. Without pitons this is a one-way slide to nowhere.');
    return false;
  }
  if (t === '=' && !passable(state, nx, ny)) {
    log(state, hasGear(state, 'rope')
      ? 'The rope crossing is elsewhere on this chasm. Follow the clue of worn stone.'
      : 'A chasm. No rope, no crossing.');
    return false;
  }
  if (t === 'O') return interact(state);
  if (!passable(state, nx, ny)) {
    if (t === '!') log(state, state.clue);
    else if (t === '&') log(state, 'A campfire. Press R to rest and eat (heals 6).');
    return false;
  }
  state.player.x = nx;
  state.player.y = ny;
  slideOnIce(state, dx, dy);
  pickup(state);
  const here = tileAt(state, state.player.x, state.player.y);
  if (here === '>' && state.regionIndex < 8) {
    enterRegion(state, state.regionIndex + 1, false);
  } else if (here === '<') {
    if (state.regionIndex === 0) {
      if (state.objectiveDone) {
        state.phase = 'won';
        state.outcome = `${state.quest.title}: done, and home again. ${state.turn} turns, ` +
          `${state.kills} foes down, HP ${state.player.hp}/${state.player.maxHp}. Seed ${state.seed}.`;
        log(state, 'Home. The mountain lets you go — this time.');
      } else {
        log(state, 'Home is behind you, but the quest is not settled. The mountain is still calling.');
      }
    } else {
      enterRegion(state, state.regionIndex - 1, true);
    }
  }
  terrainEffects(state);
  return endTurn(state);
}

export function shove(state, foe, dx, dy) {
  const nx = foe.x + dx;
  const ny = foe.y + dy;
  const t = tileAt(state, nx, ny);
  if (t === '=' || t === '^') {
    foe.hp = 0;
    state.kills += 1;
    log(state, `You shove the ${FOES[foe.kind].name} into the ${t === '=' ? 'chasm' : 'scree'}. Gone.`);
  } else if (!passable(state, nx, ny, true) || foeAt(state, nx, ny)) {
    hurtFoe(state, foe, 2, 'Slammed into stone, you hurt');
    foe.stunned = 1;
  } else {
    foe.x = nx; foe.y = ny;
    if (t === '*') {
      foe.stunned = 1;
      hurtFoe(state, foe, 1, 'Shoved onto black ice, you hurt');
      log(state, 'It skids and sprawls: stunned for a turn.');
    } else if (t === '~') {
      foe.stunned = 1;
      log(state, `Shoved into deep snow: the ${FOES[foe.kind].name} flounders, stunned.`);
    } else {
      log(state, `You shove the ${FOES[foe.kind].name} back a step. Space is a weapon too.`);
    }
  }
  return endTurn(state);
}

export function throwStone(state) {
  if (state.phase !== 'play') return false;
  if (state.player.stones <= 0) { log(state, 'No stones left.'); return false; }
  const targets = region(state).foes
    .filter((f) => f.hp > 0 && dist(state.player, f) <= 6)
    .sort((a, b) => dist(state.player, a) - dist(state.player, b));
  if (!targets.length) { log(state, 'No foe in stone range (6).'); return false; }
  state.player.stones -= 1;
  const foe = targets[0];
  foe.stunned = Math.max(foe.stunned || 0, 1);
  hurtFoe(state, foe, 1, 'Your stone cracks');
  log(state, `The ${FOES[foe.kind].name} is stunned. That bought you a turn — spend it well.`);
  return endTurn(state);
}

export function ringBell(state) {
  if (state.phase !== 'play') return false;
  if (!hasGear(state, 'bell')) { log(state, 'You have no bell. The Storm Bell waits in region 7.'); return false; }
  if (state.player.bellCooldown > 0) { log(state, `The bell needs ${state.player.bellCooldown} more turns.`); return false; }
  state.player.bellCooldown = 6;
  let hit = 0;
  for (const foe of region(state).foes) {
    if (foe.hp > 0 && dist(state.player, foe) <= 2) {
      foe.stunned = Math.max(foe.stunned || 0, 2);
      hit += 1;
      if (foe.kind === 'beast' && state.questType === 'beast') {
        state.bellRings += 1;
        log(state, `The bell tolls beside the Pale Beast (${state.bellRings}/2). It hates that sound.`);
        if (state.bellRings >= 2) {
          foe.hp = 0;
          completeObjective(state, 'Two tolls of the Storm Bell and the Pale Beast breaks and runs. Driven out!');
        }
      }
    }
  }
  log(state, hit ? `The Storm Bell stuns ${hit} foe(s) around you.` : 'The bell tolls over empty snow. Every wolf in the pass heard that.');
  return endTurn(state);
}

export function pourOil(state) {
  if (state.phase !== 'play') return false;
  if (state.player.oil <= 0) { log(state, 'No oil left.'); return false; }
  state.player.oil -= 1;
  const { x, y } = state.player;
  region(state).tiles[y][x] = '*';
  log(state, 'You slick the snow behind you with oil. Whatever follows will slide.');
  return endTurn(state);
}

export function rest(state) {
  if (state.phase !== 'play') return false;
  const nearFire = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]
    .some(([dx, dy]) => tileAt(state, state.player.x + dx, state.player.y + dy) === '&');
  if (!nearFire) { log(state, 'Rest needs a campfire (&).'); return false; }
  if (state.player.rations <= 0) { log(state, 'No rations. Resting hungry heals nothing.'); return false; }
  state.player.rations -= 1;
  state.player.hp = Math.min(state.player.maxHp, state.player.hp + 6);
  state.player.stamina = state.player.maxStamina;
  log(state, `You eat by the fire. HP ${state.player.hp}/${state.player.maxHp}.`);
  return endTurn(state);
}

export function interact(state) {
  if (state.phase !== 'play') return false;
  const shrine = state.regions[8].shrine;
  const nearShrine = state.regionIndex === 8 && dist(state.player, shrine) <= 1;
  if (!nearShrine) {
    if (tileAt(state, state.player.x + 1, state.player.y) === '!' ||
        tileAt(state, state.player.x - 1, state.player.y) === '!') log(state, state.clue);
    else log(state, 'Nothing to use here. E works at the Summit Shrine.');
    return false;
  }
  if (state.questType === 'relic') {
    if (!state.objectiveDone) completeObjective(state, 'You lift the Sun Bell. It rings once, by itself. Now carry it home.');
  } else if (state.questType === 'curse') {
    state.channel += 1;
    log(state, `You channel at the curse stone (${state.channel}/3). The pines lean in.`);
    if (state.channel >= 3) completeObjective(state, 'The Hollow Curse cracks like lake ice. Broken. Now get home.');
    else {
      const r = region(state);
      r.foes.push({ kind: 'wraith', x: 26, y: 6 + state.channel * 3, homeRegion: 8, hp: FOES.wraith.hp });
      log(state, 'A wraith slides out of the dark to object.');
    }
  } else {
    log(state, 'The shrine is empty. The beast is the problem, not the stone.');
    return false;
  }
  return endTurn(state);
}

export function waitTurn(state) {
  if (state.phase !== 'play') return false;
  log(state, 'You wait, watching their telegraphs.');
  return endTurn(state);
}

/** What a foe intends to do next, shown to the player as a telegraph. */
export function foeIntent(state, foe) {
  if (foe.hp <= 0) return 'down';
  if (foe.stunned > 0) return 'stunned — loses its turn';
  const d = dist(state.player, foe);
  if (d <= 1) return `will strike you for ${FOES[foe.kind].dmg}`;
  if (foe.kind === 'wolf' && (foe.x === state.player.x || foe.y === state.player.y) && d === 2) {
    return 'will LUNGE in a straight line — sidestep!';
  }
  if (d <= 7) return 'closing in';
  return 'unaware';
}

function foeTurn(state, foe) {
  foeHp(foe);
  if (foe.hp <= 0 || state.phase !== 'play') return;
  if (foe.stunned > 0) { foe.stunned -= 1; return; }
  const p = state.player;
  const d = dist(p, foe);
  if (d > 8) return;
  if (d <= 1) {
    if (foe.kind === 'bandit' && (p.stones > 0 || p.rations > 0) && state.rng.chance(0.5)) {
      if (p.stones > 0) { p.stones -= 1; log(state, 'The bandit snatches a stone from your belt!'); }
      else { p.rations -= 1; log(state, 'The bandit snatches a ration!'); }
    }
    if (foe.kind === 'marmot') {
      if (p.rations > 0) { p.rations -= 1; log(state, 'The marmot steals a ration and bolts!'); }
      foe.x = Math.max(1, foe.x - 3);
      return;
    }
    damagePlayer(state, FOES[foe.kind].dmg, `The ${FOES[foe.kind].name}`);
    if (foe.kind === 'goat' && state.phase === 'play') {
      const dx = Math.sign(p.x - foe.x);
      const dy = Math.sign(p.y - foe.y);
      if (passable(state, p.x + dx, p.y + dy) && !foeAt(state, p.x + dx, p.y + dy)) {
        p.x += dx; p.y += dy;
        log(state, 'The goat butts you backwards!');
        pickup(state);
      }
    }
    return;
  }
  // Wolf lunge along a straight line.
  if (foe.kind === 'wolf' && d === 2 && (foe.x === p.x || foe.y === p.y)) {
    foe.x += Math.sign(p.x - foe.x);
    foe.y += Math.sign(p.y - foe.y);
    log(state, 'The wolf lunges!');
    damagePlayer(state, 1, 'The lunging wolf');
    return;
  }
  // Step toward the player, preferring the axis that closes distance.
  const options = Object.values(DIRS)
    .map(([dx, dy]) => ({ x: foe.x + dx, y: foe.y + dy }))
    .filter((c) => passable(state, c.x, c.y, true) && !foeAt(state, c.x, c.y) &&
      !(c.x === p.x && c.y === p.y))
    .sort((a, b) => dist(p, a) - dist(p, b));
  if (options.length && dist(p, options[0]) < d) {
    foe.x = options[0].x;
    foe.y = options[0].y;
    if (tileAt(state, foe.x, foe.y) === '*') {
      foe.stunned = 1;
      log(state, `The ${FOES[foe.kind].name} skids on the ice. Stunned!`);
    }
  }
}

function endTurn(state) {
  state.turn += 1;
  if (state.player.bellCooldown > 0) state.player.bellCooldown -= 1;
  // Wind Gap gusts: telegraphed by the panel, shelter beside trees or rock.
  if (region(state).theme === 'wind' && state.turn % 4 === 0 && state.phase === 'play') {
    const p = state.player;
    const sheltered = [[1, 0], [-1, 0], [0, 1], [0, -1]]
      .some(([dx, dy]) => ['T', '#'].includes(tileAt(state, p.x + dx, p.y + dy)));
    if (sheltered) log(state, 'A gust tears past. Your shelter holds.');
    else if (passable(state, p.x + state.windDir, p.y) && !foeAt(state, p.x + state.windDir, p.y)) {
      p.x += state.windDir;
      log(state, `A gust shoves you ${state.windDir > 0 ? 'east' : 'west'}! Shelter by trees or rock.`);
      pickup(state);
    }
  }
  for (const foe of [...region(state).foes]) foeTurn(state, foe);
  region(state).foes = region(state).foes.filter((f) => f.hp === undefined || f.hp > 0 || f.kind === 'beast');
  return true;
}

/** Weighted path over passable tiles (ice and deep snow cost more); used by tests and the bot. */
export function findPath(state, tx, ty) {
  const start = key(state.player.x, state.player.y);
  const prev = new Map([[start, null]]);
  const cost = new Map([[start, 0]]);
  const queue = [{ x: state.player.x, y: state.player.y, c: 0 }];
  const tileCost = (x, y) => {
    const t = tileAt(state, x, y);
    if (t === '*') return 4;
    if (t === '~' && !hasGear(state, 'snowshoes')) return 3;
    if (t === '^' || t === '=') return 2;
    return 1;
  };
  while (queue.length) {
    queue.sort((a, b) => a.c - b.c);
    const cur = queue.shift();
    if (cur.c > cost.get(key(cur.x, cur.y))) continue;
    if (cur.x === tx && cur.y === ty) break;
    for (const [name, [dx, dy]] of Object.entries(DIRS)) {
      const nx = cur.x + dx;
      const ny = cur.y + dy;
      const k = key(nx, ny);
      const isTarget = nx === tx && ny === ty;
      if (!isTarget && (!passable(state, nx, ny) || foeAt(state, nx, ny))) continue;
      if (isTarget && !passable(state, nx, ny) && tileAt(state, nx, ny) !== 'O') continue;
      const nextCost = cur.c + tileCost(nx, ny);
      if (cost.has(k) && cost.get(k) <= nextCost) continue;
      cost.set(k, nextCost);
      prev.set(k, { from: key(cur.x, cur.y), dir: name, x: cur.x, y: cur.y });
      queue.push({ x: nx, y: ny, c: nextCost });
    }
  }
  if (!prev.has(key(tx, ty))) return null;
  const dirs = [];
  let k = key(tx, ty);
  while (prev.get(k)) {
    dirs.unshift(prev.get(k).dir);
    k = prev.get(k).from;
  }
  return dirs;
}
