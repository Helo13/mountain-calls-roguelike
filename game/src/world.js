// world.js — generates the seeded pass: nine connected regions, each a
// 46x27 ASCII map with a carved west-east path, biome terrain, gear placed
// before the danger it answers, beasts, loot, and the quest's true clue.

import { MAP_W, MAP_H, REGIONS, GEAR, BEASTS, QUESTS } from './config.js';
import { makeRng } from './random.js';

export const idx = (x, y) => y * MAP_W + x;
export const inMap = (x, y) => x >= 0 && y >= 0 && x < MAP_W && y < MAP_H;
export const SOLID = new Set(['#', '^', 'T', '~']);
export const tileAt = (region, x, y) => (inMap(x, y) ? region.tiles[idx(x, y)] : '#');

export function passable(region, x, y, gear = new Set()) {
  const t = tileAt(region, x, y);
  if (SOLID.has(t)) return false;
  if (t === '/' && !gear.has('rope')) return false; // cliff face needs rope
  return true;
}

function blankRegion(rng, def, n) {
  const tiles = new Array(MAP_W * MAP_H).fill(def.ground);
  for (let x = 0; x < MAP_W; x++) { tiles[idx(x, 0)] = '#'; tiles[idx(x, MAP_H - 1)] = '#'; }
  for (let y = 0; y < MAP_H; y++) { tiles[idx(0, y)] = '#'; tiles[idx(MAP_W - 1, y)] = '#'; }
  // Rock and tree blobs, kept off the middle band so the path can wind.
  const blobs = 26 + n * 2;
  for (let i = 0; i < blobs; i++) {
    const bx = rng.range(2, MAP_W - 3), by = rng.range(2, MAP_H - 3);
    const glyph = def.biome === 'forest' && rng.chance(0.6) ? 'T' : rng.chance(0.5) ? '^' : '#';
    const size = rng.range(1, 5);
    for (let j = 0; j < size; j++) {
      const x = bx + rng.range(-1, 1), y = by + rng.range(-1, 1);
      if (x > 1 && x < MAP_W - 2 && y > 1 && y < MAP_H - 2) tiles[idx(x, y)] = glyph;
    }
  }
  // Biome scatter over the ground.
  for (let i = 0; i < MAP_W * MAP_H; i++) {
    if (tiles[i] === def.ground && rng.chance(0.34)) {
      tiles[i] = def.scatter[rng.int(def.scatter.length)];
    }
  }
  // A stream to ford in the low regions, cliff faces on the ridge.
  if (n <= 2) {
    let y = rng.range(4, MAP_H - 5);
    for (let x = 8; x < MAP_W - 8; x++) {
      if (rng.chance(0.3)) y = Math.max(2, Math.min(MAP_H - 3, y + rng.range(-1, 1)));
      if (!SOLID.has(tiles[idx(x, y)])) tiles[idx(x, y)] = '~';
    }
  }
  if (n === 5 || n === 6) {
    for (let i = 0; i < 26; i++) {
      const x = rng.range(6, MAP_W - 7), y = rng.range(3, MAP_H - 4);
      if (!SOLID.has(tiles[idx(x, y)])) tiles[idx(x, y)] = '/';
    }
  }
  // Carve the winding pass path, west gate to east gate. It always exists:
  // the climb is about danger, never about a sealed map.
  let y = Math.floor(MAP_H / 2) + rng.range(-3, 3);
  const path = [];
  for (let x = 1; x < MAP_W - 1; x++) {
    if (rng.chance(0.42)) y = Math.max(3, Math.min(MAP_H - 4, y + rng.range(-1, 1)));
    for (let dy = -1; dy <= 1; dy++) {
      const t = tiles[idx(x, y + dy)];
      if (SOLID.has(t) || t === '~' || t === '/') tiles[idx(x, y + dy)] = def.ground === '=' ? '=' : '.';
    }
    path.push({ x, y });
  }
  const west = { x: 1, y: path[0].y };
  const east = { x: MAP_W - 2, y: path[path.length - 1].y };
  tiles[idx(west.x, west.y)] = '<';
  tiles[idx(east.x, east.y)] = '>';
  return {
    n, def, tiles, path, west, east,
    explored: new Array(MAP_W * MAP_H).fill(false),
    beasts: [], items: [], changed: false, visited: false,
  };
}

function freeSpot(rng, region, taken, minX = 3, maxX = MAP_W - 4) {
  for (let tries = 0; tries < 300; tries++) {
    const x = rng.range(minX, maxX), y = rng.range(2, MAP_H - 3);
    const t = tileAt(region, x, y);
    if (SOLID.has(t) || t === '<' || t === '>' || t === '/' || t === '~') continue;
    const key = x + ',' + y;
    if (taken.has(key)) continue;
    taken.add(key);
    return { x, y };
  }
  return { x: 3, y: 3 };
}

export function spawnBeast(rng, region, kind, x, y) {
  const def = BEASTS[kind];
  const hp = def.hp + region.n * 2;
  const beast = {
    kind, glyph: def.glyph, name: def.name, x, y, hp, maxHp: hp,
    atk: def.atk + Math.floor(region.n / 3), def: def.def, xp: def.xp,
    move: def.move, color: def.color, intent: 'wander', telegraph: [], stunned: 0,
  };
  region.beasts.push(beast);
  return beast;
}

export function generatePass(seed) {
  const rng = makeRng(seed);
  const quest = QUESTS[seed % QUESTS.length];
  const regions = REGIONS.map((def, n) => blankRegion(rng, def, n));

  regions.forEach((region, n) => {
    const taken = new Set([region.west.x + ',' + region.west.y, region.east.x + ',' + region.east.y]);
    // Gear lies one region before the danger it gates.
    for (const gear of GEAR.filter((g) => g.region === n)) {
      const spot = freeSpot(rng, region, taken, 14);
      region.items.push({ kind: 'gear', id: gear.id, name: gear.name, glyph: gear.glyph, ...spot });
    }
    // Consumables and treasure.
    const loot = [
      { kind: 'flask', name: 'Healing Flask', glyph: '!' },
      { kind: 'ration', name: 'Trail Ration', glyph: '%' },
      { kind: 'stones', name: 'Sling Stones x3', glyph: 'o' },
      { kind: 'gold', name: 'Old Coins', glyph: '$' },
    ];
    for (let i = 0; i < 4; i++) {
      const item = loot[rng.int(loot.length)];
      region.items.push({ ...item, ...freeSpot(rng, region, taken) });
    }
    // A campfire in most regions: rest, heal, and a landmark to navigate by.
    if (n !== 4 && n !== 8) {
      const spot = freeSpot(rng, region, taken, 8, MAP_W - 9);
      region.tiles[idx(spot.x, spot.y)] = 'F';
      region.campfire = spot;
    }
    // Beasts thicken with altitude.
    const count = 4 + n;
    for (let i = 0; i < count; i++) {
      const spot = freeSpot(rng, region, taken, 10);
      spawnBeast(rng, region, rng.pick(region.def.beasts), spot.x, spot.y);
    }
  });

  // The clue cairn stands in Region 2 and tells the truth, always.
  const cairnRegion = regions[1];
  const cairnSpot = { x: 12, y: cairnRegion.path[11].y - 2 };
  cairnRegion.tiles[idx(cairnSpot.x, cairnSpot.y)] = 'i';
  cairnRegion.cairn = cairnSpot;

  // The home shrine in Region 1: start here, and victory is returning here.
  const home = regions[0];
  const shrine = { x: 4, y: home.path[3].y - 2 };
  home.tiles[idx(shrine.x, shrine.y)] = 'H';
  home.shrine = shrine;

  // Quest furniture, placed for real so the clue can name it honestly.
  const summit = regions[8];
  if (quest.id === 'relic') {
    summit.items.push({ kind: 'relic', name: 'Star Relic', glyph: '*', x: MAP_W - 6, y: summit.path[MAP_W - 7].y });
    spawnBeast(rng, summit, 'wraith', MAP_W - 8, summit.path[MAP_W - 7].y - 2);
    spawnBeast(rng, summit, 'wraith', MAP_W - 8, summit.path[MAP_W - 7].y + 2);
  } else if (quest.id === 'curse') {
    for (const n of [6, 7, 8]) {
      const region = regions[n];
      const spot = { x: MAP_W - 7, y: region.path[MAP_W - 8].y - 2 };
      region.items.push({ kind: 'curse', name: 'Curse Stone', glyph: 'X', ...spot });
    }
  } else {
    spawnBeast(rng, summit, 'beast', MAP_W - 7, summit.path[MAP_W - 8].y);
  }

  const clueByQuest = {
    relic: 'TRUE CLUE: The Star Relic rests on Summit Crown (Region 9), guarded by 2 Echo Wraiths. Crampons lie in Shale Steps (Region 3), before the ice.',
    curse: 'TRUE CLUE: Curse stones stand in Regions 7, 8 and 9, each near the east pass. A Sun Charm in Region 8 stops wraith drain.',
    beast: 'TRUE CLUE: The Summit Beast lairs on Region 9 and slams the tiles around it. An Ice Axe in Region 7 will be needed; bring flasks.',
  };

  return { seed, quest, clue: clueByQuest[quest.id], regions, rng };
}

// The return journey: once the quest objective is done, the storm breaks
// and every region the player re-enters has changed — avalanche rubble on
// the old path, storm hounds, and the weather turned hostile.
export function changePassForReturn(pass) {
  const rng = pass.rng;
  for (const region of pass.regions) {
    if (region.changed) continue;
    region.changed = true;
    // Rubble falls across the carved path, but never seals it: one gap stays.
    const rubbleX = rng.range(14, MAP_W - 15);
    const gapY = rng.range(4, MAP_H - 5);
    for (let y = 2; y < MAP_H - 2; y++) {
      if (Math.abs(y - gapY) <= 1) continue;
      const t = tileAt(region, rubbleX, y);
      if (t !== '<' && t !== '>' && t !== 'F' && t !== 'H' && t !== 'i') {
        region.tiles[idx(rubbleX, y)] = 'R'; // avalanche rubble, climbable slowly
      }
    }
    region.rubbleX = rubbleX;
    const taken = new Set(region.beasts.map((b) => b.x + ',' + b.y));
    for (let i = 0; i < 3; i++) {
      const spot = freeSpot(rng, region, taken, 8);
      spawnBeast(rng, region, 'hound', spot.x, spot.y);
    }
  }
}
