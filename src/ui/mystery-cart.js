// The mystery cart that rolls across the home screen (Hasan 2026-12-09 picked
// option D, "Golden mystery", loaded with gold and diamonds).
const dia = (x, y, s = 1) => `<g transform="translate(${x} ${y}) scale(${s})">
  <path d="M-9 -4l5-6h8l5 6-9 12z" fill="#8fe4ff" stroke="#0d5a8a" stroke-width="2" stroke-linejoin="round"/>
  <path d="M-9 -4h18M-4 -10l4 6 4-6M0 -4v12M-9 -4l9 12 9-12" stroke="#2a86c0" stroke-width="1.1" opacity=".55" fill="none"/>
  <path d="M-3 -8l-2 3" stroke="#fff" stroke-width="1.8" stroke-linecap="round"/></g>`;
const coin = (x, y, rx, ry, c) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${c}" stroke="#7a4a00" stroke-width="2"/>
  <ellipse cx="${x}" cy="${y - 1}" rx="${rx * 0.55}" ry="${ry * 0.45}" fill="none" stroke="#fff3b0" stroke-width="1.2" opacity=".7"/>`;
const spark = (x, y, s = 1) => `<path class="mc-spark" transform="translate(${x} ${y}) scale(${s})" d="M0 -7L1.6 -1.6 7 0 1.6 1.6 0 7 -1.6 1.6 -7 0 -1.6 -1.6z" fill="#fff6c8"/>`;
const wheel = (x) => `<circle cx="${x}" cy="86" r="10" fill="#3a2f4a" stroke="#17101f" stroke-width="4"/>
  <circle cx="${x}" cy="86" r="3.5" fill="#ffe680"/><path d="M${x} 77v18M${x - 9} 86h18" stroke="#17101f" stroke-width="2"/>`;

export const MYSTERY_CART = `<svg class="mystery-cart" viewBox="0 0 120 100" aria-hidden="true">
  <defs>
    <linearGradient id="mcGold" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe680"/><stop offset=".5" stop-color="#f2b20f"/><stop offset="1" stop-color="#a86a00"/></linearGradient>
    <radialGradient id="mcGlow" cx=".5" cy=".55" r=".5"><stop offset="0" stop-color="#c78bff" stop-opacity=".9"/><stop offset="1" stop-color="#7a2cff" stop-opacity="0"/></radialGradient>
  </defs>
  <ellipse cx="60" cy="40" rx="58" ry="40" fill="url(#mcGlow)"/>
  ${coin(22, 40, 10, 6, '#ffc21a')}${coin(98, 40, 10, 6, '#ffd34d')}${coin(40, 35, 12, 7, '#ffd34d')}${coin(80, 35, 12, 7, '#ffc21a')}${coin(60, 38, 12, 7, '#ffe27a')}
  ${dia(60, 24, 1.6)}${dia(38, 28, 0.9)}${dia(83, 28, 0.9)}${coin(48, 41, 9, 5, '#ffc21a')}${coin(72, 41, 9, 5, '#ffd34d')}
  <path d="M8 44h104l-10 38H18z" fill="url(#mcGold)" stroke="#5a3a00" stroke-width="4" stroke-linejoin="round"/>
  <path d="M6 42h108v7H6z" fill="#fff0b0" stroke="#5a3a00" stroke-width="3" stroke-linejoin="round"/>
  <circle cx="60" cy="64" r="11" fill="#4b1a96" stroke="#5a3a00" stroke-width="3"/>
  <text x="60" y="71" font-family="'Lilita One', sans-serif" font-size="18" text-anchor="middle" fill="#ffe680">?</text>
  <path d="M16 54h6M98 54h6" stroke="#fff6c8" stroke-width="2" stroke-linecap="round" opacity=".7"/>
  ${wheel(34)}${wheel(86)}
  ${spark(14, 22)}${spark(106, 18)}${spark(60, 5, 0.8)}${spark(94, 54, 0.6)}
</svg>`;
