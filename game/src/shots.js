// shots.js — deterministic screenshot scenes (?shot=cover|encounter|return|end).
// Each scene is the real engine in a real mid-run state: generated pass,
// real beasts with declared intents, real gear, quest and log. Nothing is
// painted that the game itself cannot produce in play.

import { planIntents, say } from './engine.js';
import { spawnBeast, changePassForReturn, idx } from './world.js';

function stage(s, regionIndex, px, py) {
  s.phase = 'play';
  s.region = regionIndex;
  const r = s.pass.regions[regionIndex];
  r.visited = true;
  for (let i = 0; i <= regionIndex; i++) s.pass.regions[i].visited = true;
  s.player.x = px; s.player.y = py;
  s.player.facing = { x: 1, y: 0 };
  // The adventurer has crossed this region: it is explored (dim memory),
  // and only solid rock near the fight is cleared so intents read cleanly.
  r.explored.fill(true);
  for (let y = py - 6; y <= py + 6; y++) for (let x = px - 9; x <= px + 10; x++) {
    if (x > 1 && x < 44 && y > 1 && y < 25 && '#^T~/'.includes(r.tiles[idx(x, y)])) {
      r.tiles[idx(x, y)] = r.def.ground;
    }
  }
  r.beasts = [];
  r.items = []; // scenes place their own loot; held gear is not still lying here
  return r;
}
function give(s, gearIds, stats) {
  for (const id of gearIds) s.gear.add(id);
  Object.assign(s.player, stats.player || {});
  Object.assign(s, stats.run || {});
}
function logLines(s, lines) {
  s.log = [];
  for (const [text, kind] of lines) say(s, text, kind);
}

export function applyShot(s, shot) {
  if (shot === 'cover') {
    // Mid-climb on the ice: clue read, crampons on, three intents declared.
    const r = stage(s, 3, 22, 13);
    give(s, ['boots', 'cloak', 'crampons'], {
      player: { hp: 26, maxHp: 42, stamina: 8, maxStamina: 13, level: 4, xp: 96, atk: 9 },
      run: { turns: 214, kills: 17, loot: 11, gold: 84, flasks: 3, rations: 2, stones: 6, clueKnown: true, weather: 'Snowfall', maxAltitude: 3020 },
    });
    spawnBeast(s.rng, r, 'goat', 27, 13);    // aligned: will CHARGE down the row
    spawnBeast(s.rng, r, 'wolf', 19, 10);    // in range: will LUNGE
    spawnBeast(s.rng, r, 'sprite', 26, 9);   // line of sight: will SPIT
    spawnBeast(s.rng, r, 'lynx', 17, 17);
    r.items.push({ kind: 'flask', name: 'Healing Flask', glyph: '!', x: 24, y: 15 });
    r.items.push({ kind: 'gold', name: 'Old Coins', glyph: '$', x: 20, y: 16 });
    logLines(s, [
      ['Region 4/9 — Mirror Icefield, 3,020 m. ice: you slide without crampons.', 'quest'],
      [s.pass.clue, 'quest'],
      ['GEAR: Crampons — ice no longer slides you.', 'quest'],
      ['Your stone hits Ice Sprite for 7.', 'good'],
      ['Pass Wolf lunges at empty snow — you read it.', 'good'],
    ]);
  } else if (shot === 'encounter') {
    // An ordinary ridge encounter with a real choice, in a blizzard.
    const r = stage(s, 5, 21, 13);
    give(s, ['boots', 'cloak', 'crampons', 'lantern', 'rope'], {
      player: { hp: 19, maxHp: 50, stamina: 6, maxStamina: 16, level: 6, xp: 141, atk: 11 },
      run: { turns: 386, kills: 29, loot: 18, gold: 132, flasks: 2, rations: 1, stones: 5, clueKnown: true, weather: 'Blizzard', maxAltitude: 3760 },
    });
    r.tiles[idx(24, 16)] = '/'; r.tiles[idx(25, 16)] = '/'; r.tiles[idx(24, 17)] = '/';
    r.tiles[idx(18, 10)] = '^'; r.tiles[idx(18, 11)] = '^';
    spawnBeast(s.rng, r, 'goat', 26, 13);    // CHARGE telegraphed along the row
    spawnBeast(s.rng, r, 'bandit', 25, 9);   // SPIT with line of sight
    spawnBeast(s.rng, r, 'eagle', 18, 16);   // LUNGE
    spawnBeast(s.rng, r, 'goat', 28, 17);
    r.items.push({ kind: 'gear', id: 'mask', name: 'Oxygen Mask', glyph: 'O', x: 23, y: 11 });
    logLines(s, [
      ['Region 6/9 — Windknife Ridge, 3,760 m. cliffs and blizzard wind.', 'quest'],
      ['Weather: Blizzard. -18°C and falling. Your Warm Cloak holds.', ''],
      ['Ridge Goat paws the snow, lining up a charge…', 'bad'],
      ['You brace: next hit halved, and you will counter.', 'good'],
      ['Oxygen Mask glints ahead — thin air waits in Region 7.', 'quest'],
    ]);
  } else if (shot === 'return') {
    // The way back: storm, rubble across the old path, hounds, relic heavy.
    changePassForReturn(s.pass);
    const r = stage(s, 2, 20, 13);
    // The avalanche wall lies across the old path home, west of the player,
    // with one gap to squeeze through — the return is not the climb reversed.
    for (let i = 0; i < r.tiles.length; i++) if (r.tiles[i] === 'R') r.tiles[i] = r.def.ground;
    for (let y = 3; y < 24; y++) if (Math.abs(y - 18) > 1) r.tiles[idx(14, y)] = 'R';
    give(s, ['boots', 'cloak', 'crampons', 'lantern', 'rope', 'mask', 'axe', 'charm'], {
      player: { hp: 23, maxHp: 58, stamina: 7, maxStamina: 19, level: 8, xp: 88, atk: 13 },
      run: { turns: 642, kills: 47, loot: 26, gold: 210, flasks: 2, rations: 2, stones: 4, clueKnown: true, weather: 'Blizzard', maxAltitude: 4884, objectiveDone: true, carryingRelic: s.pass.quest.id === 'relic' },
    });
    spawnBeast(s.rng, r, 'hound', 24, 10);
    spawnBeast(s.rng, r, 'hound', 17, 16);
    spawnBeast(s.rng, r, 'wolf', 25, 15);
    spawnBeast(s.rng, r, 'goat', 15, 11);
    logLines(s, [
      ['THE STORM BREAKS. The pass has changed: avalanche rubble, storm hounds, blizzard.', 'quest'],
      ['Region 3/9 — Shale Steps, 2,610 m. Changed pass: rubble across the old path.', 'bad'],
      ['Avalanche rubble — new since the storm. Slow going.', ''],
      ['Storm Hound lunges at empty snow — you read it.', 'good'],
      ['Return to the Pinefoot shrine (H, Region 1) to finish the quest.', 'quest'],
    ]);
  } else if (shot === 'end') {
    // The run's outcome: home at the shrine, quest complete, full report.
    const r = stage(s, 0, 6, 13);
    r.tiles[idx(5, 12)] = 'H';
    give(s, ['boots', 'cloak', 'crampons', 'lantern', 'rope', 'mask', 'axe', 'charm'], {
      player: { hp: 31, maxHp: 58, stamina: 12, maxStamina: 19, level: 8, xp: 88, atk: 13 },
      run: { turns: 731, kills: 52, loot: 29, gold: 238, flasks: 1, rations: 1, stones: 3, clueKnown: true, weather: 'Snowfall', maxAltitude: 4884, objectiveDone: true },
    });
    spawnBeast(s.rng, r, 'marmot', 12, 16);
    s.phase = 'won';
    s.outcome = { won: true, cause: s.pass.quest.done, score: 5847 };
    logLines(s, [
      [s.pass.quest.done, 'quest'],
      ['You came back down through the changed pass, alive.', 'good'],
    ]);
  }
  planIntents(s);
  return s;
}
