// render.js — draws the whole game on one 1280x800 canvas: ASCII map with
// telegraphed intent tiles, quest and clue panels, stats, gear checklist,
// inventory, nine-region minimap, ability bar, message log and credits.
// Every system the brief asks for is visible on screen at once.

import { MAP_W, MAP_H, REGIONS, GEAR, ABILITIES, SCOPE_LINE, CREDIT_LINE } from './config.js';
import { region, visibleTiles, oxygen, temperature, questProgress, score } from './engine.js';
import { idx, tileAt } from './world.js';

export const VIEW_W = 1280, VIEW_H = 800;
const TILE = 17, MAP_X = 16, MAP_Y = 84;
const SIDE_X = 812, SIDE_W = 452;
const INK = '#e8e4d8', DIM = '#9aa4b4', GOLD = '#f0c860', RED = '#ff6a5c', GREEN = '#7ad88a', CYAN = '#7ad4f0';

const TERRAIN = {
  '#': ['#', '#5a6478'], '^': ['^', '#aab4c8'], 'T': ['T', '#4a9a5c'], '.': ['.', '#6a7284'],
  ',': [',', '#7a9a5c'], ':': [':', '#b09a78'], '=': ['=', '#a8dcf0'], '*': ['*', '#e8f0f8'],
  '~': ['~', '#4a9ad8'], '/': ['/', '#d88a4a'], 'F': ['F', '#ffb04a'], 'H': ['H', GOLD],
  'i': ['i', CYAN], '<': ['<', GOLD], '>': ['>', GOLD], 'R': ['R', '#c8b8a0'],
};

function panel(ctx, x, y, w, h, title) {
  ctx.fillStyle = '#161c28';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = '#3a465e';
  ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
  if (title) {
    ctx.fillStyle = GOLD;
    ctx.font = 'bold 13px monospace';
    ctx.fillText(title, x + 10, y + 18);
  }
}
function wrap(ctx, text, x, y, maxW, lineH, color = INK, font = '13px monospace') {
  ctx.font = font; ctx.fillStyle = color;
  const words = text.split(' ');
  let line = '', yy = y;
  for (const word of words) {
    if (ctx.measureText(line + word).width > maxW && line) { ctx.fillText(line, x, yy); yy += lineH; line = ''; }
    line += word + ' ';
  }
  if (line) ctx.fillText(line.trim(), x, yy);
  return yy + lineH;
}
function bar(ctx, x, y, w, frac, color, label) {
  ctx.fillStyle = '#2a3244'; ctx.fillRect(x, y, w, 13);
  ctx.fillStyle = color; ctx.fillRect(x, y, Math.max(0, Math.min(1, frac)) * w, 13);
  ctx.fillStyle = INK; ctx.font = 'bold 11px monospace';
  ctx.fillText(label, x + 5, y + 11);
}

export function draw(ctx, s) {
  ctx.fillStyle = '#0d1119';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textBaseline = 'alphabetic';
  drawHeader(ctx, s);
  drawMap(ctx, s);
  drawSidebar(ctx, s);
  drawLog(ctx, s);
  ctx.fillStyle = DIM; ctx.font = '12px monospace';
  ctx.fillText('Move hjkl / arrows / yubn diagonals · bump to attack · 1-5 abilities · 6 ration · . wait · click tile to path · ? help · R new seed', 16, 772);
  ctx.fillStyle = GOLD;
  ctx.fillText(SCOPE_LINE, 16, 792);
  if (s.phase === 'title') drawTitle(ctx, s);
  if (s.phase === 'levelup') drawLevelUp(ctx, s);
  if (s.phase === 'dead' || s.phase === 'won') drawOutcome(ctx, s);
  if (s.showHelp) drawHelp(ctx);
}

function drawHeader(ctx, s) {
  const r = region(s);
  ctx.fillStyle = '#141a26'; ctx.fillRect(0, 0, VIEW_W, 72);
  ctx.strokeStyle = '#3a465e'; ctx.beginPath(); ctx.moveTo(0, 72.5); ctx.lineTo(VIEW_W, 72.5); ctx.stroke();
  ctx.fillStyle = GOLD; ctx.font = 'bold 27px monospace';
  ctx.fillText('WHEN THE MOUNTAIN CALLS', 16, 34);
  ctx.fillStyle = INK; ctx.font = 'bold 15px monospace';
  ctx.fillText(`Region ${s.region + 1}/9 · ${r.def.name} · ${r.def.alt.toLocaleString()} m`, 16, 58);
  ctx.font = '13px monospace'; ctx.fillStyle = CYAN;
  ctx.fillText(`seed ${s.seed} · turn ${s.turns} · ${s.weather} · ${temperature(s)}°C · oxygen ${oxygen(s)}% · score ${score(s)}`, 560, 34);
  ctx.fillStyle = s.objectiveDone ? RED : GREEN; ctx.font = 'bold 14px monospace';
  ctx.fillText(s.objectiveDone ? '▼ RETURN HOME — THE PASS HAS CHANGED ▼' : `▲ QUEST: ${s.pass.quest.title.toUpperCase()} ▲`, 560, 58);
}

function drawMap(ctx, s) {
  const r = region(s);
  panel(ctx, MAP_X - 6, MAP_Y - 6, MAP_W * TILE + 12, MAP_H * TILE + 12, '');
  const visible = visibleTiles(s);
  // Telegraph tiles first: red ground is where pain lands next turn.
  const danger = new Map();
  for (const b of r.beasts) for (const t of b.telegraph) danger.set(idx(t.x, t.y), b);
  ctx.font = 'bold 15px monospace';
  ctx.textAlign = 'center';
  for (let y = 0; y < MAP_H; y++) for (let x = 0; x < MAP_W; x++) {
    const px = MAP_X + x * TILE, py = MAP_Y + y * TILE;
    const seen = visible.has(idx(x, y));
    const explored = r.explored[idx(x, y)];
    if (!seen && !explored) continue;
    ctx.fillStyle = seen ? '#1a2233' : '#121826';
    ctx.fillRect(px, py, TILE, TILE);
    if (seen && danger.has(idx(x, y))) {
      ctx.fillStyle = 'rgba(255,60,40,0.42)';
      ctx.fillRect(px, py, TILE, TILE);
    }
    const [glyph, color] = TERRAIN[tileAt(r, x, y)] || ['?', INK];
    ctx.globalAlpha = seen ? 1 : 0.55;
    ctx.fillStyle = color;
    ctx.fillText(glyph, px + TILE / 2, py + 14);
    ctx.globalAlpha = 1;
  }
  // Items, then beasts with intent marks, then the adventurer.
  for (const item of r.items) {
    if (!visible.has(idx(item.x, item.y))) continue;
    ctx.fillStyle = item.kind === 'relic' || item.kind === 'curse' ? GOLD : '#ffd88a';
    ctx.font = 'bold 15px monospace';
    ctx.fillText(item.glyph, MAP_X + item.x * TILE + TILE / 2, MAP_Y + item.y * TILE + 14);
  }
  for (const b of r.beasts) {
    if (!visible.has(idx(b.x, b.y))) continue;
    const px = MAP_X + b.x * TILE, py = MAP_Y + b.y * TILE;
    ctx.fillStyle = b.color;
    ctx.font = 'bold 16px monospace';
    ctx.fillText(b.glyph, px + TILE / 2, py + 14);
    // Intent badge: ! lunge/charge/spit/slam/drain, z stunned.
    const mark = b.intent === 'stunned' ? 'z' : b.telegraph.length ? '!' : '';
    if (mark) {
      ctx.fillStyle = mark === '!' ? RED : DIM;
      ctx.font = 'bold 12px monospace';
      ctx.fillText(mark, px + TILE - 3, py + 9);
    }
    // Health pips under wounded beasts.
    if (b.hp < b.maxHp) {
      ctx.fillStyle = '#2a3244'; ctx.fillRect(px + 1, py + TILE - 3, TILE - 2, 3);
      ctx.fillStyle = RED; ctx.fillRect(px + 1, py + TILE - 3, (TILE - 2) * (b.hp / b.maxHp), 3);
    }
  }
  const p = s.player;
  ctx.fillStyle = 'rgba(240,200,96,0.25)';
  ctx.fillRect(MAP_X + p.x * TILE, MAP_Y + p.y * TILE, TILE, TILE);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 17px monospace';
  ctx.fillText('@', MAP_X + p.x * TILE + TILE / 2, MAP_Y + p.y * TILE + 15);
  ctx.textAlign = 'left';
  // Tactical choice strip under the map.
  const cy = MAP_Y + MAP_H * TILE + 16;
  ctx.fillStyle = '#241a1a'; ctx.fillRect(MAP_X - 6, cy, MAP_W * TILE + 12, 44);
  ctx.strokeStyle = RED; ctx.strokeRect(MAP_X - 5.5, cy + 0.5, MAP_W * TILE + 11, 43);
  wrap(ctx, s.choice, MAP_X + 4, cy + 19, MAP_W * TILE - 8, 16, '#ffd8d0', 'bold 13px monospace');
}

function drawSidebar(ctx, s) {
  const p = s.player;
  let y = MAP_Y - 6;
  panel(ctx, SIDE_X, y, SIDE_W, 104, `QUEST — ${s.pass.quest.title.toUpperCase()} (seed ${s.seed})`);
  wrap(ctx, questProgress(s), SIDE_X + 10, y + 38, SIDE_W - 20, 16, INK, '13px monospace');
  wrap(ctx, s.clueKnown ? s.pass.clue : 'Clue: unread — stand on the cairn (i) in Cairn Meadow, Region 2. It always tells the truth.',
    SIDE_X + 10, y + 72, SIDE_W - 20, 15, s.clueKnown ? CYAN : DIM, '12px monospace');
  y += 112;
  panel(ctx, SIDE_X, y, SIDE_W, 96, `ADVENTURER @ · LEVEL ${p.level} · XP ${p.xp}/${p.level * 40}`);
  bar(ctx, SIDE_X + 10, y + 26, 200, p.hp / p.maxHp, RED, `HP ${Math.max(0, p.hp)}/${p.maxHp}`);
  bar(ctx, SIDE_X + 222, y + 26, 200, p.stamina / p.maxStamina, GREEN, `STAMINA ${p.stamina}/${p.maxStamina}`);
  ctx.fillStyle = INK; ctx.font = '13px monospace';
  ctx.fillText(`ATK ${p.atk + (s.gear.has('axe') ? 3 : 0)}  DEF ${p.def}  kills ${s.kills}  loot ${s.loot}  coins ${s.gold}`, SIDE_X + 10, y + 60);
  ctx.fillText(`flasks ${s.flasks} · rations ${s.rations} · stones ${s.stones}${s.carryingRelic ? ' · CARRYING STAR RELIC' : ''}`, SIDE_X + 10, y + 80);
  y += 104;
  panel(ctx, SIDE_X, y, SIDE_W, 118, 'GEAR THAT GATES DANGER (found in the pass)');
  ctx.font = '12px monospace';
  GEAR.forEach((gear, i) => {
    const has = s.gear.has(gear.id);
    const gx = SIDE_X + 10 + (i % 2) * 226, gy = y + 38 + Math.floor(i / 2) * 20;
    ctx.fillStyle = has ? GREEN : '#5a6478';
    ctx.fillText(`${has ? '✓' : '·'} ${gear.name}`, gx, gy);
    ctx.fillStyle = DIM; ctx.font = '11px monospace';
    ctx.fillText(has ? 'held' : `Region ${gear.region + 1}`, gx + 150, gy);
    ctx.font = '12px monospace';
  });
  y += 126;
  panel(ctx, SIDE_X, y, SIDE_W, 92, 'THE NINE REGIONS — CLIMB ▲ THEN RETURN ▼');
  REGIONS.forEach((def, i) => {
    const bx = SIDE_X + 10 + i * 48, by = y + 28;
    const here = i === s.region, visited = s.pass.regions[i].visited;
    ctx.fillStyle = here ? GOLD : visited ? '#2e4a3a' : '#232b3c';
    ctx.fillRect(bx, by, 42, 34);
    ctx.strokeStyle = here ? '#ffffff' : '#3a465e'; ctx.strokeRect(bx + 0.5, by + 0.5, 41, 33);
    ctx.fillStyle = here ? '#141a26' : INK; ctx.font = 'bold 15px monospace'; ctx.textAlign = 'center';
    ctx.fillText(String(i + 1), bx + 21, by + 17);
    ctx.font = '9px monospace';
    ctx.fillText(`${Math.round(def.alt / 100) / 10}k m`, bx + 21, by + 29);
    ctx.textAlign = 'left';
    if (i < 8) { ctx.fillStyle = DIM; ctx.font = '12px monospace'; ctx.fillText('›', bx + 42, by + 21); }
  });
  ctx.fillStyle = DIM; ctx.font = '11px monospace';
  ctx.fillText(s.objectiveDone ? 'Storm: rubble R blocks old paths · storm hounds h hunt you' : 'H home shrine · i true clue · > climb · < descend', SIDE_X + 10, y + 80);
  y += 100;
  panel(ctx, SIDE_X, y, SIDE_W, 118, 'ABILITIES — READ THE ! INTENT, THEN CHOOSE');
  ABILITIES.forEach((ability, i) => {
    const ay = y + 38 + i * 16;
    const cd = s.cooldowns[ability.id] || 0;
    ctx.fillStyle = cd ? DIM : INK; ctx.font = 'bold 12px monospace';
    ctx.fillText(`[${ability.key}] ${ability.name}`, SIDE_X + 10, ay);
    ctx.fillStyle = DIM; ctx.font = '11px monospace';
    ctx.fillText(`${ability.hint} · ${ability.cost} stam${cd ? ` · cd ${cd}` : ''}`, SIDE_X + 138, ay);
  });
}

function drawLog(ctx, s) {
  const y = 648;
  panel(ctx, 16, y, VIEW_W - 32, 104, 'LOG');
  const colors = { bad: RED, good: GREEN, quest: GOLD, '': INK };
  s.log.slice(-5).forEach((entry, i) => {
    ctx.fillStyle = colors[entry.kind] || INK;
    ctx.font = '13px monospace';
    ctx.fillText(entry.text.slice(0, 150), 26, y + 36 + i * 15);
  });
  ctx.fillStyle = DIM; ctx.font = '11px monospace';
  ctx.fillText(CREDIT_LINE, 615, y + 18);
}

function overlay(ctx, w, h) {
  ctx.fillStyle = 'rgba(8,10,16,0.82)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const x = (VIEW_W - w) / 2, y = (VIEW_H - h) / 2;
  panel(ctx, x, y, w, h, '');
  return { x, y };
}

function drawTitle(ctx, s) {
  const { x, y } = overlay(ctx, 760, 520);
  ctx.textAlign = 'center';
  ctx.fillStyle = GOLD; ctx.font = 'bold 40px monospace';
  ctx.fillText('WHEN THE MOUNTAIN', VIEW_W / 2, y + 70);
  ctx.fillText('CALLS', VIEW_W / 2, y + 114);
  ctx.fillStyle = INK; ctx.font = '16px monospace';
  ctx.fillText('An ASCII roguelike of nine regions, one quest, and the walk back down.', VIEW_W / 2, y + 150);
  ctx.textAlign = 'left';
  const lines = [
    `Seed ${s.seed} — quest: ${s.pass.quest.title}.`,
    s.pass.quest.goal,
    'Read the true clue on the cairn (i) in Region 2.',
    'Gear found in the pass gates the danger above it:',
    '  crampons for ice · lantern for the cave · rope for cliffs · mask for thin air.',
    'Beasts declare their intent with ! and red tiles. Dodge, brace, shove, dash.',
    'Finish the quest and the storm changes the pass for the journey home.',
    'Death is permadeath. The run reports its outcome.',
  ];
  lines.forEach((line, i) => wrap(ctx, line, x + 60, y + 196 + i * 26, 640, 20, i < 2 ? CYAN : INK, '15px monospace'));
  ctx.textAlign = 'center';
  ctx.fillStyle = GREEN; ctx.font = 'bold 20px monospace';
  ctx.fillText('PRESS ENTER TO CLIMB', VIEW_W / 2, y + 452);
  ctx.fillStyle = DIM; ctx.font = '12px monospace';
  ctx.fillText(CREDIT_LINE, VIEW_W / 2, y + 486);
  ctx.textAlign = 'left';
}

function drawLevelUp(ctx, s) {
  const { x, y } = overlay(ctx, 560, 300);
  ctx.textAlign = 'center';
  ctx.fillStyle = GOLD; ctx.font = 'bold 28px monospace';
  ctx.fillText(`LEVEL ${s.player.level} — CHOOSE A BOON`, VIEW_W / 2, y + 56);
  ctx.textAlign = 'left';
  s.levelChoices.forEach((choice, i) => {
    ctx.fillStyle = INK; ctx.font = 'bold 17px monospace';
    ctx.fillText(`[${choice.key}] ${choice.name}`, x + 60, y + 116 + i * 44);
    ctx.fillStyle = DIM; ctx.font = '14px monospace';
    ctx.fillText(choice.effect, x + 60, y + 136 + i * 44);
  });
}

function drawOutcome(ctx, s) {
  const won = s.phase === 'won';
  const { x, y } = overlay(ctx, 760, 500);
  ctx.textAlign = 'center';
  ctx.fillStyle = won ? GREEN : RED; ctx.font = 'bold 38px monospace';
  ctx.fillText(won ? 'YOU CAME BACK DOWN' : 'THE MOUNTAIN KEEPS YOU', VIEW_W / 2, y + 64);
  ctx.fillStyle = INK; ctx.font = '16px monospace';
  ctx.fillText(s.outcome.cause, VIEW_W / 2, y + 100);
  ctx.textAlign = 'left';
  const rows = [
    ['Quest', `${s.pass.quest.title} — ${won ? 'COMPLETE' : s.objectiveDone ? 'objective done, died returning' : 'unfinished'}`],
    ['Seed', String(s.seed)],
    ['Highest altitude', `${s.maxAltitude.toLocaleString()} m${s.maxAltitude >= 4884 ? ' — Summit Crown, Region 9/9' : ''}`],
    ['Turns survived', String(s.turns)],
    ['Beasts slain', String(s.kills)],
    ['Loot gathered', `${s.loot} items · ${s.gold} coins`],
    ['Gear carried', s.gear.size
      ? `${s.gear.size}/8 — ${[...s.gear].map((id) => GEAR.find((g) => g.id === id).name.split(' ').pop().toLowerCase()).join(', ')}`
      : 'none'],
    ['Level', String(s.player.level)],
    ['SCORE', String(s.outcome.score)],
  ];
  rows.forEach(([k, v], i) => {
    ctx.fillStyle = DIM; ctx.font = '15px monospace';
    ctx.fillText(k, x + 90, y + 150 + i * 30);
    ctx.fillStyle = k === 'SCORE' ? GOLD : INK; ctx.font = 'bold 15px monospace';
    ctx.fillText(v, x + 300, y + 150 + i * 30);
  });
  ctx.textAlign = 'center';
  ctx.fillStyle = GREEN; ctx.font = 'bold 18px monospace';
  ctx.fillText('ENTER — new seed · R — retry this seed (permadeath: this run is gone)', VIEW_W / 2, y + 452);
  ctx.textAlign = 'left';
}

function drawHelp(ctx) {
  const { x, y } = overlay(ctx, 720, 520);
  ctx.fillStyle = GOLD; ctx.font = 'bold 26px monospace';
  ctx.fillText('HOW TO CLIMB', x + 40, y + 52);
  const lines = [
    'Move: hjkl, arrow keys, yubn diagonals. Bump a beast to attack it.',
    'Mouse: click a tile and you path one step toward it.',
    'Intents: a beast marked ! will lunge, charge, spit, slam or drain',
    'next turn. Red tiles are where it lands. Step off, [2] Brace,',
    '[1] Shove it into a hazard, [3] throw a stone, or [4] Dash away.',
    '[5] flask heals 12 · [6] ration heals 6 and refills stamina · . waits.',
    'Gear gates danger: crampons/ice, lantern/cave dark, rope/cliffs,',
    'cloak/blizzard, oxygen mask/thin air, sun charm/wraith drain.',
    'Campfires (F) heal. The cairn (i) in Region 2 tells the true clue.',
    'Finish the quest on Summit Crown, then return through the changed',
    'pass — avalanche rubble and storm hounds — to the shrine (H).',
    'Death ends the run. Press ? to close.',
  ];
  lines.forEach((line, i) => {
    ctx.fillStyle = INK; ctx.font = '15px monospace';
    ctx.fillText(line, x + 40, y + 96 + i * 30);
  });
}
