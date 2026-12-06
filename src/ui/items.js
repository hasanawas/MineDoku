// The eight treasures and the pastel vein colours.
// Items are ordered from common to rare: small mines use the first few,
// deeper (bigger) mines add the rarer finds.

const svg = (body) =>
  `<svg viewBox="0 0 32 32" aria-hidden="true" focusable="false">${body}</svg>`;

export const ITEMS = [
  {
    id: 'gold',
    name: 'Gold',
    icon: svg(
      `<path d="M6 21 L10 12 L18 10 L25 14 L27 21 L20 25 L11 25 Z" fill="#F2C14E" stroke="#9A6B12" stroke-width="1.6" stroke-linejoin="round"/>
       <path d="M10 14 L17 12 L15 17 Z" fill="#FCE5A4"/>`
    ),
  },
  {
    id: 'silver',
    name: 'Silver',
    icon: svg(
      `<path d="M5 22 L9 13 H23 L27 22 Z" fill="#C9D1DA" stroke="#5E6B78" stroke-width="1.6" stroke-linejoin="round"/>
       <path d="M9 13 L11 17 H21 L23 13" fill="none" stroke="#5E6B78" stroke-width="1.2"/>
       <path d="M12 15 H18" stroke="#F4F7FA" stroke-width="1.6" stroke-linecap="round"/>`
    ),
  },
  {
    id: 'torch',
    name: 'Torch',
    icon: svg(
      `<path d="M14 15 H18 L17 28 H15 Z" fill="#B07A4A" stroke="#6B4423" stroke-width="1.4" stroke-linejoin="round"/>
       <path d="M16 3 C20 8 21 11 19 14 C18 15.5 14 15.5 13 14 C11 11 13 8 16 3 Z" fill="#F59E5B" stroke="#B4532A" stroke-width="1.4" stroke-linejoin="round"/>
       <path d="M16 8 C17.5 10.5 17.5 12 16 13.5 C14.5 12 14.5 10.5 16 8 Z" fill="#FDE68A"/>`
    ),
  },
  {
    id: 'pickaxe',
    name: 'Pickaxe',
    icon: svg(
      `<path d="M9 27 L21 11" stroke="#8B5A2B" stroke-width="3" stroke-linecap="round"/>
       <path d="M6 9 C12 3 22 3 28 10 C22 7.5 15 7.5 9 11 Z" fill="#9AA5B1" stroke="#4B5563" stroke-width="1.5" stroke-linejoin="round"/>`
    ),
  },
  {
    id: 'crystal',
    name: 'Crystal',
    icon: svg(
      `<path d="M13 27 L10 13 L14 5 L18 13 L17 27 Z" fill="#C4B5FD" stroke="#6D4FC2" stroke-width="1.4" stroke-linejoin="round"/>
       <path d="M17 27 L19 16 L23 11 L26 17 L23 27 Z" fill="#DDD6FE" stroke="#6D4FC2" stroke-width="1.4" stroke-linejoin="round"/>
       <path d="M8 27 L6 19 L9 16 L12 21 L12 27 Z" fill="#A78BFA" stroke="#6D4FC2" stroke-width="1.4" stroke-linejoin="round"/>
       <path d="M14 7 V25" stroke="#F5F3FF" stroke-width="1.1"/>`
    ),
  },
  {
    id: 'fossil',
    name: 'Fossil',
    icon: svg(
      `<circle cx="16" cy="16" r="11" fill="#EAD9BF" stroke="#8C6A43" stroke-width="1.6"/>
       <path d="M16 16 m0 -2 a2 2 0 1 1 -2 2 a4 4 0 0 1 4 -4 a6 6 0 0 1 6 6 a8 8 0 0 1 -8 8 a9.5 9.5 0 0 1 -9.5 -9.5" fill="none" stroke="#8C6A43" stroke-width="1.5" stroke-linecap="round"/>`
    ),
  },
  {
    id: 'ruby',
    name: 'Ruby',
    icon: svg(
      `<path d="M16 28 L4 13 L9 6 H23 L28 13 Z" fill="#F0607A" stroke="#9B1C3A" stroke-width="1.6" stroke-linejoin="round"/>
       <path d="M4 13 H28 M9 6 L12 13 L16 28 L20 13 L23 6 M12 13 L16 6 L20 13" fill="none" stroke="#9B1C3A" stroke-width="1.1" stroke-linejoin="round"/>
       <path d="M12 13 L16 6 L20 13 Z" fill="#FBA3B4"/>`
    ),
  },
  {
    id: 'diamond',
    name: 'Diamond',
    icon: svg(
      `<path d="M16 28 L3 12 L9 5 H23 L29 12 Z" fill="#BFE8F7" stroke="#2C7DA0" stroke-width="1.6" stroke-linejoin="round"/>
       <path d="M3 12 H29 M9 5 L12 12 L16 28 L20 12 L23 5 M12 12 L16 5 L20 12" fill="none" stroke="#2C7DA0" stroke-width="1.1" stroke-linejoin="round"/>
       <path d="M12 12 L16 5 L20 12 Z" fill="#F0FAFE"/>`
    ),
  },
];

// Pastel vein colours, one per vein. Borders also separate veins, so colour is
// never the only cue.
export const VEIN_COLOURS = [
  { fill: '#FFE3A3', name: 'butter' },
  { fill: '#D8DEE6', name: 'slate' },
  { fill: '#FFCFB5', name: 'peach' },
  { fill: '#CDEBD3', name: 'mint' },
  { fill: '#DCD2F7', name: 'lavender' },
  { fill: '#EADCC4', name: 'sand' },
  { fill: '#F9C9D4', name: 'rose' },
  { fill: '#C6E6F5', name: 'sky' },
];

export const RUBBLE_ICON = svg(
  `<circle cx="11" cy="19" r="4" fill="currentColor"/><circle cx="19" cy="20" r="3.2" fill="currentColor"/><circle cx="15.5" cy="13.5" r="2.6" fill="currentColor"/>`
);
