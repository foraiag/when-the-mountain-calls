// Screenshot scenes (?shot=cover|encounter|return|end). Each stages a real game
// state with the game's own rules and gear, so the frame is honest play, posed.
// Cover = the richest ordinary encounter (lantern vs wraiths in Dark Pines,
// a wolf mid-lunge); encounter = Wind Gap gust + ice shove; return = the pass
// changed; end = death, with the run's outcome shown.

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
    // Dark Pines by lantern light: wraiths only hurt inside the light, and a
    // wolf is lined up to lunge down the red lane. Gear, quest and the
    // tactical choice all read in one frame.
    giveGear(state, ['snowshoes', 'pitons', 'lantern']);
    place(state, 5, 16, 10);
    state.turn = 132;
    state.player.hp = 13;
    state.banner = '☼ LANTERN LIT — WRAITHS FEAR THE LIGHT';
    const r = state.regions[5];
    r.tiles[10][17] = '.'; r.tiles[10][18] = '.';
    r.foes = [
      { kind: 'wolf', x: 18, y: 10, hp: 3, homeRegion: 5 },
      { kind: 'wraith', x: 19, y: 7, hp: 3, homeRegion: 5 },
      { kind: 'wraith', x: 13, y: 13, hp: 2, homeRegion: 5 },
    ];
    state.log = [];
    log(state, 'Region 6/9: Dark Pines. Noon looks like dusk under this canopy.');
    log(state, 'Gear found: Storm Lantern. Wraiths can only be hurt in its light.');
    log(state, 'A wolf is lined up to lunge — sidestep the red lane!');
  } else if (name === 'encounter') {
    // Wind Gap: gust next turn, wolf lunging, black ice behind it, a bandit
    // closing — shove, stone, shelter, or sidestep?
    giveGear(state, ['snowshoes', 'pitons', 'lantern']);
    place(state, 4, 16, 10);
    state.turn = 87;
    state.player.hp = 11;
    state.player.stones = 2;
    state.banner = '⚠ GUST NEXT TURN — SHELTER OR BE SHOVED';
    const r = state.regions[4];
    r.tiles[10][15] = 'T'; // shelter at your back
    r.tiles[10][17] = '.'; r.tiles[10][18] = '.';
    r.tiles[10][19] = '*'; r.tiles[10][20] = '*'; r.tiles[9][19] = '*'; r.tiles[11][19] = '*';
    r.foes = [
      { kind: 'wolf', x: 18, y: 10, hp: 3, homeRegion: 4 },
      { kind: 'bandit', x: 15, y: 8, hp: 4, homeRegion: 4 },
      { kind: 'goat', x: 20, y: 13, hp: 2, homeRegion: 4 },
    ];
    state.log = [];
    log(state, 'Region 5/9: Wind Gap. Gusts shove the unwary. Trees are shelter.');
    log(state, 'The wolf lunges down the red lane; black ice glitters behind it.');
    log(state, 'Sidestep, shove it onto the ice, stone the bandit, or shelter?');
  } else if (name === 'return') {
    // The way back: objective settled, avalanche route, wolves hunting,
    // wind reversed. The pass is not as you left it.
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
    r.tiles[3][13] = '.'; r.tiles[3][14] = '.';
    r.changed = true;
    r.foes = [
      { kind: 'wolf', x: 14, y: 3, hp: 3, homeRegion: 3 },
      { kind: 'goat', x: 20, y: 8, hp: 2, homeRegion: 3 },
      { kind: 'wolf', x: 8, y: 6, hp: 2, homeRegion: 3 },
    ];
    state.log = [];
    log(state, 'An avalanche buried the Scree Slope path; a high side-route is open.');
    log(state, 'Wolves are hunting the return trail. The wind has turned against you.');
    log(state, 'Region 4/9: Scree Slope. This place is not as you left it.');
  } else if (name === 'end') {
    // Death ends the run, and the outcome is shown: two channels done, the
    // third never came. The shrine, the wraith and the full kit behind it.
    giveGear(state, ['snowshoes', 'pitons', 'lantern', 'rope', 'bell', 'axe']);
    state.channel = 2;
    place(state, 8, 27, 10);
    state.turn = 243;
    state.kills = 9;
    state.player.hp = 0;
    state.phase = 'dead';
    state.banner = '✚ DEATH ENDS THE RUN';
    state.outcome = `Died at the Summit Shrine (region 9/9) on turn 243, channel 2 of 3 done. ` +
      `${state.quest.title}: unfinished. 9 foes down, full kit carried, seed ${state.seed}. ` +
      'The mountain kept you — the outcome is recorded, the run is over.';
    const r = state.regions[8];
    r.foes = [
      { kind: 'wraith', x: 28, y: 10, hp: 1, homeRegion: 8 },
      { kind: 'wolf', x: 25, y: 13, hp: 2, homeRegion: 8 },
    ];
    state.log = [];
    log(state, 'You channel at the curse stone (2/3). The pines lean in.');
    log(state, 'A wraith slides out of the dark to object.');
    log(state, 'Death ends the run.');
  }
  return state;
}
