// Artwork: treasure specimens, tools and interface icons.
// Specimens are drawn like a mineral catalogue: one light source from the top
// left, facets in tones of a single hue, thin outlines in a darker shade of it.
// Which treasures go in which mine is decided in src/core/treasures.js.

const svg = (body, view = '0 0 32 32') =>
  `<svg viewBox="${view}" aria-hidden="true" focusable="false">${body}</svg>`;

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
    id: 'torch',
    name: 'Torch',
    icon: svg(
      `<defs><radialGradient id="to-f" cx=".5" cy=".7" r=".6"><stop offset="0" stop-color="#FFE7A3"/><stop offset=".6" stop-color="#F2A93B"/><stop offset="1" stop-color="#D9692B"/></radialGradient></defs>
       <path d="M14.2 15 H17.8 L17 28 H15 Z" fill="#8A6545" stroke="#5E4330" stroke-width=".7" stroke-linejoin="round"/>
       <rect x="13.2" y="13.5" width="5.6" height="2.4" rx=".6" fill="#5E4330"/>
       <path d="M16 3.5 C19.5 7.5 20.5 10 19 12.5 C18 14 14 14 13 12.5 C11.5 10 12.5 7.5 16 3.5 Z" fill="url(#to-f)"/>`
    ),
  },
  {
    id: 'pickaxe',
    name: 'Pickaxe',
    icon: svg(
      `<defs><linearGradient id="pi-h" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#C9D0D6"/><stop offset="1" stop-color="#7E8891"/></linearGradient></defs>
       <path d="M10 27 L21 12" stroke="#8A6545" stroke-width="2.6" stroke-linecap="round"/>
       <path d="M5 10.5 C11 4.5 21 4 28 9.5 C22.5 8 15.5 8.5 9.5 12 Z" fill="url(#pi-h)" stroke="#5F6870" stroke-width=".8" stroke-linejoin="round"/>
       <rect x="18.6" y="7.2" width="4" height="4.6" rx=".8" transform="rotate(36 20.6 9.5)" fill="#5F6870"/>`
    ),
  },
  {
    id: 'crystal',
    name: 'Crystal',
    icon: svg(
      `<path d="M13 27 L10.5 13 L14 5 L17.5 13 L16.5 27 Z" fill="#B9A6F0"/>
       <path d="M14 5 L17.5 13 L16.5 27 L14 27 Z" fill="#9580DD"/>
       <path d="M17 27 L19 16.5 L22.5 11.5 L25.5 17 L23 27 Z" fill="#CFC2F6"/>
       <path d="M22.5 11.5 L25.5 17 L23 27 L21.5 27 Z" fill="#A894E6"/>
       <path d="M7.5 27 L6.5 19.5 L9 16.5 L11.5 20.5 L11.5 27 Z" fill="#A894E6"/>
       <path d="M10.5 13 L14 5 L14 13 Z" fill="#E4DCFB"/>
       <path d="M6 27.2 H26" stroke="#6F5AB8" stroke-width=".8" stroke-linecap="round"/>`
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
];

// Pastel vein colours, one per vein. Tiles are separate, so these are picked to
// stay easy to tell apart side by side.
export const VEIN_COLOURS = [
  { fill: '#FFD25A', name: 'butter' },
  { fill: '#A9BCD6', name: 'slate' },
  { fill: '#FFA978', name: 'peach' },
  { fill: '#86D9A0', name: 'mint' },
  { fill: '#B49CF4', name: 'lavender' },
  { fill: '#E2BE85', name: 'sand' },
  { fill: '#F587AC', name: 'rose' },
  { fill: '#74C6F0', name: 'sky' },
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

// The brand mark: a 3x3 claim with one spot dug out.
export const LOGO_MARK = svg(
  [0, 1, 2]
    .flatMap((r) =>
      [0, 1, 2].map(
        (c) =>
          `<rect x="${1 + c * 8}" y="${1 + r * 8}" width="6" height="6" rx="1.5" fill="${r === 1 && c === 1 ? '#C8553D' : '#D9CFC2'}"/>`
      )
    )
    .join(''),
  '0 0 24 24'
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

export const CHEST_ICON = svg(
  `<defs><linearGradient id="ch-w" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#B98457"/><stop offset="1" stop-color="#8A5C36"/></linearGradient></defs>
   <path d="M5 13 C5 8.5 9 7 16 7 C23 7 27 8.5 27 13 V14 H5 Z" fill="#A77349"/>
   <rect x="5" y="14" width="22" height="12" rx="1.5" fill="url(#ch-w)"/>
   <path d="M10 7.6 V26 M22 7.6 V26" stroke="#5F6870" stroke-width="1.6"/>
   <rect x="14" y="12" width="4" height="5.5" rx=".8" fill="#D9A632"/>`
);

export const CART_ICON = svg(
  `<defs><linearGradient id="ca-b" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8E979F"/><stop offset="1" stop-color="#5F6870"/></linearGradient></defs>
   <path d="M7.5 10.5 C9 7.5 12 7.8 13 9.5 C14 7 18.5 6.6 20 9.2 C21.6 7.8 24.5 8.6 24.5 10.5 Z" fill="#D9A632"/>
   <path d="M4 10.5 H28 L25 22 H7 Z" fill="url(#ca-b)"/>
   <path d="M5.2 14.5 H26.8" stroke="#4C545B" stroke-width=".8"/>
   <circle cx="11" cy="24.5" r="2.6" fill="#3A3230"/><circle cx="21" cy="24.5" r="2.6" fill="#3A3230"/>`
);

export const ITEM_BY_ID = Object.fromEntries(ITEMS.map((item) => [item.id, item]));
