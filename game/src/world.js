// World generation: nine connected regions in a snake across a 3x3 pass map.
// Region 1 is home, region 9 holds the quest. Gear is always placed before the
// danger it gates, so every seed is solvable in order and on the way back.

import { WIDTH, HEIGHT, REGION_DEFS, GEAR } from './data.js';

export const key = (x, y) => `${x},${y}`;
export const inBounds = (x, y) => x >= 0 && y >= 0 && x < WIDTH && y < HEIGHT;

function blankRegion(def, index) {
  const tiles = [];
  for (let y = 0; y < HEIGHT; y += 1) {
    const row = [];
    for (let x = 0; x < WIDTH; x += 1) {
      row.push(x === 0 || y === 0 || x === WIDTH - 1 || y === HEIGHT - 1 ? '#' : '.');
    }
    tiles.push(row);
  }
  return {
    index,
    name: def.name,
    theme: def.theme,
    blurb: def.blurb,
    tiles,
    foes: [],
    items: [],
    visited: false,
    changed: false,
  };
}

function carveCorridor(region, rng, yStart, yEnd) {
  // A winding packed-snow path from the west entry to the east exit.
  let y = yStart;
  for (let x = 1; x < WIDTH - 1; x += 1) {
    const target = yStart + Math.round(((yEnd - yStart) * x) / (WIDTH - 2));
    while (y < target) { region.tiles[y][x] = '.'; y += 1; }
    while (y > target) { region.tiles[y][x] = '.'; y -= 1; }
    region.tiles[y][x] = '.';
    if (y > 1) region.tiles[y - 1][x] = region.tiles[y - 1][x] === '#' ? '.' : region.tiles[y - 1][x];
    if (rng.chance(0.3)) y = Math.max(2, Math.min(HEIGHT - 3, y + rng.pick([-1, 1])));
  }
  region.tiles[yEnd][WIDTH - 2] = '.';
}

function scatter(region, rng, glyph, count, avoid) {
  let placed = 0;
  let guard = 0;
  while (placed < count && guard < 600) {
    guard += 1;
    const x = rng.int(2, WIDTH - 3);
    const y = rng.int(2, HEIGHT - 3);
    if (avoid.has(key(x, y)) || region.tiles[y][x] !== '.') continue;
    region.tiles[y][x] = glyph;
    placed += 1;
  }
}

function freeSpot(region, rng, avoid, minX = 3, maxX = WIDTH - 4) {
  for (let guard = 0; guard < 800; guard += 1) {
    const x = rng.int(minX, maxX);
    const y = rng.int(2, HEIGHT - 3);
    if (avoid.has(key(x, y))) continue;
    const t = region.tiles[y][x];
    if (t === '.' || t === '~' || t === '*') return { x, y };
  }
  return { x: 4, y: 4 };
}

// Dense enough that every region reads as a place, not a dotted void. The
// corridor is re-carved after scatter, so density can never seal the pass.
const THEME_SCATTER = {
  trail: [['T', 42], ['#', 12], ['~', 14]],
  pines: [['T', 64], ['~', 72], ['#', 12]],
  ice: [['*', 150], ['T', 20], ['#', 14]],
  scree: [['#', 42], ['T', 16], ['~', 26]],
  wind: [['T', 30], ['#', 30], ['*', 36]],
  dark: [['T', 92], ['~', 34], ['#', 14]],
  chasm: [['#', 28], ['T', 20], ['~', 20]],
  high: [['#', 46], ['*', 42], ['~', 28]],
  summit: [['#', 36], ['*', 34], ['T', 14]],
};

const THEME_FOES = {
  trail: [],
  pines: ['wolf', 'marmot'],
  ice: ['wolf', 'goat'],
  scree: ['goat', 'bandit'],
  wind: ['wolf', 'bandit'],
  dark: ['wraith', 'wolf'],
  chasm: ['bandit', 'goat'],
  high: ['wraith', 'wolf', 'bandit'],
  summit: ['wolf'],
};

export function generatePass(rng, questType) {
  const regions = REGION_DEFS.map((def, i) => blankRegion(def, i));
  regions.forEach((region, i) => {
    const entryY = 10;
    const exitY = 6 + ((i * 3) % 8);
    region.entry = { x: 1, y: entryY };
    region.exit = { x: WIDTH - 2, y: exitY };
    const avoid = new Set([key(1, entryY), key(WIDTH - 2, exitY)]);
    carveCorridor(region, rng, entryY, exitY);
    for (const [glyph, count] of THEME_SCATTER[region.theme]) {
      scatter(region, rng, glyph, count, avoid);
    }
    // Re-carve so scatter can never seal the pass.
    carveCorridor(region, rng, entryY, exitY);
    region.tiles[entryY][1] = i === 0 ? '<' : '<';
    region.tiles[exitY][WIDTH - 2] = i === 8 ? '.' : '>';

    // Gear gates: a full column the right gear opens.
    if (region.theme === 'scree') {
      for (let y = 1; y < HEIGHT - 1; y += 1) region.tiles[y][24] = '^';
      region.gate = { kind: 'pitons', x: 24 };
    }
    if (region.theme === 'chasm') {
      for (let y = 1; y < HEIGHT - 1; y += 1) region.tiles[y][24] = '=';
      region.tiles[exitY][24] = '=';
      region.gate = { kind: 'rope', x: 24, bridgeY: exitY };
    }

    // Supplies and gear. Reserve the fixed campfire/clue tiles first: gear
    // spawning on the solid campfire could never be picked up (seed 151).
    const used = new Set(avoid);
    if (i === 0 || i === 4) used.add(key(4, entryY - 2));
    if (i === 0) used.add(key(4, entryY + 2));
    for (const [gearId, gear] of Object.entries(GEAR)) {
      if (gear.where === i + 1) {
        const spot = freeSpot(region, rng, used, 4, 20);
        region.items.push({ kind: 'gear', gearId, ...spot });
        used.add(key(spot.x, spot.y));
      }
    }
    const stones = rng.int(1, 3);
    for (let s = 0; s < stones; s += 1) {
      const spot = freeSpot(region, rng, used);
      region.items.push({ kind: 'stone', ...spot });
      used.add(key(spot.x, spot.y));
    }
    if (i % 2 === 1) {
      const spot = freeSpot(region, rng, used);
      region.items.push({ kind: 'ration', ...spot });
      used.add(key(spot.x, spot.y));
    }
    if (i === 0 || i === 4) {
      const spot = { x: 4, y: entryY - 2 };
      region.tiles[spot.y][spot.x] = '&';
      region.campfire = spot;
    }
    if (i === 0) region.tiles[entryY + 2][4] = '!';

    // Foes, kept away from the entry so arrival is never a free hit.
    for (const kind of THEME_FOES[region.theme]) {
      const spot = freeSpot(region, rng, used, 14, WIDTH - 4);
      region.foes.push({ kind, ...spot, homeRegion: i });
      used.add(key(spot.x, spot.y));
    }
  });

  // The summit shrine and its guardian.
  const summit = regions[8];
  summit.shrine = { x: WIDTH - 5, y: 9 };
  summit.tiles[9][WIDTH - 5] = 'O';
  summit.tiles[10][WIDTH - 5] = '.';
  summit.tiles[9][WIDTH - 6] = '.';
  summit.tiles[9][WIDTH - 4] = '.';
  if (questType === 'beast') {
    summit.foes.push({ kind: 'beast', x: WIDTH - 8, y: 9, homeRegion: 8 });
  }
  return regions;
}

/** Mutate the pass for the journey home: the mountain answers back. */
export function changePass(regions, rng) {
  const changes = [];
  // Avalanche: the scree corridor is buried; a high side-route opens.
  const scree = regions[3];
  for (let y = 6; y < 15; y += 1) if (scree.tiles[y][16] === '.') scree.tiles[y][16] = '#';
  for (let x = 10; x < 24; x += 1) scree.tiles[3][x] = '.';
  scree.tiles[4][10] = '.'; scree.tiles[5][10] = '.';
  scree.changed = true;
  changes.push('An avalanche buried the Scree Slope path; a high side-route is open.');
  // The bridge rope snaps: cross lower down, still with your rope.
  const chasm = regions[6];
  if (chasm.gate) chasm.gate.bridgeY = 15;
  chasm.changed = true;
  changes.push('The chasm crossing moved: the old rope line snapped.');
  // Snow deepens and ice cracks.
  for (const idx of [1, 2]) {
    const region = regions[idx];
    let added = 0;
    for (let y = 2; y < HEIGHT - 2 && added < 26; y += 1) {
      for (let x = 3; x < WIDTH - 3 && added < 26; x += 1) {
        if (region.tiles[y][x] === '.' && rng.chance(0.16)) {
          region.tiles[y][x] = idx === 1 ? '~' : '*';
          added += 1;
        }
      }
    }
    region.changed = true;
  }
  changes.push('Snow deepened in Pine Hollow; the creek ice spread.');
  // Wolves hunt the way home.
  for (const idx of [4, 5, 7]) {
    regions[idx].foes.push({ kind: 'wolf', x: 26, y: 5 + idx, homeRegion: idx, fresh: true });
    regions[idx].changed = true;
  }
  changes.push('Wolves are hunting the return trail. The wind has turned against you.');
  return changes;
}
