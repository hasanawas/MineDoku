// The treasures and the pastel vein colours.
// Which treasures go in which mine is decided in src/core/treasures.js.

const svg = (body) =>
  `<svg viewBox="0 0 32 32" aria-hidden="true" focusable="false">${body}</svg>`;

export const ITEMS = [
  {
    id: 'dynamite',
    name: 'Dynamite',
    icon: svg(
      `<rect x="7" y="12" width="6" height="15" rx="1.5" fill="#E4573D" stroke="#8E2A1A" stroke-width="1.4"/>
       <rect x="13" y="12" width="6" height="15" rx="1.5" fill="#EF6A4F" stroke="#8E2A1A" stroke-width="1.4"/>
       <rect x="19" y="12" width="6" height="15" rx="1.5" fill="#E4573D" stroke="#8E2A1A" stroke-width="1.4"/>
       <path d="M6 18 H26" stroke="#3B2F2A" stroke-width="2"/>
       <path d="M16 12 C16 8 19 8 21 5" fill="none" stroke="#5B4A40" stroke-width="1.4" stroke-linecap="round"/>
       <path d="M21 5 L23 2.5 M21 5 L24 5.5 M21 5 L22.5 7.5 M21 5 L19 3" stroke="#F59E0B" stroke-width="1.4" stroke-linecap="round"/>`
    ),
  },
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

// Pastel vein colours, one per vein. Tiles are separate, so these are picked to
// stay easy to tell apart side by side.
export const VEIN_COLOURS = [
  { fill: '#FFDB7A', name: 'butter' },
  { fill: '#C5CEDA', name: 'slate' },
  { fill: '#FFBE98', name: 'peach' },
  { fill: '#B6E3BF', name: 'mint' },
  { fill: '#CDBEF5', name: 'lavender' },
  { fill: '#E2CBA4', name: 'sand' },
  { fill: '#F6ABC0', name: 'rose' },
  { fill: '#A8D8F0', name: 'sky' },
];

export const RUBBLE_ICON = svg(
  `<path d="M9 9 L23 23 M23 9 L9 23" stroke="currentColor" stroke-width="3.6" stroke-linecap="round"/>`
);

export const COMPASS_ICON = svg(
  `<circle cx="16" cy="16" r="12" fill="#FFF4D6" stroke="#9A6B12" stroke-width="2"/>
   <circle cx="16" cy="16" r="9" fill="none" stroke="#E8C77A" stroke-width="1"/>
   <path d="M16 7 L19 16 L16 25 L13 16 Z" fill="#E4573D"/>
   <path d="M16 16 L19 16 L16 25 L13 16 Z" fill="#8A9BAA"/>
   <circle cx="16" cy="16" r="1.6" fill="#3B2F2A"/>`
);

export const MAP_ICON = svg(
  `<path d="M4 8 L11 5 L21 8 L28 5 V24 L21 27 L11 24 L4 27 Z" fill="#F3E2BD" stroke="#8C6A43" stroke-width="1.6" stroke-linejoin="round"/>
   <path d="M11 5 V24 M21 8 V27" stroke="#C9AE7C" stroke-width="1.2"/>
   <path d="M7 20 C10 18 12 21 15 17" fill="none" stroke="#8C6A43" stroke-width="1.3" stroke-dasharray="2 2" stroke-linecap="round"/>
   <path d="M17 12 L21 16 M21 12 L17 16" stroke="#E4573D" stroke-width="2.2" stroke-linecap="round"/>`
);

export const CHEST_ICON = svg(
  `<path d="M5 14 C5 8 9 6 16 6 C23 6 27 8 27 14 Z" fill="#D9925B" stroke="#7A4A26" stroke-width="1.6" stroke-linejoin="round"/>
   <rect x="5" y="14" width="22" height="12" rx="2" fill="#C47A43" stroke="#7A4A26" stroke-width="1.6"/>
   <rect x="14" y="12" width="4" height="6" rx="1" fill="#F2C14E" stroke="#7A4A26" stroke-width="1.2"/>`
);

export const ITEM_BY_ID = Object.fromEntries(ITEMS.map((item) => [item.id, item]));

export const CART_ICON = svg(
  `<path d="M3 11 H29 L25 23 H7 Z" fill="#8A9BAA" stroke="#3F4A55" stroke-width="1.6" stroke-linejoin="round"/>
   <path d="M6 9 C8 5 12 6 13 9 C14 5 19 4 21 9 C23 6 26 7 26 11 H6 Z" fill="#F2C14E" stroke="#9A6B12" stroke-width="1.2"/>
   <path d="M11 11 L14 6 L17 11 Z" fill="#A8D8F0" stroke="#2C7DA0" stroke-width="1"/>
   <circle cx="10" cy="25" r="3" fill="#3B2F2A"/><circle cx="22" cy="25" r="3" fill="#3B2F2A"/>
   <circle cx="10" cy="25" r="1" fill="#C5CEDA"/><circle cx="22" cy="25" r="1" fill="#C5CEDA"/>`
);
