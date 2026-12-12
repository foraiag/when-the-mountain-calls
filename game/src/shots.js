// Screenshot scenes (?shot=cover|encounter|return|end). Each stages a real game
// state with the game's own rules and gear, so the frame is honest play, posed.

import { log } from './game.js';
import { FOES } from './data.js';

function giveGear(state, ids) {
  for (const id of ids) state.player.gear.add(id);
  for (const r of state.regions) {
    r.items = r.items.filter((i) => !(i.kind === 'gear' && ids.includes(i.gearId)));
  }
}

function place(state, regionIndex, x, y) {
  state.regionIndex = regionIndex;
  state.regions.forEach((r, i) => { r.visited = i <= regionIndex; });
  state.player.x = x;
  state.player.y = y;
  for (const foe of state.regions[regionIndex].foes) {
    if (foe.hp === undefined) foe.hp = FOES[foe.kind].hp;
  }
}

export function stageShot(name, state) {
  state.phase = 'play';
  if (name === 'cover') {
    // Region 2 with snowshoes just found, wolves on the trail ahead.
    giveGear(state, ['snowshoes']);
    place(state, 1, 12, 10);
    state.turn = 34;
    state.player.hp = 15;
    const r = state.regions[1];
    r.foes = [
      { kind: 'wolf', x: 17, y: 10, hp: 3, homeRegion: 1 },
      { kind: 'wolf', x: 19, y: 8, hp: 3, homeRegion: 1 },
      { kind: 'marmot', x: 15, y: 13, hp: 1, homeRegion: 1 },
    ];
    state.log = [];
    log(state, 'Gear found: Snowshoes. Deep snow ~ costs no stamina.');
    log(state, 'Region 2/9: Pine Hollow. Deep snow drifts between black pines.');
    log(state, 'Two wolves on the trail. One is lined up to lunge.');
  } else if (name === 'encounter') {
    // Wind Gap: an ordinary encounter with a real choice, gust incoming.
    giveGear(state, ['snowshoes', 'pitons']);
    place(state, 4, 16, 10);
    state.turn = 87;
    state.player.hp = 11;
    state.player.stones = 2;
    const r = state.regions[4];
    r.tiles[10][18] = '*'; r.tiles[10][19] = '*'; r.tiles[9][18] = '*';
    r.foes = [
      { kind: 'wolf', x: 17, y: 10, hp: 3, homeRegion: 4 },
      { kind: 'bandit', x: 15, y: 8, hp: 4, homeRegion: 4 },
      { kind: 'wolf', x: 21, y: 12, hp: 2, homeRegion: 4 },
    ];
    state.log = [];
    log(state, 'Region 5/9: Wind Gap. Gusts shove the unwary. Trees are shelter.');
    log(state, 'The wolf is beside you; black ice glitters behind it.');
    log(state, 'Shove it east onto the ice, stone the bandit, or shelter from the gust?');
  } else if (name === 'return') {
    // The way back: objective settled, avalanche route, wolves hunting.
    giveGear(state, ['snowshoes', 'pitons', 'lantern', 'rope', 'bell', 'axe']);
    state.objectiveDone = true;
    state.returning = true;
    state.windDir = -1;
    state.banner = 'THE PASS HAS CHANGED — GET HOME (<)';
    place(state, 3, 12, 3);
    state.turn = 214;
    state.player.hp = 9;
    state.player.rations = 1;
    const r = state.regions[3];
    for (let y = 6; y < 15; y += 1) if (r.tiles[y][16] === '.') r.tiles[y][16] = '#';
    for (let x = 10; x < 24; x += 1) r.tiles[3][x] = '.';
    r.changed = true;
    r.foes = [
      { kind: 'wolf', x: 19, y: 4, hp: 3, homeRegion: 3 },
      { kind: 'goat', x: 22, y: 8, hp: 2, homeRegion: 3 },
    ];
    state.log = [];
    log(state, 'An avalanche buried the Scree Slope path; a high side-route is open.');
    log(state, 'Wolves are hunting the return trail. The wind has turned against you.');
    log(state, 'Region 4/9: Scree Slope. This place is not as you left it.');
  } else if (name === 'end') {
    giveGear(state, ['snowshoes', 'pitons', 'lantern', 'rope', 'bell', 'axe']);
    state.objectiveDone = true;
    state.returning = true;
    place(state, 0, 3, 10);
    state.turn = 268;
    state.kills = 7;
    state.player.hp = 8;
    state.phase = 'won';
    state.outcome = `${state.quest.title}: done, and home again. 268 turns, 7 foes down, ` +
      `HP 8/16. Seed ${state.seed}. The pass changed behind you, and you crossed it anyway.`;
    state.log = [];
    log(state, 'Home. The mountain lets you go — this time.');
  }
  return state;
}
