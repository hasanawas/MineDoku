// Which treasures are buried in a mine.
//
// Ten treasures, ranked from common to rare. A new player starts with six and
// the rest unlock deeper in the mine, each one arriving with a rock layer.
// Every vein hides one treasure, drawn by rarity weight, so common ones turn up
// most and the rare ones stay special. On the level a treasure unlocks it is
// always in the mine, so the player meets it straight away.
//
// Mythical treasures unlock at level milestones and then keep turning up, whole
// or as fragments (never more than one per mine). Finding a whole one, or the
// fifth fragment, pays gold and diamonds. The level it unlocks always has it.
//
// The dynamite is not a treasure: it is lit when the mine is cleared.

// Each treasure has its own colour (a ruby is a bright charm red), used for the
// soft halo behind it on the board and in the Treasure Book.
export const TREASURES = [
  { id: 'silver', name: 'Silver', color: '#9DB9E0', rarity: 'Common', unlock: 1, weight: 26 },
  { id: 'gold', name: 'Gold', color: '#F5B82E', rarity: 'Common', unlock: 1, weight: 22 },
  { id: 'garnet', name: 'Garnet', color: '#A3195B', rarity: 'Common', unlock: 1, weight: 18 },
  { id: 'topaz', name: 'Topaz', color: '#FF8A1E', rarity: 'Uncommon', unlock: 1, weight: 15 },
  { id: 'fossil', name: 'Fossil', color: '#C98A4B', rarity: 'Uncommon', unlock: 1, weight: 12 },
  { id: 'platinum', name: 'Platinum', color: '#B9A6F5', rarity: 'Uncommon', unlock: 1, weight: 10 },
  { id: 'emerald', name: 'Emerald', color: '#14C46A', rarity: 'Rare', unlock: 9, weight: 8 },
  { id: 'sapphire', name: 'Sapphire', color: '#2E6BFF', rarity: 'Rare', unlock: 21, weight: 6 },
  { id: 'ruby', name: 'Ruby', color: '#E8173A', rarity: 'Epic', unlock: 31, weight: 4.5 },
  { id: 'diamond', name: 'Diamond', color: '#BDEBFF', rarity: 'Legendary', unlock: 41, weight: 3 },
];

export const MYTHICALS = [
  { id: 'ancient-chest', name: 'Ancient Treasure Chest', color: '#D08A3A', rarity: 'Mythical', unlock: 50, pay: { gold: 300, diamonds: 5 } },
  { id: 'pharaoh-mask', name: 'Golden Pharaoh Mask', color: '#F2C23A', rarity: 'Mythical', unlock: 75, pay: { gold: 400, diamonds: 8 } },
  { id: 'dragon-egg', name: 'Dragon Egg', color: '#D9542E', rarity: 'Mythical', unlock: 100, pay: { gold: 500, diamonds: 10 } },
  { id: 'mountain-crown', name: 'Crown of the Mountain King', color: '#FFD447', rarity: 'Mythical', unlock: 150, pay: { gold: 750, diamonds: 15 } },
];

// Mythicals keep turning up once unlocked, but rarely (Hasan 2026-12-15:
// "once in a blue moon", they felt like free gold and diamonds): about one
// mine in 25 holds a fragment (five fragments complete a Mythical), and about
// one mine in 150 holds a whole one, a jackpot. Each week one unlocked
// Mythical is "in season": its fragments drop more often.
export const FRAGMENT_EVERY = 25;
export const WHOLE_EVERY = 150;
export const FRAGMENTS_TO_COMPLETE = 5;
// Every vein of a mine hides a different treasure, so each vein's colour can
// name its treasure. (Only if a mine had more veins than unlocked treasures
// would one repeat; the level schedule never does that.)
export const MAX_SAME = 1;

// Each treasure's vein colour, as an index into the pastel palette
// (VEIN_COLOURS in ui/items.js): Emerald green, Ruby red, Sapphire blue...
// Every Mythical, whole or a fragment, sits in an orchid vein.
const PALETTE = ['butter', 'slate', 'peach', 'mint', 'lavender', 'sand', 'rose', 'sky', 'red', 'ice', 'orchid'];
const VEIN_NAME = { gold: 'butter', silver: 'slate', topaz: 'peach', emerald: 'mint', platinum: 'lavender', fossil: 'sand', garnet: 'rose', sapphire: 'sky', ruby: 'red', diamond: 'ice' };
export const veinColourOf = (id) => PALETTE.indexOf(mythicalOf(id) ? 'orchid' : VEIN_NAME[id] || 'sand');

export const TREASURE_IDS = TREASURES.map((t) => t.id);
export const MYTHICAL_IDS = MYTHICALS.map((t) => t.id);
export const fragmentId = (id) => `${id}-piece`;
export const FRAGMENT_IDS = MYTHICAL_IDS.map(fragmentId);
export const TREASURE_BY_ID = Object.fromEntries([...TREASURES, ...MYTHICALS].map((t) => [t.id, t]));
for (const m of MYTHICALS) TREASURE_BY_ID[fragmentId(m.id)] = { id: fragmentId(m.id), of: m.id, color: m.color, name: `${m.name} fragment`, rarity: 'Mythical', unlock: m.unlock };

export const isMythical = (id) => MYTHICAL_IDS.includes(id);
export const isFragment = (id) => FRAGMENT_IDS.includes(id);
// The Mythical a fragment belongs to (or the id itself for a whole one).
export const mythicalOf = (id) => (isFragment(id) ? TREASURE_BY_ID[id].of : isMythical(id) ? id : null);
// Rare enough for the bigger sound and cheer.
export const isRare = (id) => !!mythicalOf(id) || ['Rare', 'Epic', 'Legendary'].includes(TREASURE_BY_ID[id]?.rarity);

export const unlockedTreasures = (level) => TREASURES.filter((t) => t.unlock <= level);
export const unlockedMythicals = (level) => MYTHICALS.filter((t) => t.unlock <= level);
// The next Mythical still to unlock after this level, if any.
export const nextMythical = (level) => MYTHICALS.find((t) => t.unlock > level) || null;

// The treasure or Mythical that unlocks exactly at this level, if any.
export function newAt(level) {
  return MYTHICALS.find((t) => t.unlock === level) || TREASURES.find((t) => t.unlock === level && level > 1) || null;
}

// The Mythical in season this week (weeks counted from a Monday), among the
// ones this player has unlocked.
export function seasonMythical(level, date = new Date()) {
  const open = unlockedMythicals(level);
  if (!open.length) return null;
  const week = Math.floor((Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000 - 4) / 7);
  return open[week % open.length].id;
}

// Which Mythical (whole or a fragment), if any, is buried in this mine.
export function mythicalFor(level, rng, { season = null } = {}) {
  const open = unlockedMythicals(level);
  if (!open.length) return null;
  const fresh = open.find((t) => t.unlock === level);
  if (fresh) return fresh.id;
  const roll = rng.next();
  // The newest Mythicals are the rarest; the one in season counts double.
  const pick = () => {
    const w = open.map((t, i) => (1 / (i + 1)) * (t.id === season ? 2 : 1));
    let r = rng.next() * w.reduce((a, b) => a + b, 0);
    for (let i = 0; i < open.length; i++) if ((r -= w[i]) < 0) return open[i].id;
    return open[0].id;
  };
  if (roll < 1 / WHOLE_EVERY) return pick();
  const fragChance = (1 / FRAGMENT_EVERY) * (season ? 1.5 : 1);
  if (roll < 1 / WHOLE_EVERY + fragChance) return fragmentId(pick());
  return null;
}

// Lucky lamp: turns one not-yet-found vein's treasure into a fragment (the one
// in season if there is one). Returns the vein changed, or -1.
export function lightLamp(veinItems, foundVeins, level, rng, season = null) {
  if (veinItems.some((id) => mythicalOf(id))) return -1;
  const open = unlockedMythicals(level);
  if (!open.length) return -1;
  const free = veinItems.map((_, v) => v).filter((v) => !foundVeins.has(v));
  if (!free.length) return -1;
  const v = free[Math.floor(rng.next() * free.length)];
  const id = season && open.some((t) => t.id === season) ? season : open[Math.floor(rng.next() * open.length)].id;
  veinItems[v] = fragmentId(id);
  return v;
}

export function pickTreasures(size, rng, level = 1, { season = null } = {}) {
  const chosen = [];
  const mythical = mythicalFor(level, rng, { season });
  if (mythical) chosen.push(mythical);
  const fresh = TREASURES.find((t) => t.unlock === level && level > 1);
  if (fresh) chosen.push(fresh.id);
  const pool = unlockedTreasures(level);
  while (chosen.length < size) {
    const count = (t) => chosen.filter((id) => id === t.id).length;
    let open = pool.filter((t) => count(t) < MAX_SAME);
    if (!open.length) open = pool.filter((t) => count(t) < MAX_SAME + 1);
    const total = open.reduce((a, t) => a + t.weight, 0);
    let r = rng.next() * total;
    let pick = open[open.length - 1];
    for (const t of open) if ((r -= t.weight) < 0) { pick = t; break; }
    chosen.push(pick.id);
  }
  return chosen;
}
