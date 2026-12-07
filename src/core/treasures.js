// Which treasures are buried in a mine.
//
// Ten treasures, ranked from common to rare. A new player starts with six and
// the rest unlock deeper in the mine, each one arriving with a rock layer.
// Every vein hides one treasure, drawn by rarity weight, so common ones turn up
// most and the rare ones stay special. On the level a treasure unlocks it is
// always in the mine, so the player meets it straight away.
//
// Mythical treasures unlock at level milestones. Once unlocked, about one mine
// in eight holds one (never more than one), and finding it pays gold and
// diamonds. The level it unlocks always has it.
//
// The dynamite is not a treasure: it is lit when the mine is cleared.

export const TREASURES = [
  { id: 'silver', name: 'Silver', rarity: 'Common', unlock: 1, weight: 26 },
  { id: 'gold', name: 'Gold', rarity: 'Common', unlock: 1, weight: 22 },
  { id: 'garnet', name: 'Garnet', rarity: 'Common', unlock: 1, weight: 18 },
  { id: 'topaz', name: 'Topaz', rarity: 'Uncommon', unlock: 1, weight: 15 },
  { id: 'fossil', name: 'Fossil', rarity: 'Uncommon', unlock: 1, weight: 12 },
  { id: 'platinum', name: 'Platinum', rarity: 'Uncommon', unlock: 1, weight: 10 },
  { id: 'emerald', name: 'Emerald', rarity: 'Rare', unlock: 9, weight: 8 },
  { id: 'sapphire', name: 'Sapphire', rarity: 'Rare', unlock: 21, weight: 6 },
  { id: 'ruby', name: 'Ruby', rarity: 'Epic', unlock: 31, weight: 4.5 },
  { id: 'diamond', name: 'Diamond', rarity: 'Legendary', unlock: 41, weight: 3 },
];

export const MYTHICALS = [
  { id: 'ancient-chest', name: 'Ancient Treasure Chest', rarity: 'Mythical', unlock: 50, pay: { gold: 300, diamonds: 5 } },
  { id: 'pharaoh-mask', name: 'Golden Pharaoh Mask', rarity: 'Mythical', unlock: 75, pay: { gold: 400, diamonds: 8 } },
  { id: 'dragon-egg', name: 'Dragon Egg', rarity: 'Mythical', unlock: 100, pay: { gold: 500, diamonds: 10 } },
  { id: 'mountain-crown', name: 'Crown of the Mountain King', rarity: 'Mythical', unlock: 150, pay: { gold: 750, diamonds: 15 } },
];

// About one mine in this many holds a Mythical once one is unlocked.
export const MYTHICAL_EVERY = 8;
// No treasure fills more than this many veins of one mine.
export const MAX_SAME = 2;

export const TREASURE_IDS = TREASURES.map((t) => t.id);
export const MYTHICAL_IDS = MYTHICALS.map((t) => t.id);
export const TREASURE_BY_ID = Object.fromEntries([...TREASURES, ...MYTHICALS].map((t) => [t.id, t]));

export const isMythical = (id) => MYTHICAL_IDS.includes(id);
// Rare enough for the bigger sound and cheer.
export const isRare = (id) => isMythical(id) || ['Rare', 'Epic', 'Legendary'].includes(TREASURE_BY_ID[id]?.rarity);

export const unlockedTreasures = (level) => TREASURES.filter((t) => t.unlock <= level);
export const unlockedMythicals = (level) => MYTHICALS.filter((t) => t.unlock <= level);

// The treasure or Mythical that unlocks exactly at this level, if any.
export function newAt(level) {
  return MYTHICALS.find((t) => t.unlock === level) || TREASURES.find((t) => t.unlock === level && level > 1) || null;
}

// Which Mythical (if any) is buried in this mine.
export function mythicalFor(level, rng) {
  const open = unlockedMythicals(level);
  if (!open.length) return null;
  const fresh = open.find((t) => t.unlock === level);
  if (fresh) return fresh.id;
  if (rng.next() >= 1 / MYTHICAL_EVERY) return null;
  // The newest Mythicals are the rarest, like the normal treasures.
  const w = open.map((_, i) => 1 / (i + 1));
  let r = rng.next() * w.reduce((a, b) => a + b, 0);
  for (let i = 0; i < open.length; i++) if ((r -= w[i]) < 0) return open[i].id;
  return open[0].id;
}

export function pickTreasures(size, rng, level = 1) {
  const chosen = [];
  const mythical = mythicalFor(level, rng);
  if (mythical) chosen.push(mythical);
  const fresh = TREASURES.find((t) => t.unlock === level && level > 1);
  if (fresh) chosen.push(fresh.id);
  const pool = unlockedTreasures(level);
  while (chosen.length < size) {
    const open = pool.filter((t) => chosen.filter((id) => id === t.id).length < MAX_SAME);
    const total = open.reduce((a, t) => a + t.weight, 0);
    let r = rng.next() * total;
    let pick = open[open.length - 1];
    for (const t of open) if ((r -= t.weight) < 0) { pick = t; break; }
    chosen.push(pick.id);
  }
  return chosen;
}
