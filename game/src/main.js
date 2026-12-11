// main.js — boots the game: reads ?seed= and ?shot=, wires input to the
// engine, and redraws the canvas after every turn. No network, no library.

import { createGame } from './engine.js';
import { draw, VIEW_W, VIEW_H } from './render.js';
import { attachInput } from './input.js';
import { applyShot } from './shots.js';

const canvas = document.getElementById('game');
canvas.width = VIEW_W;
canvas.height = VIEW_H;
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');

const params = new URLSearchParams(location.search);
let seed = Number(params.get('seed')) || 777777;
let state = createGame(seed);
const shot = params.get('shot');
if (shot) applyShot(state, shot);

function redraw() {
  draw(ctx, state);
  const r = state.pass.regions[state.region];
  status.textContent = `Region ${state.region + 1} of 9, ${r.def.name}. `
    + `HP ${state.player.hp} of ${state.player.maxHp}. ${state.choice}`;
}
attachInput(canvas, () => state, {
  redraw,
  restart() { state = createGame(seed); state.phase = 'play'; redraw(); },
  newSeed() { seed = Math.floor(Math.random() * 900000) + 100000; state = createGame(seed); redraw(); },
});
redraw();
