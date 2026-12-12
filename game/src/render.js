// Rendering: a big ASCII map that reads at a glance. Terrain is coloured per
// tile, foe intents are drawn ON the map (red lunge lane, amber gust lane,
// shelter ring, quest chevrons), and the panel stays short enough to read
// when the screenshot is shrunk: seed, region, quest, clue, gear, tactics.

import { GEAR, FOES, WIDTH, HEIGHT } from './data.js';
import { region, foeAt, foeHp, foeIntent, dist } from './game.js';

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function tileClass(t) {
  if (t === 'T') return 'tree';
  if (t === '#') return 'wall';
  if (t === '*') return 'ice';
  if (t === '~') return 'deep';
  if (t === '^' || t === '=' || t === '-') return 'gate';
  if (t === '>' || t === '<') return 'exit';
  if (t === 'O' || t === '!') return 'shrine';
  if (t === '&') return 'fire';
  return 'floor';
}

// Packed snow is never blank: a deterministic speckle so the ground has
// texture and the eye can judge distance across it.
function floorGlyph(x, y) {
  const h = (x * 31 + y * 17 + ((x ^ y) * 7)) % 11;
  if (h === 0) return '·';
  if (h === 5) return ',';
  if (h === 9) return '˙';
  return '.';
}

function visibility(state) {
  // Dark Pines: a small circle of sight, widened by the lantern.
  if (region(state).theme !== 'dark') return Infinity;
  return state.player.gear.has('lantern') ? 9 : 4;
}

/** Tiles a foe is about to hurt you on, drawn red on the map itself. */
export function dangerTiles(state) {
  const danger = new Map();
  const p = state.player;
  for (const foe of region(state).foes) {
    if (foeHp(foe) <= 0 || foe.stunned > 0) continue;
    const d = dist(p, foe);
    if (foe.kind === 'wolf' && d === 2 && (foe.x === p.x || foe.y === p.y)) {
      // The whole lunge lane: the tile it crosses and the tile you stand on.
      danger.set(`${(foe.x + p.x) / 2},${(foe.y + p.y) / 2}`, 'lunge');
      danger.set(`${p.x},${p.y}`, 'lunge');
    } else if (d <= 1 && FOES[foe.kind].dmg > 0) {
      danger.set(`${p.x},${p.y}`, 'strike');
      if (foe.kind === 'goat') {
        // Where the butt will shove you.
        danger.set(`${p.x + Math.sign(p.x - foe.x)},${p.y + Math.sign(p.y - foe.y)}`, 'shove');
      }
    }
  }
  return danger;
}

export function renderMap(state) {
  const r = region(state);
  const p = state.player;
  const sight = visibility(state);
  const danger = dangerTiles(state);
  const items = new Map(r.items.map((i) => [`${i.x},${i.y}`, i]));
  const gustSoon = r.theme === 'wind' && state.phase === 'play';
  const gustDir = state.windDir > 0 ? '»' : '«';
  // Quest chevrons on your row: east to the summit, west once home calls.
  const goalDir = state.objectiveDone ? -1 : 1;
  let html = '';
  for (let y = 0; y < HEIGHT; y += 1) {
    for (let x = 0; x < WIDTH; x += 1) {
      const d = dist(p, { x, y });
      if (d > sight) {
        html += `<span class="dark">${d === sight + 1 ? '░' : '·'}</span>`;
        continue;
      }
      const key = `${x},${y}`;
      const lane = danger.get(key);
      if (p.x === x && p.y === y) {
        html += `<span class="p${lane ? ' p-danger' : ''}">@</span>`;
        continue;
      }
      const foe = foeAt(state, x, y);
      if (foe) {
        const frac = foeHp(foe) / FOES[foe.kind].hp;
        const cls = foe.kind === 'beast' ? 'beast' : frac <= 0.34 ? 'foe foe-low' : 'foe';
        html += `<span class="${cls}" title="${FOES[foe.kind].name} HP ${foeHp(foe)}">${FOES[foe.kind].glyph}</span>`;
        continue;
      }
      const item = items.get(key);
      if (item) {
        const glyph = item.kind === 'gear' ? '$' : item.kind === 'stone' ? 'o' : '%';
        html += `<span class="item${item.kind === 'gear' ? ' item-gear' : ''}">${glyph}</span>`;
        continue;
      }
      const t = r.tiles[y][x];
      if (lane && t === '.') {
        html += `<span class="danger danger-${lane}">${lane === 'lunge' ? '!' : '×'}</span>`;
        continue;
      }
      if (gustSoon && t === '.' && Math.abs(y - p.y) <= 1 && (x + y) % 3 === 0) {
        html += `<span class="gust">${gustDir}</span>`;
        continue;
      }
      const shelter = gustSoon && (t === 'T' || t === '#') && d <= 1;
      if (t === '.' && y === p.y && Math.sign(x - p.x) === goalDir &&
          Math.abs(x - p.x) >= 4 && Math.abs(x - p.x) % 5 === 4) {
        html += `<span class="quest-arrow">${goalDir > 0 ? '›' : '‹'}</span>`;
        continue;
      }
      const glyph = t === '.' ? floorGlyph(x, y) : t;
      const lit = r.theme === 'dark' && d >= sight - 1 ? ' lit-edge' : '';
      html += `<span class="${tileClass(t)}${shelter ? ' shelter' : ''}${lit}">${esc(glyph)}</span>`;
    }
    html += '\n';
  }
  return html;
}

function bar(value, max, cls = '') {
  const pct = Math.max(0, Math.min(100, (value / max) * 100));
  return `<span class="bar ${cls}"><i style="width:${pct}%"></i></span>`;
}

export function hpPips(foe) {
  const max = FOES[foe.kind].hp;
  const hp = Math.max(0, foeHp(foe));
  return '●'.repeat(hp) + '○'.repeat(Math.max(0, max - hp));
}

export function minimap(state) {
  // Regions snake across the 3x3: 1 2 3 / 6 5 4 / 7 8 9. Every number is
  // always shown; visited is bright, the quest waits at 9★, home is 1⌂.
  const order = [0, 1, 2, 5, 4, 3, 6, 7, 8];
  let out = '';
  order.forEach((idx, i) => {
    const here = idx === state.regionIndex;
    const seen = state.regions[idx].visited;
    const mark = idx === 8 ? '★' : idx === 0 ? '⌂' : ' ';
    const cell = here ? `[@${idx + 1}]` : ` ${idx + 1}${mark}`;
    out += `<span class="${here ? 'mm-here' : seen ? 'mm-seen' : 'mm-unseen'}">${cell}</span>`;
    if (i % 3 === 2) out += '\n';
    else out += '<span class="mm-link">─</span>';
  });
  return out;
}

export function tacticsText(state) {
  const foes = region(state).foes
    .filter((f) => foeHp(f) > 0 && dist(state.player, f) <= 7)
    .sort((a, b) => dist(state.player, a) - dist(state.player, b));
  const lines = [];
  if (region(state).theme === 'wind') {
    const turns = 4 - (state.turn % 4);
    lines.push(`<b class="warn">⚠ GUST in ${turns}</b> pushing ${state.windDir > 0 ? 'east »»' : 'west ««'} — shelter by <b>T</b>/<b>#</b> (ringed green).`);
  }
  if (!foes.length) {
    lines.push('No foe near. <b>Gear first, or press on</b> while stamina lasts?');
    return lines.join('<br>');
  }
  for (const foe of foes.slice(0, 3)) {
    lines.push(`<b class="foe-name">${FOES[foe.kind].glyph} ${FOES[foe.kind].name}</b> ` +
      `<span class="pips">${hpPips(foe)}</span> — ${foeIntent(state, foe)}.`);
  }
  const adjacent = foes.some((f) => dist(state.player, f) <= 1);
  const lunging = foes.some((f) => foeIntent(state, f).includes('LUNGE'));
  lines.push(`<span class="choice">CHOICE:</span> ` + (lunging
    ? '<b>sidestep the red lane!</b> · <b>F</b> stone-stun · <b>X</b> shove onto ice/snow'
    : adjacent
      ? '<b>bump</b> strike · <b>X+dir</b> shove into ice/chasm · <b>F</b> stone · <b>B</b> bell · <b>O</b> oil &amp; retreat'
      : 'close in · bait the lunge · <b>F</b> stone · long way round'));
  return lines.join('<br>');
}

export function render(state, els) {
  const r = region(state);
  const p = state.player;
  els.banner.textContent = state.banner || (state.phase === 'title'
    ? 'Press Enter to start the climb. Every seed sets one quest.'
    : '');
  els.map.innerHTML = renderMap(state);
  els.map.className = `theme-${r.theme}`;
  const goal = state.objectiveDone ? '← HOME: region 1, exit west (<)' : 'QUEST → east to region 9 ★';
  els.where.innerHTML =
    `SEED ${esc(state.seed)} · REGION ${state.regionIndex + 1}/9: ${esc(r.name.toUpperCase())} · TURN ${state.turn}` +
    `<br><span class="goal">${goal}</span>`;
  els.vitals.innerHTML =
    `<b>HP</b> ${bar(p.hp, p.maxHp)} <b>${p.hp}/${p.maxHp}</b>` +
    ` &nbsp;<b>Stamina</b> ${bar(p.stamina, p.maxStamina, 'stam')} ${p.stamina}/${p.maxStamina}<br>` +
    `Stones <b>o×${p.stones}</b> · Rations <b>%×${p.rations}</b> · Oil <b>×${p.oil}</b>` +
    (p.gear.has('lantern') && r.theme === 'dark' ? ' · <b class="warn">☼ lantern lit</b>' : '');
  els.quest.innerHTML =
    `<b>${esc(state.quest.title)}</b> — ${esc(state.quest.verb)}<br>` +
    (state.objectiveDone
      ? '<b class="warn">Objective settled. The pass has changed — get home.</b>'
      : `<i>${esc(state.clue)}</i>`);
  els.gear.innerHTML = Object.entries(GEAR).map(([id, gear]) => {
    const owned = p.gear.has(id);
    return `<span class="chip ${owned ? 'gear-on' : 'gear-off'}">${gear.icon} ${gear.name}` +
      `${owned ? ' ✓' : ` · r${gear.where}`}</span>`;
  }).join('');
  const nextGear = Object.entries(GEAR).find(([id]) => !p.gear.has(id));
  els.gear.innerHTML += `<div class="gear-next">${nextGear
    ? `Next: <b>${nextGear[1].icon} ${nextGear[1].name}</b> (region ${nextGear[1].where}) — ${nextGear[1].use}`
    : 'Full kit. Every gate in the pass is open to you.'}</div>`;
  els.tactics.innerHTML = tacticsText(state);
  els.minimap.innerHTML = minimap(state);
  els.log.innerHTML = state.log.slice(-3).map((line) => `<div>${esc(line)}</div>`).join('');
  if (state.phase === 'dead' || state.phase === 'won' || state.phase === 'title') {
    els.overlay.style.display = 'flex';
    els.overlay.dataset.phase = state.phase;
    if (state.phase === 'title') {
      els.overlayTitle.textContent = '▲ When the Mountain Calls';
      els.overlayText.textContent =
        `Seed ${state.seed}. ${state.quest.title}: ${state.quest.verb} ` +
        'Cross nine seeded regions, let the gear you find open the way, ' +
        'and come back through a pass that has changed behind you. Death ends the run.';
    } else {
      els.overlayTitle.textContent = state.phase === 'won' ? '▲ You came home' : '✚ The mountain kept you';
      els.overlayText.textContent = state.outcome;
    }
  } else {
    els.overlay.style.display = 'none';
  }
}
