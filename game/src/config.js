// config.js — the mountain's fixed facts: nine regions, gear, beasts, quests.
// Everything the seed can vary is generated in world.js from these tables.

export const MAP_W = 46;
export const MAP_H = 27;

// Nine connected regions, climbed west to east, then walked back down.
// `gate` names the danger that gear found earlier in the pass answers.
export const REGIONS = [
  { name: 'Pinefoot Trail',      alt: 1850, temp: 4,   biome: 'forest', gate: 'the village shrine: start and home',
    ground: '.', scatter: 'TT..,,',  beasts: ['marmot', 'wolf'] },
  { name: 'Cairn Meadow',        alt: 2240, temp: 1,   biome: 'meadow', gate: 'the true clue cairn',
    ground: '.', scatter: ',,,..T',  beasts: ['wolf', 'goat'] },
  { name: 'Shale Steps',         alt: 2610, temp: -2,  biome: 'scree',  gate: 'loose scree: slow, loud',
    ground: ':', scatter: '::..^^',  beasts: ['goat', 'lynx'] },
  { name: 'Mirror Icefield',     alt: 3020, temp: -6,  biome: 'ice',    gate: 'ice: you slide without crampons',
    ground: '=', scatter: '====..',  beasts: ['lynx', 'sprite'] },
  { name: 'The Hollow Cave',     alt: 3380, temp: -4,  biome: 'cave',   gate: 'dark: sight 3 without a lantern',
    ground: '.', scatter: '..^^..',  beasts: ['bat', 'wraith'] },
  { name: 'Windknife Ridge',     alt: 3760, temp: -11, biome: 'ridge',  gate: 'cliffs and blizzard wind',
    ground: '.', scatter: '..^^**',  beasts: ['goat', 'eagle', 'bandit'] },
  { name: 'Thin-Air Terraces',   alt: 4150, temp: -14, biome: 'thin',   gate: 'thin air: stamina halves without a mask',
    ground: '*', scatter: '****..',  beasts: ['sprite', 'yeti'] },
  { name: 'Shrine of Echoes',    alt: 4520, temp: -17, biome: 'shrine', gate: 'wraiths guard the old stones',
    ground: '*', scatter: '**..^^',  beasts: ['wraith', 'yeti'] },
  { name: 'Summit Crown',        alt: 4884, temp: -21, biome: 'summit', gate: 'the quest ends here; the storm begins',
    ground: '*', scatter: '****^^',  beasts: ['yeti', 'wraith', 'eagle'] },
];

// Gear found in the pass gates danger further up. `region` is where it lies.
export const GEAR = [
  { id: 'cloak',    name: 'Warm Cloak',     glyph: 'C', region: 1, effect: 'blizzard cold cannot bite you' },
  { id: 'crampons', name: 'Crampons',       glyph: 'k', region: 2, effect: 'ice no longer slides you' },
  { id: 'lantern',  name: 'Storm Lantern',  glyph: 'L', region: 3, effect: 'sight 9 in cave and blizzard' },
  { id: 'rope',     name: 'Rope & Pitons',  glyph: 'R', region: 4, effect: 'climb cliff tiles (/)' },
  { id: 'mask',     name: 'Oxygen Mask',    glyph: 'O', region: 5, effect: 'full stamina in thin air' },
  { id: 'axe',      name: 'Ice Axe',        glyph: 'A', region: 6, effect: '+3 damage, breaks ice walls' },
  { id: 'charm',    name: 'Sun Charm',      glyph: 'S', region: 7, effect: 'wraiths cannot drain you' },
  { id: 'boots',    name: 'Summit Boots',   glyph: 'B', region: 0, effect: 'deep snow and scree cost no extra' },
];

// Twelve beast kinds. `move` is the tactical problem each one poses:
// lunge and charge are telegraphed a turn ahead, spit needs line of sight,
// slam paints the tiles around it, drain eats stamina instead of health.
export const BEASTS = {
  marmot: { glyph: 'm', name: 'Marmot',        hp: 6,  atk: 2, def: 0, xp: 4,  move: 'wander', color: '#c9a86a' },
  wolf:   { glyph: 'w', name: 'Pass Wolf',     hp: 14, atk: 4, def: 0, xp: 10, move: 'lunge',  color: '#b8c4d4' },
  goat:   { glyph: 'g', name: 'Ridge Goat',    hp: 16, atk: 5, def: 1, xp: 12, move: 'charge', color: '#e8e2d0' },
  lynx:   { glyph: 'l', name: 'Snow Lynx',     hp: 12, atk: 5, def: 0, xp: 12, move: 'lunge',  color: '#e0b070' },
  bat:    { glyph: 'b', name: 'Cave Bat',      hp: 7,  atk: 3, def: 0, xp: 7,  move: 'flutter',color: '#9a8fc0' },
  sprite: { glyph: 's', name: 'Ice Sprite',    hp: 10, atk: 4, def: 0, xp: 14, move: 'spit',   color: '#8fd8f0' },
  eagle:  { glyph: 'e', name: 'Crag Eagle',    hp: 11, atk: 5, def: 0, xp: 14, move: 'lunge',  color: '#f0d080' },
  bandit: { glyph: 'p', name: 'Pass Bandit',   hp: 20, atk: 6, def: 1, xp: 20, move: 'spit',   color: '#d4786a' },
  wraith: { glyph: 'W', name: 'Echo Wraith',   hp: 18, atk: 5, def: 1, xp: 24, move: 'drain',  color: '#b0f0e0' },
  yeti:   { glyph: 'Y', name: 'Old Yeti',      hp: 34, atk: 8, def: 2, xp: 40, move: 'slam',   color: '#ffffff' },
  beast:  { glyph: 'D', name: 'The Summit Beast', hp: 70, atk: 10, def: 2, xp: 120, move: 'slam', color: '#ff7a5c' },
  hound:  { glyph: 'h', name: 'Storm Hound',   hp: 16, atk: 6, def: 0, xp: 16, move: 'lunge',  color: '#7ab8e8' },
};

// Exactly one quest per seed. All three end on Summit Crown and are only
// finished when the adventurer walks back down to the Pinefoot shrine.
export const QUESTS = [
  { id: 'relic', title: 'Recover the Star Relic',
    goal: 'Take the Star Relic from Summit Crown (Region 9) and carry it home.',
    done: 'The Star Relic is home. The pass keeps its light.' },
  { id: 'curse', title: 'Break the Mountain Curse',
    goal: 'Shatter the 3 curse stones (Regions 7, 8, 9), then walk home.',
    done: 'The curse is broken. Bells ring in Pinefoot again.' },
  { id: 'beast', title: 'Drive Out the Summit Beast',
    goal: 'Slay the Summit Beast on Region 9, then walk home alive.',
    done: 'The Beast is gone. The pass belongs to travellers again.' },
];

export const ABILITIES = [
  { key: '1', id: 'shove', name: 'Shove',       cost: 2, cd: 0, hint: 'push a beast 1 tile (hazards hurt it)' },
  { key: '2', id: 'brace', name: 'Brace',       cost: 1, cd: 2, hint: 'halve damage, counter for 4' },
  { key: '3', id: 'stone', name: 'Throw Stone', cost: 1, cd: 0, hint: 'ranged 5, uses a stone' },
  { key: '4', id: 'dash',  name: 'Dash',        cost: 3, cd: 3, hint: 'move 2 tiles, dodge telegraphs' },
  { key: '5', id: 'flask', name: 'Drink Flask', cost: 0, cd: 0, hint: 'heal 12 HP, uses a flask' },
];

export const WEATHERS = ['Clear', 'Wind', 'Snowfall', 'Blizzard'];
export const SCOPE_LINE = '9 regions · 3 quests · 12 beast kinds · 8 gear gates · telegraphed intents · changed return pass · permadeath';
export const CREDIT_LINE = 'Art: original ASCII glyphs & colour, drawn in code for this game — no asset pack, no library.';
