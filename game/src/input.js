// input.js — keyboard turns (hjkl, arrows, yubn diagonals, abilities,
// ration, wait, help, restart) and mouse pathing by clicking a tile.

import { tryMove, useAbility, eatRation, waitTurn, chooseLevelBoon, stepToward } from './engine.js';

const MOVES = {
  h: [-1, 0], l: [1, 0], k: [0, -1], j: [0, 1],
  y: [-1, -1], u: [1, -1], b: [-1, 1], n: [1, 1],
  ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1],
  Home: [-1, -1], PageUp: [1, -1], End: [-1, 1], PageDown: [1, 1],
};
const ABILITY_KEYS = { 1: 'shove', 2: 'brace', 3: 'stone', 4: 'dash', 5: 'flask' };

export function attachInput(canvas, getState, hooks) {
  window.addEventListener('keydown', (event) => {
    const s = getState();
    const key = event.key;
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', ' '].includes(key)) event.preventDefault();
    if (s.phase === 'title' && key === 'Enter') { s.phase = 'play'; hooks.redraw(); return; }
    if ((s.phase === 'dead' || s.phase === 'won') && key === 'Enter') { hooks.newSeed(); return; }
    if (key === 'R' || key === 'r') { hooks.restart(); return; }
    if (key === '?') { s.showHelp = !s.showHelp; hooks.redraw(); return; }
    if (s.phase === 'levelup' && ['1', '2', '3'].includes(key)) {
      chooseLevelBoon(s, Number(key) - 1);
      hooks.redraw();
      return;
    }
    if (s.phase !== 'play') return;
    if (MOVES[key]) tryMove(s, MOVES[key][0], MOVES[key][1]);
    else if (ABILITY_KEYS[key]) useAbility(s, ABILITY_KEYS[key]);
    else if (key === '6') eatRation(s);
    else if (key === '.' || key === ' ') waitTurn(s);
    else return;
    hooks.redraw();
  });

  canvas.addEventListener('click', (event) => {
    const s = getState();
    if (s.phase === 'title') { s.phase = 'play'; hooks.redraw(); return; }
    if (s.phase !== 'play') return;
    const rect = canvas.getBoundingClientRect();
    const cx = ((event.clientX - rect.left) / rect.width) * canvas.width;
    const cy = ((event.clientY - rect.top) / rect.height) * canvas.height;
    const tx = Math.floor((cx - 16) / 17), ty = Math.floor((cy - 84) / 17);
    if (tx >= 0 && tx < 46 && ty >= 0 && ty < 27) stepToward(s, tx, ty);
    hooks.redraw();
  });
}
