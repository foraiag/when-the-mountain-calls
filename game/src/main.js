// Bootstrap and keyboard input. One keypress, one turn.

import { createGame, move, throwStone, ringBell, pourOil, rest, interact, waitTurn, log } from './game.js';
import { render } from './render.js';
import { stageShot } from './shots.js';

const els = {
  banner: document.getElementById('banner'),
  map: document.getElementById('map'),
  where: document.getElementById('where'),
  vitals: document.getElementById('vitals'),
  quest: document.getElementById('quest'),
  gear: document.getElementById('gear'),
  tactics: document.getElementById('tactics'),
  minimap: document.getElementById('minimap'),
  log: document.getElementById('log'),
  overlay: document.getElementById('overlay'),
  overlayTitle: document.getElementById('overlay-title'),
  overlayText: document.getElementById('overlay-text'),
  buttons: document.getElementById('buttons'),
};

const params = new URLSearchParams(location.search);
let seed = params.get('seed') || String(Math.floor(Math.random() * 90000) + 10000);
let state = createGame(seed);
const shot = params.get('shot');
if (shot) stageShot(shot, state);

function draw() {
  render(state, els);
}
draw();

const MOVE_KEYS = {
  ArrowUp: 'n', ArrowDown: 's', ArrowLeft: 'w', ArrowRight: 'e',
  w: 'n', s: 's', a: 'w', d: 'e', q: 'nw', e: 'ne', z: 'sw', c: 'se',
  k: 'n', j: 's', h: 'w', l: 'e', y: 'nw', u: 'ne',
};

function newRun(nextSeed) {
  seed = nextSeed;
  state = createGame(seed);
  state.phase = 'play';
  draw();
}

document.addEventListener('keydown', (event) => {
  const keyName = event.key.length === 1 ? event.key.toLowerCase() : event.key;
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(event.key)) event.preventDefault();
  if (state.phase === 'title') {
    if (event.key === 'Enter' || event.key === ' ') { state.phase = 'play'; draw(); }
    if (keyName === 'n') newRun(String(Math.floor(Math.random() * 90000) + 10000));
    return;
  }
  if (state.phase === 'dead' || state.phase === 'won') {
    if (event.key === 'Enter') newRun(seed);
    if (keyName === 'n') newRun(String(Math.floor(Math.random() * 90000) + 10000));
    return;
  }
  if (keyName === 'x') {
    state.shoveMode = true;
    log(state, 'Shove: choose a direction (arrow/WASD/QEZC).');
    draw();
    return;
  }
  if (MOVE_KEYS[event.key] || MOVE_KEYS[keyName]) {
    // 'e' is both north-east (QEZC) and interact; diagonals win, Enter also interacts.
    move(state, MOVE_KEYS[event.key] || MOVE_KEYS[keyName]);
  } else if (keyName === 'f') throwStone(state);
  else if (keyName === 'b' && !MOVE_KEYS[keyName]) ringBell(state);
  else if (event.key === 'B') ringBell(state);
  else if (keyName === 'o') pourOil(state);
  else if (keyName === 'r') rest(state);
  else if (event.key === 'Enter') interact(state);
  else if (keyName === '.' || event.key === ' ') waitTurn(state);
  else if (keyName === 'n' && event.shiftKey) newRun(String(Math.floor(Math.random() * 90000) + 10000));
  draw();
});

// Mouse: the same actions as buttons, for players who prefer clicking tactics.
const ACTIONS = [
  ['Strike is bump', null],
  ['Shove (X)', () => { state.shoveMode = true; log(state, 'Shove: choose a direction.'); }],
  ['Throw stone (F)', () => throwStone(state)],
  ['Ring bell (B)', () => ringBell(state)],
  ['Oil (O)', () => pourOil(state)],
  ['Use shrine (Enter)', () => interact(state)],
  ['Rest (R)', () => rest(state)],
  ['Wait (.)', () => waitTurn(state)],
  ['New seed (Shift+N)', () => newRun(String(Math.floor(Math.random() * 90000) + 10000))],
];
for (const [label, fn] of ACTIONS) {
  if (!fn) continue;
  const button = document.createElement('button');
  button.textContent = label;
  button.addEventListener('click', () => {
    if (state.phase === 'title') state.phase = 'play';
    fn();
    draw();
  });
  els.buttons.appendChild(button);
}
