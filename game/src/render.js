// Rendering: an ASCII map that reads at a glance, plus a panel that always shows
// seed, region, quest, clue, gear and the tactical choice in front of you.

import { GEAR, FOES, WIDTH, HEIGHT } from './data.js';
import { region, foeAt, foeHp, foeIntent, dist } from './game.js';

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function tileClass(t) {
  if (t === 'T') return 'tree';
  if (t === '*') return 'ice';
  if (t === '~') return 'deep';
  if (t === '^' || t === '=' || t === '-') return 'gate';
  if (t === '>' || t === '<') return 'exit';
  if (t === 'O' || t === '!') return 'shrine';
  if (t === '&' || t === '$') return 'item';
  return '';
}

function visibility(state) {
  // Dark Pines: a small circle of sight, widened by the lantern.
  if (region(state).theme !== 'dark') return Infinity;
  return state.player.gear.has('lantern') ? 9 : 4;
}

export function renderMap(state) {
  const r = region(state);
  const sight = visibility(state);
  const items = new Map(r.items.map((i) => [`${i.x},${i.y}`, i]));
  let html = '';
  for (let y = 0; y < HEIGHT; y += 1) {
    for (let x = 0; x < WIDTH; x += 1) {
      if (dist(state.player, { x, y }) > sight) {
        html += '<span class="dark">·</span>';
        continue;
      }
      if (state.player.x === x && state.player.y === y) {
        html += '<span class="p">@</span>';
        continue;
      }
      const foe = foeAt(state, x, y);
      if (foe) {
        html += `<span class="${foe.kind === 'beast' ? 'beast' : 'foe'}">${FOES[foe.kind].glyph}</span>`;
        continue;
      }
      const item = items.get(`${x},${y}`);
      if (item) {
        const glyph = item.kind === 'gear' ? '$' : item.kind === 'stone' ? 'o' : '%';
        html += `<span class="item">${glyph}</span>`;
        continue;
      }
      const t = r.tiles[y][x];
      const cls = tileClass(t);
      html += cls ? `<span class="${cls}">${esc(t)}</span>` : esc(t);
    }
    html += '\n';
  }
  return html;
}

function bar(value, max, cls = '') {
  const pct = Math.max(0, Math.min(100, (value / max) * 100));
  return `<span class="bar ${cls}"><i style="width:${pct}%"></i></span>`;
}

export function minimap(state) {
  // Regions snake across the 3x3: 1 2 3 / 6 5 4 / 7 8 9.
  const order = [0, 1, 2, 5, 4, 3, 6, 7, 8];
  let out = '';
  order.forEach((idx, i) => {
    const here = idx === state.regionIndex;
    const seen = state.regions[idx].visited;
    out += here ? `[@${idx + 1}]` : seen ? ` ${idx + 1} ` : ' ? ';
    if (i % 3 === 2) out += '\n';
    else out += order[i + 1] === idx + 1 || idx === order[i + 1] + 1 ? '─' : ' ';
  });
  return out;
}

export function tacticsText(state) {
  const foes = region(state).foes.filter((f) => foeHp(f) > 0 && dist(state.player, f) <= 7);
  const lines = [];
  if (region(state).theme === 'wind') {
    const turns = 4 - (state.turn % 4);
    lines.push(`⚠ Gust in ${turns} turn(s), pushing ${state.windDir > 0 ? 'east →' : 'west ←'}. Shelter beside T or #.`);
  }
  if (!foes.length) {
    lines.push('No foe near. Choose your route: gear first, or press on while stamina lasts?');
    return lines.join('<br>');
  }
  for (const foe of foes.slice(0, 3)) {
    lines.push(`<b>${FOES[foe.kind].glyph} ${FOES[foe.kind].name}</b> HP ${foe.hp} — ${foeIntent(state, foe)}. ${FOES[foe.kind].note}`);
  }
  const adjacent = foes.some((f) => dist(state.player, f) <= 1);
  lines.push(adjacent
    ? 'Your choice: <b>bump</b> to strike · <b>X+dir</b> shove into ice/snow/chasm · <b>F</b> stone-stun · <b>B</b> bell · <b>O</b> oil &amp; retreat.'
    : 'Your choice: close in, bait the lunge, throw a stone (F), or take the long way round.');
  return lines.join('<br>');
}

export function render(state, els) {
  const r = region(state);
  const p = state.player;
  els.banner.textContent = state.banner || (state.phase === 'title'
    ? 'Press Enter to start the climb. Every seed sets one quest.'
    : '');
  els.map.innerHTML = renderMap(state);
  els.where.textContent = `Seed ${state.seed} · Region ${state.regionIndex + 1}/9: ${r.name} · Turn ${state.turn}`;
  els.vitals.innerHTML =
    `HP ${bar(p.hp, p.maxHp)} ${p.hp}/${p.maxHp}<br>` +
    `Stamina ${bar(p.stamina, p.maxStamina, 'stam')} ${p.stamina}/${p.maxStamina}` +
    ` · Stones o×${p.stones} · Rations %×${p.rations} · Oil ×${p.oil}`;
  els.quest.innerHTML =
    `<b>${esc(state.quest.title)}:</b> ${esc(state.quest.verb)}<br>` +
    (state.objectiveDone
      ? '<b>Objective settled. Get home: region 1, then west (&lt;).</b>'
      : `<i>${esc(state.clue)}</i>`);
  els.gear.innerHTML = Object.entries(GEAR).map(([id, gear]) => {
    const owned = p.gear.has(id);
    return `<span class="${owned ? 'gear-on' : 'gear-off'}">${gear.icon} ${gear.name}${owned ? '' : ` (region ${gear.where})`}</span>` +
      (owned ? ` — ${gear.use}` : '');
  }).join('<br>');
  els.tactics.innerHTML = tacticsText(state);
  els.minimap.textContent = minimap(state);
  els.log.innerHTML = state.log.slice(-6).map((line) => `<div>${esc(line)}</div>`).join('');
  if (state.phase === 'dead' || state.phase === 'won') {
    els.overlay.style.display = 'flex';
    els.overlayTitle.textContent = state.phase === 'won' ? '▲ You came home' : '✚ The mountain kept you';
    els.overlayText.textContent = state.outcome;
  } else if (state.phase === 'title') {
    els.overlay.style.display = 'flex';
    els.overlayTitle.textContent = '▲ When the Mountain Calls';
    els.overlayText.textContent =
      `Seed ${state.seed}. ${state.quest.title}: ${state.quest.verb} ` +
      'Cross nine seeded regions, let the gear you find open the way, ' +
      'and come back through a pass that has changed behind you. Death ends the run.';
  } else {
    els.overlay.style.display = 'none';
  }
}
