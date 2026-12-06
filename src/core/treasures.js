// Which treasures are buried in a mine.
// Dynamite is in every mine. Each bigger grid adds a rarer find, which is
// always present at that size: Fossil (6x6), Ruby (7x7), Diamond (8x8).
// The other spots are filled with common finds, picked per level.

export const TREASURE_IDS = ['dynamite', 'gold', 'silver', 'torch', 'pickaxe', 'crystal', 'fossil', 'ruby', 'diamond'];
export const ALWAYS = 'dynamite';
export const COMMON = ['gold', 'silver', 'torch', 'pickaxe', 'crystal'];
export const RARE_BY_SIZE = { 6: 'fossil', 7: 'ruby', 8: 'diamond' };

export function pickTreasures(size, rng) {
  const chosen = [ALWAYS];
  if (RARE_BY_SIZE[size]) chosen.push(RARE_BY_SIZE[size]);
  const others = [...COMMON];
  for (const [s, id] of Object.entries(RARE_BY_SIZE)) if (Number(s) < size) others.push(id);
  for (const id of rng.shuffle(others)) {
    if (chosen.length >= size) break;
    chosen.push(id);
  }
  return chosen;
}
