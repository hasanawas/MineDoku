// The landing scene: a miner drops down the shaft on a rope, lands, then
// looks around with his headlamp, searching for treasure.
// Parts are separate groups so CSS can animate them (see .scene in styles.css).

export const MINER_SCENE = `
<svg class="scene-svg" viewBox="0 0 400 420" preserveAspectRatio="xMidYMax slice" aria-hidden="true" focusable="false">
  <defs>
    <linearGradient id="sc-rock" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#3a322c"/>
      <stop offset="1" stop-color="#241f1b"/>
    </linearGradient>
    <radialGradient id="sc-beam" cx="0" cy=".5" r="1">
      <stop offset="0" stop-color="#fff1c9" stop-opacity=".55"/>
      <stop offset="1" stop-color="#fff1c9" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="sc-helmet" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#F6CF5C"/>
      <stop offset="1" stop-color="#D9A632"/>
    </linearGradient>
    <linearGradient id="sc-overall" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#4F7A99"/>
      <stop offset="1" stop-color="#3B6280"/>
    </linearGradient>
  </defs>

  <!-- Shaft walls and floor -->
  <rect width="400" height="420" fill="url(#sc-rock)"/>
  <path d="M0 0 H70 L58 80 L74 170 L54 260 L66 340 L48 420 H0 Z" fill="#2b2520"/>
  <path d="M400 0 H330 L344 90 L326 180 L348 270 L332 350 L352 420 H400 Z" fill="#2b2520"/>
  <path d="M0 360 C80 346 150 352 200 350 C260 348 330 344 400 356 V420 H0 Z" fill="#4a3f36"/>
  <path d="M0 372 C90 362 170 366 230 364 C300 362 350 362 400 370" fill="none" stroke="#5a4d42" stroke-width="2"/>

  <!-- Specks of ore in the walls -->
  <g class="ore">
    <circle cx="40" cy="120" r="3" fill="#D9A632"/>
    <circle cx="28" cy="226" r="2.5" fill="#A8D8F0"/>
    <circle cx="362" cy="150" r="3" fill="#F6ABC0"/>
    <circle cx="374" cy="300" r="2.5" fill="#D9A632"/>
    <circle cx="352" cy="60" r="2" fill="#CDBEF5"/>
    <circle cx="96" cy="392" r="3" fill="#D9A632"/>
    <circle cx="300" cy="398" r="2.5" fill="#A8D8F0"/>
  </g>

  <!-- Rope from the top of the shaft -->
  <line class="rope" x1="200" y1="0" x2="200" y2="250" stroke="#a88b5f" stroke-width="3"/>

  <g transform="translate(200 236)">
  <g class="miner">

    <!-- Shadow on the floor -->
    <ellipse class="shadow" cx="0" cy="118" rx="42" ry="7" fill="#000" opacity=".3"/>

    <g class="body">
      <!-- Legs and boots -->
      <rect x="-20" y="60" width="16" height="44" rx="6" fill="#3B6280"/>
      <rect x="4" y="60" width="16" height="44" rx="6" fill="#3B6280"/>
      <path d="M-26 100 H-2 V114 H-30 a4 4 0 0 1 4 -14 Z" fill="#3a2a20"/>
      <path d="M26 100 H2 V114 H30 a4 4 0 0 0 -4 -14 Z" fill="#3a2a20"/>

      <!-- Torso: shirt and overalls -->
      <rect x="-30" y="4" width="60" height="62" rx="18" fill="#C8553D"/>
      <path d="M-24 24 H24 V62 a10 10 0 0 1 -10 10 H-14 a10 10 0 0 1 -10 -10 Z" fill="url(#sc-overall)"/>
      <rect x="-22" y="10" width="7" height="22" rx="3" fill="#3B6280"/>
      <rect x="15" y="10" width="7" height="22" rx="3" fill="#3B6280"/>
      <rect x="-9" y="34" width="18" height="12" rx="3" fill="#33566f"/>
      <circle cx="-18" cy="28" r="2.4" fill="#D9A632"/>
      <circle cx="18" cy="28" r="2.4" fill="#D9A632"/>

      <!-- Arms: raised on the rope while falling, down while searching -->
      <g transform="translate(-26 12)"><g class="arm arm-left">
        <rect x="-8" y="-4" width="14" height="44" rx="7" fill="#C8553D"/>
        <circle cx="-1" cy="42" r="8" fill="#F0C29A"/>
      </g></g>
      <g transform="translate(26 12)"><g class="arm arm-right">
        <rect x="-6" y="-4" width="14" height="44" rx="7" fill="#C8553D"/>
        <circle cx="1" cy="42" r="8" fill="#F0C29A"/>
        <!-- Pickaxe in the right hand -->
        <g class="pick">
          <path d="M1 42 L1 86" stroke="#8A6545" stroke-width="5" stroke-linecap="round"/>
          <path d="M-24 84 C-10 74 12 74 26 84 C12 80 -10 80 -24 84 Z" fill="#9AA5B1" stroke="#5F6870" stroke-width="1.5" stroke-linejoin="round"/>
        </g>
      </g></g>

      <!-- Head (pivots at the neck) -->
      <g class="head">
        <!-- Headlamp beam, sweeping the floor while he searches -->
        <g transform="translate(0 -42)"><g class="beam"><path d="M0 0 L220 -60 L220 60 Z" fill="url(#sc-beam)"/></g></g>
        <circle cx="0" cy="-22" r="25" fill="#F0C29A"/>
        <circle cx="-15" cy="-14" r="5" fill="#E8A584" opacity=".6"/>
        <circle cx="15" cy="-14" r="5" fill="#E8A584" opacity=".6"/>
        <g class="face">
          <circle class="eye" cx="-8" cy="-22" r="3.2" fill="#2a211b"/>
          <circle class="eye" cx="9" cy="-22" r="3.2" fill="#2a211b"/>
          <path d="M-13 -30 L-4 -31 M5 -31 L14 -30" stroke="#5a4030" stroke-width="2" stroke-linecap="round"/>
          <path class="mouth" d="M-5 -9 Q1 -5 7 -9" fill="none" stroke="#7a4a35" stroke-width="2" stroke-linecap="round"/>
        </g>
        <!-- Helmet and lamp -->
        <path d="M-27 -30 C-27 -58 27 -58 27 -30 Z" fill="url(#sc-helmet)"/>
        <rect x="-32" y="-32" width="64" height="7" rx="3.5" fill="#C99A2E"/>
        <path d="M-6 -54 H6 V-34 H-6 Z" fill="#E8B931" opacity=".6"/>
        <circle cx="0" cy="-42" r="8" fill="#5F6870"/>
        <circle class="lamp" cx="0" cy="-42" r="5" fill="#FFF1C9"/>
      </g>
    </g>

    <!-- Dust when he lands -->
    <g class="landing-dust">
      <circle cx="-38" cy="112" r="7" fill="#7a6a5c"/>
      <circle cx="-52" cy="108" r="5" fill="#7a6a5c"/>
      <circle cx="40" cy="112" r="7" fill="#7a6a5c"/>
      <circle cx="54" cy="107" r="5" fill="#7a6a5c"/>
    </g>
  </g>
  </g>
</svg>`;
