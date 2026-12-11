// Artwork: treasure specimens, tools and interface icons.
// Specimens are drawn like a mineral catalogue: one light source from the top
// left, facets in tones of a single hue, thin outlines in a darker shade of it.
// Which treasures go in which mine is decided in src/core/treasures.js.

const svg = (body, view = '0 0 32 32') =>
  `<svg viewBox="${view}" aria-hidden="true" focusable="false">${body}</svg>`;

const gemIcon = (light, mid, dark) =>
  svg(
    `<path d="M4 12.5 L9 6 H23 L28 12.5 L16 28 Z" fill="${mid}"/>
     <path d="M9 6 H23 L20 12.5 H12 Z" fill="${light}"/>
     <path d="M28 12.5 H20 L16 28 Z" fill="${dark}"/>
     <path d="M12 12.5 H20 L16 28 Z" fill="${light}" opacity=".55"/>`
  );
const coinIcon = (light, dark) =>
  svg(`<circle cx="16" cy="16" r="11" fill="${light}" stroke="${dark}" stroke-width="1.6"/><circle cx="16" cy="16" r="6.5" fill="none" stroke="${dark}" stroke-width="1"/>`);

export const ITEMS = [
  {
    id: 'dynamite',
    name: 'Dynamite',
    icon: svg(
      `<defs><linearGradient id="dy-s" x1="0" x2="1"><stop offset="0" stop-color="#C2412D"/><stop offset=".45" stop-color="#E0604A"/><stop offset="1" stop-color="#A8341F"/></linearGradient></defs>
       <rect x="8" y="12" width="5" height="15" rx="1.2" fill="url(#dy-s)"/>
       <rect x="13.5" y="11" width="5" height="16" rx="1.2" fill="url(#dy-s)"/>
       <rect x="19" y="12" width="5" height="15" rx="1.2" fill="url(#dy-s)"/>
       <rect x="7.5" y="19" width="17" height="2.6" rx=".6" fill="#3A3230"/>
       <path d="M16 11 C16 7.5 18 6.5 20.5 6" fill="none" stroke="#6E6259" stroke-width="1.1" stroke-linecap="round"/>
       <circle cx="21" cy="5.8" r="1.3" fill="#F2A93B"/>`
    ),
  },
  {
    id: 'gold',
    name: 'Gold',
    icon: svg(
      `<defs><linearGradient id="go-g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#F7D774"/><stop offset=".55" stop-color="#D9A632"/><stop offset="1" stop-color="#A9761A"/></linearGradient></defs>
       <path d="M6 21.5 L9.5 13 L16.5 10 L24 12.5 L27 19.5 L21.5 25 L11 25.5 Z" fill="url(#go-g)" stroke="#8C6014" stroke-width=".8" stroke-linejoin="round"/>
       <path d="M9.5 13 L16.5 10 L15 16.5 Z" fill="#FBE9B0" opacity=".85"/>
       <path d="M15 16.5 L24 12.5 L27 19.5 Z" fill="#C8922A" opacity=".6"/>
       <path d="M11 25.5 L15 16.5 L21.5 25 Z" fill="#A9761A" opacity=".45"/>`
    ),
  },
  {
    id: 'silver',
    name: 'Silver',
    icon: svg(
      `<defs><linearGradient id="si-g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#EEF1F4"/><stop offset="1" stop-color="#A9B2BC"/></linearGradient></defs>
       <path d="M4.5 23 L9 13 H23 L27.5 23 Z" fill="url(#si-g)" stroke="#6B7580" stroke-width=".8" stroke-linejoin="round"/>
       <path d="M9 13 L11 17.5 H21 L23 13 Z" fill="#F7F9FA" stroke="#8B95A0" stroke-width=".6" stroke-linejoin="round"/>
       <path d="M4.5 23 L11 17.5 V23 Z M27.5 23 L21 17.5 V23 Z" fill="#8B95A0" opacity=".35"/>`
    ),
  },
  {
    id: 'fossil',
    name: 'Fossil',
    icon: svg(
      `<defs><radialGradient id="fo-g" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#F1E4CC"/><stop offset="1" stop-color="#CDB48D"/></radialGradient></defs>
       <circle cx="16" cy="16" r="11.5" fill="url(#fo-g)" stroke="#9C7F57" stroke-width=".8"/>
       <path d="M16.6 15.4 a1.4 1.4 0 1 1 -1.9 1.4 a3.3 3.3 0 0 1 3.6 -3.5 a5.2 5.2 0 0 1 5 5.6 a7.2 7.2 0 0 1 -7.6 6.6 a9 9 0 0 1 -8.9 -9.2" fill="none" stroke="#9C7F57" stroke-width="1.1" stroke-linecap="round"/>
       <path d="M22 9.5 L20.4 11.4 M25 13.6 L22.7 14.4 M25.6 19 L23.2 18.7" stroke="#B59A73" stroke-width=".9" stroke-linecap="round"/>`
    ),
  },
  {
    id: 'ruby',
    name: 'Ruby',
    icon: svg(
      `<path d="M4 12.5 L9 6 H23 L28 12.5 L16 28 Z" fill="#C42F4E"/>
       <path d="M9 6 H23 L20 12.5 H12 Z" fill="#F08AA0"/>
       <path d="M4 12.5 H12 L16 28 Z" fill="#D9456A"/>
       <path d="M28 12.5 H20 L16 28 Z" fill="#9B1C3A"/>
       <path d="M12 12.5 H20 L16 28 Z" fill="#E0577A"/>
       <path d="M4 12.5 L9 6 L12 12.5 Z" fill="#E86E8B"/>
       <path d="M28 12.5 L23 6 L20 12.5 Z" fill="#B3264A"/>`
    ),
  },
  {
    id: 'diamond',
    name: 'Diamond',
    icon: svg(
      `<path d="M3.5 12 L9 5.5 H23 L28.5 12 L16 28 Z" fill="#9FD3EA"/>
       <path d="M9 5.5 H23 L20 12 H12 Z" fill="#EAF7FC"/>
       <path d="M3.5 12 H12 L16 28 Z" fill="#BDE3F2"/>
       <path d="M28.5 12 H20 L16 28 Z" fill="#6FB6D6"/>
       <path d="M12 12 H20 L16 28 Z" fill="#D2EEF8"/>
       <path d="M3.5 12 L9 5.5 L12 12 Z" fill="#D7F0F9"/>
       <path d="M28.5 12 L23 5.5 L20 12 Z" fill="#86C4DF"/>`
    ),
  },
  { id: 'garnet', name: 'Garnet', icon: gemIcon('#D24A63', '#8A0420', '#4E0212') },
  { id: 'topaz', name: 'Topaz', icon: gemIcon('#FFD27A', '#FF8A10', '#B85A00') },
  { id: 'platinum', name: 'Platinum', icon: svg(`<rect x="4" y="10" width="24" height="12" rx="2" fill="#E7E8EA" stroke="#8D9096" stroke-width="1"/><rect x="7" y="13" width="18" height="6" rx="1" fill="none" stroke="#A3A6AC" stroke-width=".8"/>`) },
  { id: 'emerald', name: 'Emerald', icon: gemIcon('#7CF0B4', '#0FC060', '#056B33') },
  { id: 'sapphire', name: 'Sapphire', icon: gemIcon('#8FB0FF', '#1F4DFF', '#0A1F9E') },
  { id: 'ancient-chest', mythical: true, name: 'Ancient Treasure Chest', icon: coinIcon('#FFC23D', '#8C6014') },
  { id: 'pharaoh-mask', mythical: true, name: 'Golden Pharaoh Mask', icon: coinIcon('#FFC23D', '#1B3A8C') },
  { id: 'dragon-egg', mythical: true, name: 'Dragon Egg', icon: coinIcon('#E0502A', '#5A1206') },
  { id: 'mountain-crown', mythical: true, name: 'Crown of the Mountain King', icon: coinIcon('#FFC23D', '#8C0F22') },
];

// Pastel vein colours. Each treasure has its own colour (see VEIN_OF in
// core/treasures.js), so a green vein hides the Emerald, a red one the Ruby.
// Tiles are separate, so these are picked to stay easy to tell apart side by side.
// Eleven colours picked to stay far apart (no two closer than 35 in CIELAB
// distance), so two regions can never be mistaken for one. tests/levels.test.js checks it.
export const VEIN_COLOURS = [
  { fill: '#FFDD3C', name: 'butter' },
  { fill: '#8D97A5', name: 'slate' },
  { fill: '#FF8F3A', name: 'peach' },
  { fill: '#5ED68A', name: 'mint' },
  { fill: '#9C86F2', name: 'lavender' },
  { fill: '#B98C5E', name: 'sand' },
  { fill: '#FF9CC8', name: 'rose' },
  { fill: '#3FA8F5', name: 'sky' },
  { fill: '#F04848', name: 'red' },
  { fill: '#EEF8FF', name: 'ice' },
  { fill: '#DA45C8', name: 'orchid' },
];

// ---- Interface icons: one line set, 24 grid, 1.5 stroke, colour from the text ----

const line = (body) =>
  svg(
    `<g fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">${body}</g>`,
    '0 0 24 24'
  );

export const UI = {
  back: line('<path d="M15 6 L9 12 L15 18"/>'),
  bag: line('<path d="M5.5 8.5 H18.5 L17.5 20 H6.5 Z"/><path d="M9 8.5 V7 a3 3 0 0 1 6 0 V8.5"/>'),
  book: line('<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 18.5z"/><path d="M4 18.5A2.5 2.5 0 0 0 6.5 21H20v-3"/><path d="M12 6.5l1.8 2.6L12 12l-1.8-2.9z" fill="currentColor"/>'),
  check: line('<path d="M5 12.5 L10 17 L19 7.5"/>'),
  play: svg('<path d="M8 5.5 L18.5 12 L8 18.5 Z" fill="currentColor"/>', '0 0 24 24'),
  heart: svg(
    '<path d="M12 20 C6 15.5 3 12.6 3 9 a4.5 4.5 0 0 1 9 -1 a4.5 4.5 0 0 1 9 1 c0 3.6 -3 6.5 -9 11 Z" fill="currentColor"/>',
    '0 0 24 24'
  ),
  lock: line('<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11 V8 a4 4 0 0 1 8 0 V11"/>'),
};

// The cross: two raised, rounded bars with a lit top edge, dark enough to read on
// every colour.
export const RUBBLE_ICON = svg(
  `<defs>
     <linearGradient id="x-face" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4b3f37"/><stop offset="1" stop-color="#1d1713"/></linearGradient>
   </defs>
   <g stroke-linecap="round">
     <path d="M9.5 10.5 L22.5 23.5 M22.5 10.5 L9.5 23.5" stroke="rgba(0,0,0,.28)" stroke-width="5.2"/>
     <path d="M9.5 9.5 L22.5 22.5 M22.5 9.5 L9.5 22.5" stroke="url(#x-face)" stroke-width="4.4"/>
     <path d="M10.2 9.6 L22 21.4 M21.8 9.6 L10 21.4" stroke="rgba(255,255,255,.32)" stroke-width="1.1"/>
   </g>`
);

export const COMPASS_ICON = svg(
  `<defs><linearGradient id="co-b" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#E6C77E"/><stop offset="1" stop-color="#A97F2E"/></linearGradient></defs>
   <circle cx="16" cy="16" r="12.5" fill="url(#co-b)"/>
   <circle cx="16" cy="16" r="10.3" fill="#FBF8F1"/>
   <path d="M16 6.8 V8.4 M16 23.6 V25.2 M6.8 16 H8.4 M23.6 16 H25.2" stroke="#8B7A63" stroke-width="1" stroke-linecap="round"/>
   <path d="M16 9 L18.2 16 H13.8 Z" fill="#C8553D"/>
   <path d="M16 23 L13.8 16 H18.2 Z" fill="#6F7780"/>
   <circle cx="16" cy="16" r="1.3" fill="#3A3230"/>`
);

export const MAP_ICON = svg(
  `<path d="M4 8.5 L11 6 L21 8.5 L28 6 V24 L21 26.5 L11 24 L4 26.5 Z" fill="#EFE2C6"/>
   <path d="M11 6 L21 8.5 V26.5 L11 24 Z" fill="#E5D4B1"/>
   <path d="M4 8.5 L11 6 L21 8.5 L28 6 V24 L21 26.5 L11 24 L4 26.5 Z" fill="none" stroke="#A88B5F" stroke-width=".8" stroke-linejoin="round"/>
   <path d="M7 21 C9.5 19.5 11.5 21.5 14 19 S18 15.5 19 14" fill="none" stroke="#8C6E45" stroke-width="1" stroke-dasharray="1.6 1.6" stroke-linecap="round"/>
   <path d="M18.2 11.2 L21.8 14.8 M21.8 11.2 L18.2 14.8" stroke="#C8553D" stroke-width="1.6" stroke-linecap="round"/>`
);

// A Mythical's fragment (id "<mythical>-piece", see fragmentId in core/treasures.js)
// is drawn like its Mythical. Without these entries a mine holding a fragment
// (possible from level 51) froze the board when the fragment was dug.
for (const m of ITEMS.filter((item) => item.mythical)) ITEMS.push({ id: `${m.id}-piece`, name: `${m.name} fragment`, icon: m.icon });

export const ITEM_BY_ID = Object.fromEntries(ITEMS.map((item) => [item.id, item]));
