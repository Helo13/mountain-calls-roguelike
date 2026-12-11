// engine.js — the turn engine: keyboard moves, bump combat, telegraphed
// beast intents, five stamina abilities, gear gates, weather, altitude,
// quest phases (climb, objective, changed return), permadeath and score.
// No DOM here: the same engine is driven by input.js and by the tests.

import { MAP_W, MAP_H, GEAR, ABILITIES, WEATHERS } from './config.js';
import { generatePass, changePassForReturn, passable, tileAt, idx, inMap } from './world.js';
import { makeRng } from './random.js';

export function createGame(seed) {
  const pass = generatePass(seed);
  const start = pass.regions[0];
  start.visited = true;
  const state = {
    pass, seed, rng: makeRng(seed * 7919 + 13),
    region: 0, phase: 'title', // title | play | levelup | dead | won
    player: {
      x: 3, y: start.path[2].y, hp: 34, maxHp: 34, stamina: 10, maxStamina: 10,
      level: 1, xp: 0, atk: 6, def: 1, facing: { x: 1, y: 0 },
    },
    gear: new Set(), flasks: 2, rations: 1, stones: 4, gold: 0,
    cooldowns: {}, braced: false, clueKnown: false, curseBroken: 0,
    carryingRelic: false, objectiveDone: false,
    turns: 0, kills: 0, loot: 0, maxAltitude: start.def.alt,
    weather: 'Clear', weatherTurns: 0,
    log: [], choice: '', inspect: '', levelChoices: [],
    outcome: null,
  };
  say(state, 'The mountain calls. Climb the nine regions; come back alive.');
  say(state, `Quest: ${pass.quest.title}. A cairn in Region 2 holds a true clue.`);
  planIntents(state);
  return state;
}

export const region = (s) => s.pass.regions[s.region];
export const beastAt = (s, x, y) => region(s).beasts.find((b) => b.x === x && b.y === y);
export const itemAt = (s, x, y) => region(s).items.find((i) => i.x === x && i.y === y);
export const dist = (a, b) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));

export function say(s, text, kind = '') {
  s.log.push({ text, kind });
  if (s.log.length > 40) s.log.shift();
}

export function oxygen(s) {
  const alt = region(s).def.alt;
  const base = Math.round(100 - Math.max(0, alt - 1800) / 42);
  return s.gear.has('mask') ? Math.min(100, base + 34) : base;
}
export function temperature(s) {
  const storm = s.weather === 'Blizzard' ? -7 : s.weather === 'Snowfall' ? -3 : 0;
  return region(s).def.temp + storm;
}
export function sightRadius(s) {
  let r = 12;
  if (region(s).def.biome === 'cave') r = s.gear.has('lantern') ? 10 : 3;
  if (s.weather === 'Blizzard') r = Math.min(r, s.gear.has('lantern') ? 10 : 6);
  if (s.weather === 'Snowfall') r = Math.min(r, 10);
  return r;
}

export function visibleTiles(s) {
  const r = sightRadius(s), p = s.player, out = new Set();
  for (let y = p.y - r; y <= p.y + r; y++) for (let x = p.x - r; x <= p.x + r; x++) {
    if (!inMap(x, y)) continue;
    if (Math.hypot(x - p.x, y - p.y) <= r + 0.5 && lineOfSight(s, p.x, p.y, x, y)) {
      out.add(idx(x, y));
      region(s).explored[idx(x, y)] = true;
    }
  }
  return out;
}
export function lineOfSight(s, x0, y0, x1, y1) {
  const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
  for (let i = 1; i < steps; i++) {
    const x = Math.round(x0 + ((x1 - x0) * i) / steps);
    const y = Math.round(y0 + ((y1 - y0) * i) / steps);
    const t = tileAt(region(s), x, y);
    if (t === '#' || t === '^' || t === 'T') return false;
  }
  return true;
}

// ---- Intents: every beast declares next turn's move, painted on the map.
// This is the tactical heart: an ordinary wolf or goat can be read, dodged,
// braced against, shoved into a hazard, or shot before it acts.
export function planIntents(s) {
  const p = s.player;
  for (const b of region(s).beasts) {
    b.telegraph = [];
    if (b.stunned > 0) { b.intent = 'stunned'; continue; }
    const d = dist(b, p);
    if (b.move === 'charge' && (b.x === p.x || b.y === p.y) && d >= 2 && d <= 5) {
      b.intent = 'charge';
      const dx = Math.sign(p.x - b.x), dy = Math.sign(p.y - b.y);
      b.chargeDir = { x: dx, y: dy };
      for (let i = 1; i <= d; i++) b.telegraph.push({ x: b.x + dx * i, y: b.y + dy * i });
    } else if (b.move === 'lunge' && d <= 4 && d > 1) {
      b.intent = 'lunge';
      b.telegraph.push({ x: p.x, y: p.y });
    } else if (b.move === 'spit' && d <= 5 && lineOfSight(s, b.x, b.y, p.x, p.y)) {
      b.intent = 'spit';
      b.telegraph.push({ x: p.x, y: p.y });
    } else if (b.move === 'slam' && d <= 2) {
      b.intent = 'slam';
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        if (dx || dy) b.telegraph.push({ x: b.x + dx, y: b.y + dy });
      }
    } else if (b.move === 'drain' && d <= 3) {
      b.intent = 'drain';
      b.telegraph.push({ x: p.x, y: p.y });
    } else if (d <= 1) {
      b.intent = 'bite';
      b.telegraph.push({ x: p.x, y: p.y });
    } else {
      b.intent = d <= 8 ? 'chase' : 'wander';
    }
  }
  const threats = region(s).beasts.filter((b) => b.telegraph.length && dist(b, p) <= 6);
  s.choice = threats.length
    ? 'CHOICE: ' + threats.slice(0, 2).map((b) => `${b.name} will ${b.intent.toUpperCase()}`).join(' · ')
      + ' — move off the red tiles, [2] Brace, [1] Shove, [3] Stone, or [4] Dash.'
    : 'No beast has you marked. Climb, loot, rest at a campfire (F).';
}

function damagePlayer(s, raw, source) {
  let dmg = Math.max(1, raw - s.player.def);
  if (s.braced) dmg = Math.ceil(dmg / 2);
  s.player.hp -= dmg;
  say(s, `${source} hits you for ${dmg}${s.braced ? ' (braced)' : ''}.`, 'bad');
  if (s.braced) s.braced = false;
  if (s.player.hp <= 0) die(s, `killed by ${source} in ${region(s).def.name}`);
  return dmg;
}

function damageBeast(s, beast, raw, source) {
  const dmg = Math.max(1, raw - beast.def);
  beast.hp -= dmg;
  say(s, `${source} hits ${beast.name} for ${dmg}.`, 'good');
  if (beast.hp <= 0) killBeast(s, beast);
  return dmg;
}

function killBeast(s, beast) {
  const r = region(s);
  r.beasts = r.beasts.filter((b) => b !== beast);
  s.kills++;
  s.player.xp += beast.xp;
  say(s, `${beast.name} dies. +${beast.xp} XP.`, 'good');
  if (s.rng.chance(0.4)) {
    r.items.push({ kind: s.rng.pick(['flask', 'ration', 'gold', 'stones']),
      name: 'Dropped loot', glyph: s.rng.pick(['!', '%', '$', 'o']), x: beast.x, y: beast.y });
  }
  if (beast.kind === 'beast') completeObjective(s, 'The Summit Beast falls. Now the hard part: walk home.');
  const need = s.player.level * 40;
  if (s.player.xp >= need && s.phase === 'play') {
    s.player.xp -= need;
    s.player.level++;
    s.phase = 'levelup';
    s.levelChoices = [
      { key: '1', name: 'Hardened Lungs', effect: '+8 max HP, heal 8' },
      { key: '2', name: 'Axe Arm', effect: '+2 attack' },
      { key: '3', name: 'Thin-Air Stride', effect: '+3 max stamina' },
    ];
    say(s, `Level ${s.player.level}! Choose a boon (1/2/3).`, 'good');
  }
}

export function chooseLevelBoon(s, n) {
  if (s.phase !== 'levelup') return;
  if (n === 0) { s.player.maxHp += 8; s.player.hp = Math.min(s.player.maxHp, s.player.hp + 8); }
  if (n === 1) s.player.atk += 2;
  if (n === 2) { s.player.maxStamina += 3; s.player.stamina += 3; }
  s.phase = 'play';
  say(s, `Boon taken: ${s.levelChoices[n].name}.`, 'good');
}

function completeObjective(s, text) {
  if (s.objectiveDone) return;
  s.objectiveDone = true;
  say(s, text, 'quest');
  say(s, 'THE STORM BREAKS. The pass has changed: avalanche rubble, storm hounds, blizzard. Return to the Pinefoot shrine (H, Region 1).', 'quest');
  changePassForReturn(s.pass);
  s.weather = 'Blizzard';
}

function die(s, cause) {
  if (s.phase === 'dead' || s.phase === 'won') return;
  s.phase = 'dead';
  s.outcome = { won: false, cause, score: score(s) };
  say(s, `You die: ${cause}. Permadeath — the mountain keeps this run.`, 'bad');
}
export function score(s) {
  return Math.max(0, Math.round(
    (s.maxAltitude - 1800) + s.kills * 25 + s.loot * 15 + s.gold * 2
    + (s.objectiveDone ? 600 : 0) + (s.phase === 'won' ? 1000 : 0) - s.turns));
}

// ---- Player actions. Each returns true if a turn was spent. ----
export function tryMove(s, dx, dy) {
  if (s.phase !== 'play') return false;
  const p = s.player;
  p.facing = { x: dx, y: dy };
  const nx = p.x + dx, ny = p.y + dy;
  const beast = beastAt(s, nx, ny);
  if (beast) { // bump combat
    damageBeast(s, beast, p.atk + (s.gear.has('axe') ? 3 : 0) + s.rng.range(0, 3), 'Your strike');
    return endTurn(s);
  }
  const t = tileAt(region(s), nx, ny);
  if (t === '/' && !s.gear.has('rope')) { say(s, 'A cliff face. Rope & Pitons (Region 5) would climb it.'); return false; }
  if (!passable(region(s), nx, ny, s.gear)) { say(s, 'Blocked.'); return false; }
  p.x = nx; p.y = ny;
  enterTile(s, t, dx, dy);
  return endTurn(s);
}

function enterTile(s, t, dx, dy) {
  const p = s.player, r = region(s);
  if (t === '>' && s.region < 8) return travel(s, s.region + 1, 'west');
  if (t === '<' && s.region > 0) return travel(s, s.region - 1, 'east');
  if (t === '=' && !s.gear.has('crampons') && (dx || dy)) {
    const sx = p.x + dx, sy = p.y + dy;
    if (passable(r, sx, sy, s.gear) && !beastAt(s, sx, sy)) {
      p.x = sx; p.y = sy;
      say(s, 'You slide on the ice! Crampons (Region 3) would stop this.', 'bad');
    }
  }
  if (t === 'R') say(s, 'Avalanche rubble — new since the storm. Slow going.');
  if (t === 'F') { p.hp = Math.min(p.maxHp, p.hp + 2); say(s, 'Campfire warmth: +2 HP.'); }
  if (t === 'i' && !s.clueKnown) {
    s.clueKnown = true;
    say(s, s.pass.clue, 'quest');
  }
  if (t === 'H' && s.objectiveDone && s.region === 0) {
    s.phase = 'won';
    s.outcome = { won: true, cause: s.pass.quest.done, score: score(s) + 1000 };
    say(s, s.pass.quest.done, 'quest');
  }
  const item = itemAt(s, p.x, p.y);
  if (item) pickup(s, item);
}

function travel(s, n, from) {
  s.region = n;
  const r = region(s);
  const gate = from === 'west' ? r.west : r.east;
  s.player.x = gate.x + (from === 'west' ? 1 : -1);
  s.player.y = gate.y;
  r.visited = true;
  s.maxAltitude = Math.max(s.maxAltitude, r.def.alt);
  say(s, `Region ${n + 1}/9 — ${r.def.name}, ${r.def.alt.toLocaleString()} m. ${r.def.gate}.`, 'quest');
  if (s.objectiveDone) say(s, 'Changed pass: rubble across the old path, storm hounds hunting.', 'bad');
  if (r.def.biome === 'cave' && !s.gear.has('lantern')) say(s, 'Dark. Sight 3 — a Storm Lantern (Region 4) would open this cave.', 'bad');
  if (r.def.alt >= 4150 && !s.gear.has('mask')) say(s, 'Thin air: stamina is halved. An Oxygen Mask (Region 6) answers this.', 'bad');
}

function pickup(s, item) {
  const r = region(s);
  r.items = r.items.filter((i) => i !== item);
  s.loot++;
  if (item.kind === 'gear') {
    s.gear.add(item.id);
    const gear = GEAR.find((g) => g.id === item.id);
    say(s, `GEAR: ${gear.name} — ${gear.effect}.`, 'quest');
  } else if (item.kind === 'flask') { s.flasks++; say(s, 'Picked up a Healing Flask.'); }
  else if (item.kind === 'ration') { s.rations++; say(s, 'Picked up a Trail Ration (eat: 6).'); }
  else if (item.kind === 'stones') { s.stones += 3; say(s, 'Picked up 3 sling stones.'); }
  else if (item.kind === 'gold') { const g = s.rng.range(8, 30); s.gold += g; say(s, `Picked up ${g} old coins.`); }
  else if (item.kind === 'relic') {
    s.carryingRelic = true;
    completeObjective(s, 'You lift the Star Relic. It is heavy: stamina drains faster. Carry it home.');
  } else if (item.kind === 'curse') {
    s.curseBroken++;
    say(s, `Curse stone shattered (${s.curseBroken}/3).`, 'quest');
    if (s.curseBroken >= 3) completeObjective(s, 'The third curse stone breaks. The mountain exhales. Walk home.');
  }
}

export function useAbility(s, id) {
  if (s.phase !== 'play') return false;
  const ability = ABILITIES.find((a) => a.id === id);
  const p = s.player;
  if ((s.cooldowns[id] || 0) > 0) { say(s, `${ability.name} needs ${s.cooldowns[id]} more turns.`); return false; }
  if (p.stamina < ability.cost) { say(s, `Not enough stamina for ${ability.name}.`); return false; }
  const front = { x: p.x + p.facing.x, y: p.y + p.facing.y };
  if (id === 'shove') {
    const beast = beastAt(s, front.x, front.y);
    if (!beast) { say(s, 'Shove: face a beast first (move toward it).'); return false; }
    const bx = beast.x + p.facing.x, by = beast.y + p.facing.y;
    const bt = tileAt(region(s), bx, by);
    if (passable(region(s), bx, by, s.gear) && !beastAt(s, bx, by)) {
      beast.x = bx; beast.y = by;
      say(s, `You shove ${beast.name} back.`, 'good');
      if (bt === '=' || bt === '~' || bt === '/') damageBeast(s, beast, 8, 'The hazard');
    } else {
      beast.stunned = 1;
      damageBeast(s, beast, 5, 'The shove into rock');
    }
  } else if (id === 'brace') {
    s.braced = true;
    say(s, 'You brace: next hit halved, and you will counter.', 'good');
  } else if (id === 'stone') {
    if (s.stones <= 0) { say(s, 'No sling stones left.'); return false; }
    let target = null;
    for (let i = 1; i <= 5; i++) {
      const x = p.x + p.facing.x * i, y = p.y + p.facing.y * i;
      if (!passable(region(s), x, y, s.gear) && tileAt(region(s), x, y) !== '/') break;
      target = beastAt(s, x, y);
      if (target) break;
    }
    if (!target) { say(s, 'Throw Stone: no beast in your facing line (range 5).'); return false; }
    s.stones--;
    damageBeast(s, target, 7, 'Your stone');
  } else if (id === 'dash') {
    let moved = 0;
    for (let i = 0; i < 2; i++) {
      const nx = p.x + p.facing.x, ny = p.y + p.facing.y;
      if (!passable(region(s), nx, ny, s.gear) || beastAt(s, nx, ny)) break;
      p.x = nx; p.y = ny; moved++;
    }
    if (!moved) { say(s, 'Dash: blocked.'); return false; }
    say(s, 'You dash off the marked tiles.', 'good');
    enterTile(s, tileAt(region(s), p.x, p.y), 0, 0);
  } else if (id === 'flask') {
    if (s.flasks <= 0) { say(s, 'No flasks left.'); return false; }
    s.flasks--;
    p.hp = Math.min(p.maxHp, p.hp + 12);
    say(s, 'You drink a flask: +12 HP.', 'good');
  }
  p.stamina -= ability.cost;
  if (ability.cd) s.cooldowns[id] = ability.cd;
  return endTurn(s);
}

export function eatRation(s) {
  if (s.phase !== 'play' || s.rations <= 0) { say(s, 'No rations.'); return false; }
  s.rations--;
  s.player.hp = Math.min(s.player.maxHp, s.player.hp + 6);
  s.player.stamina = s.player.maxStamina;
  say(s, 'Ration eaten: +6 HP, stamina full.', 'good');
  return endTurn(s);
}

export function waitTurn(s) {
  if (s.phase !== 'play') return false;
  say(s, 'You wait and watch the intents.');
  return endTurn(s);
}

// Pathfind one step toward a clicked tile (mouse play).
export function stepToward(s, tx, ty) {
  if (s.phase !== 'play') return false;
  const p = s.player, r = region(s);
  const prev = new Map([[idx(p.x, p.y), null]]);
  const queue = [{ x: p.x, y: p.y }];
  while (queue.length) {
    const cur = queue.shift();
    if (cur.x === tx && cur.y === ty) break;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const x = cur.x + dx, y = cur.y + dy, k = idx(x, y);
      if (!inMap(x, y) || prev.has(k)) continue;
      if (!passable(r, x, y, s.gear) && !(x === tx && y === ty)) continue;
      prev.set(k, cur);
      queue.push({ x, y });
    }
  }
  if (!prev.has(idx(tx, ty))) return false;
  let cur = { x: tx, y: ty };
  while (prev.get(idx(cur.x, cur.y)) && !(prev.get(idx(cur.x, cur.y)).x === p.x && prev.get(idx(cur.x, cur.y)).y === p.y)) {
    cur = prev.get(idx(cur.x, cur.y));
  }
  return tryMove(s, Math.sign(cur.x - p.x), Math.sign(cur.y - p.y));
}

function endTurn(s) {
  if (s.phase === 'won' || s.phase === 'dead') return true;
  s.turns++;
  const p = s.player, r = region(s);
  // Stamina: thin air and the relic's weight tax it; rest restores it.
  const thinAir = r.def.alt >= 4150 && !s.gear.has('mask');
  const cap = thinAir ? Math.ceil(p.maxStamina / 2) : p.maxStamina;
  p.stamina = Math.min(cap, p.stamina + (s.carryingRelic ? 0 : 1));
  if (p.stamina > cap) p.stamina = cap;
  for (const id of Object.keys(s.cooldowns)) if (s.cooldowns[id] > 0) s.cooldowns[id]--;
  // Weather turns, and cold bites the uncloaked.
  s.weatherTurns++;
  if (!s.objectiveDone && s.weatherTurns > 24) {
    s.weatherTurns = 0;
    s.weather = WEATHERS[Math.min(3, Math.max(0, WEATHERS.indexOf(s.weather) + s.rng.range(-1, 1)))];
    say(s, `Weather: ${s.weather}. ${temperature(s)}°C, oxygen ${oxygen(s)}%.`);
  }
  if (s.weather === 'Blizzard' && !s.gear.has('cloak') && s.turns % 5 === 0) {
    say(s, 'Blizzard cold bites: a Warm Cloak (Region 2) would stop this.', 'bad');
    damagePlayer(s, 2, 'The blizzard');
    if (s.phase === 'dead') return true;
  }
  // Beasts execute the intent they declared.
  for (const beast of [...r.beasts]) {
    if (s.phase === 'dead') break;
    actBeast(s, beast);
  }
  if (s.braced) s.braced = false;
  planIntents(s);
  return true;
}

function actBeast(s, beast) {
  const p = s.player, r = region(s);
  if (beast.stunned > 0) { beast.stunned--; say(s, `${beast.name} is stunned.`); return; }
  const d = dist(beast, p);
  const stepTowardPlayer = (steps) => {
    for (let i = 0; i < steps; i++) {
      const dx = Math.sign(p.x - beast.x), dy = Math.sign(p.y - beast.y);
      const options = [[dx, dy], [dx, 0], [0, dy]].filter(([a, b]) => a || b);
      let moved = false;
      for (const [mx, my] of options) {
        const nx = beast.x + mx, ny = beast.y + my;
        if (nx === p.x && ny === p.y) continue;
        if (passable(r, nx, ny, new Set(['rope'])) && !beastAt(s, nx, ny)) {
          beast.x = nx; beast.y = ny; moved = true; break;
        }
      }
      if (!moved) break;
    }
  };
  switch (beast.intent) {
    case 'bite':
      if (d <= 1) {
        damagePlayer(s, beast.atk + s.rng.range(0, 2), beast.name);
        if (s.braced) damageBeast(s, beast, 4, 'Your counter');
      }
      break;
    case 'lunge':
      stepTowardPlayer(2);
      if (dist(beast, p) <= 1) damagePlayer(s, beast.atk + 2, `${beast.name} (lunge)`);
      else say(s, `${beast.name} lunges at empty snow — you read it.`, 'good');
      break;
    case 'charge': {
      const dir = beast.chargeDir || { x: Math.sign(p.x - beast.x), y: Math.sign(p.y - beast.y) };
      let hitWall = false;
      for (let i = 0; i < 5; i++) {
        const nx = beast.x + dir.x, ny = beast.y + dir.y;
        if (nx === p.x && ny === p.y) {
          damagePlayer(s, beast.atk + 4, `${beast.name} (charge)`);
          const kx = p.x + dir.x, ky = p.y + dir.y;
          if (passable(r, kx, ky, s.gear) && !beastAt(s, kx, ky)) { p.x = kx; p.y = ky; }
          break;
        }
        if (!passable(r, nx, ny, new Set(['rope'])) || beastAt(s, nx, ny)) { hitWall = true; break; }
        beast.x = nx; beast.y = ny;
      }
      if (hitWall) { beast.stunned = 1; say(s, `${beast.name} charges into rock and staggers!`, 'good'); }
      break;
    }
    case 'spit':
      if (dist(beast, p) <= 5 && lineOfSight(s, beast.x, beast.y, p.x, p.y)) {
        damagePlayer(s, beast.atk, `${beast.name} (spit)`);
      } else say(s, `${beast.name} spits where you stood. Cover works.`, 'good');
      break;
    case 'slam':
      if (dist(beast, p) <= 1) damagePlayer(s, beast.atk + 3, `${beast.name} (slam)`);
      else say(s, `${beast.name} slams empty ground.`, 'good');
      break;
    case 'drain':
      if (s.gear.has('charm')) say(s, 'Your Sun Charm turns the wraith drain aside.', 'good');
      else if (dist(beast, p) <= 3) {
        p.stamina = Math.max(0, p.stamina - 3);
        say(s, `${beast.name} drains 3 stamina.`, 'bad');
      }
      stepTowardPlayer(1);
      break;
    case 'chase': stepTowardPlayer(1); break;
    case 'wander': {
      if (s.rng.chance(0.6)) {
        const nx = beast.x + s.rng.range(-1, 1), ny = beast.y + s.rng.range(-1, 1);
        if (passable(r, nx, ny, new Set(['rope'])) && !beastAt(s, nx, ny) && !(nx === p.x && ny === p.y)) {
          beast.x = nx; beast.y = ny;
        }
      }
      break;
    }
    default: break;
  }
}

export function questProgress(s) {
  const q = s.pass.quest.id;
  if (s.phase === 'won') return 'Quest complete — home safe.';
  if (s.objectiveDone) return 'Objective done. RETURN to the Pinefoot shrine (H) through the changed pass.';
  if (q === 'relic') return 'Climb to Region 9 and take the Star Relic (*), then carry it home.';
  if (q === 'curse') return `Shatter curse stones (X): ${s.curseBroken}/3 — Regions 7, 8, 9. Then walk home.`;
  return 'Climb to Region 9, slay the Summit Beast (D), then walk home.';
}
