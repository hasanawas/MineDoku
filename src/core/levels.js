// Level plan: four mining areas, six levels each. Each entry says the grid size
// and which deduction tiers the level is allowed to need (see solver.js).
export const AREAS = [
  { id: 'quarry', name: 'Sunny Quarry', blurb: 'Learn the ropes on small, open digs.' },
  { id: 'caverns', name: 'Crystal Caverns', blurb: 'Bigger grids. Look for veins stuck in one line.' },
  { id: 'depths', name: 'Fossil Depths', blurb: 'Test a spot before you trust it.' },
  { id: 'core', name: 'Diamond Core', blurb: 'Squeeze several veins at once.' },
];

export const LEVEL_PLAN = [
  // Sunny Quarry
  { area: 'quarry', size: 5, minTier: 1, maxTier: 1 },
  { area: 'quarry', size: 5, minTier: 1, maxTier: 2 },
  { area: 'quarry', size: 5, minTier: 2, maxTier: 2 },
  { area: 'quarry', size: 6, minTier: 1, maxTier: 2 },
  { area: 'quarry', size: 6, minTier: 2, maxTier: 2 },
  { area: 'quarry', size: 6, minTier: 2, maxTier: 2 },
  // Crystal Caverns
  { area: 'caverns', size: 6, minTier: 3, maxTier: 3 },
  { area: 'caverns', size: 7, minTier: 2, maxTier: 2 },
  { area: 'caverns', size: 7, minTier: 2, maxTier: 3 },
  { area: 'caverns', size: 7, minTier: 3, maxTier: 3 },
  { area: 'caverns', size: 7, minTier: 3, maxTier: 3 },
  { area: 'caverns', size: 7, minTier: 3, maxTier: 3 },
  // Fossil Depths
  { area: 'depths', size: 8, minTier: 2, maxTier: 3 },
  { area: 'depths', size: 8, minTier: 3, maxTier: 3 },
  { area: 'depths', size: 7, minTier: 4, maxTier: 4 },
  { area: 'depths', size: 8, minTier: 3, maxTier: 3 },
  { area: 'depths', size: 7, minTier: 4, maxTier: 4 },
  { area: 'depths', size: 8, minTier: 3, maxTier: 4 },
  // Diamond Core
  { area: 'core', size: 8, minTier: 4, maxTier: 4 },
  { area: 'core', size: 8, minTier: 4, maxTier: 4 },
  { area: 'core', size: 8, minTier: 4, maxTier: 4 },
  { area: 'core', size: 8, minTier: 4, maxTier: 4 },
  { area: 'core', size: 8, minTier: 4, maxTier: 4 },
  { area: 'core', size: 8, minTier: 4, maxTier: 4 },
];
