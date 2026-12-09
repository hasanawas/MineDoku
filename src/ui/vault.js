// The treasure vault shown when a mine is cleared: a film of the chest
// opening (rendered in Blender, src/assets/vault/), with the level's finds,
// the falling gold and the torch glow laid over it live. Same shape as the
// old three.js scene: { ready, resize, play, onLand, dispose }.

// H.264 where the browser has it (phones decode it in hardware), else VP9.
const SRC = typeof document !== 'undefined' && document.createElement('video').canPlayType('video/mp4; codecs="avc1.4D401F"') ? 'src/assets/vault/vault.mp4' : 'src/assets/vault/vault.webm';
const POSTER = 'src/assets/vault/first.webp';
const LAST = 'src/assets/vault/last.webp';
const VW = 720;
const VH = 1280;
// Where things sit in the film's last frame, in film pixels.
const SPOT = {
  chestY: 485, // kept in the middle of the space above the panel
  chestH: 640, // the chest, its spill and the finds: always fits above the panel
  heap: { x: 360, y: 478 }, // the gold inside the open chest
  findsY: 800, // the floor in front of the chest (raised when the panel is tall)
  torches: [
    { x: 102, y: 104 },
    { x: 617, y: 110 },
  ],
  // where the heap catches the light now and then
  twinkles: [
    [300, 462],
    [418, 452],
    [352, 508],
    [462, 498],
    [246, 500],
  ],
};
const DROP_AT = 1250; // ms after play: the lid is open and the light is up
const art = (id) => `src/assets/art/${id}.webp`;

// Warm the cache while the level is played (the vault built at the level's
// start loads the film itself; this covers the Daily Dig and boss mines).
let warmed = false;
export function preloadVault() {
  if (warmed) return;
  warmed = true;
  new Image().src = POSTER;
  new Image().src = LAST;
  fetch(SRC, { priority: 'low' }).catch(() => (warmed = false));
}

export function createVault(canvas, { gold = 0, gems = 0, finds = [], artUrl = art, reduceMotion = false, bottomInset = () => 0 } = {}) {
  const wrap = document.createElement('div');
  wrap.className = `${canvas.className} vault`;
  wrap.innerHTML = `<div class="vault-stage" style="width:${VW}px;height:${VH}px">
      <video class="vault-film" muted playsinline preload="auto" disablepictureinpicture poster="${POSTER}" src="${SRC}"></video>
      <i class="vault-fade"></i>
      ${SPOT.torches.map((t) => `<i class="vault-torch" style="left:${t.x}px;top:${t.y}px"></i>`).join('')}
      ${SPOT.twinkles.map(([x, y], i) => `<i class="vault-twinkle" style="left:${x}px;top:${y}px;animation-delay:${(i * 0.73).toFixed(2)}s"></i>`).join('')}
      <div class="vault-finds"></div>
      <div class="vault-drops"></div>
    </div>`;
  canvas.replaceWith(wrap);
  const stage = wrap.querySelector('.vault-stage');
  const video = wrap.querySelector('video');
  const findsRow = wrap.querySelector('.vault-finds');
  const drops = wrap.querySelector('.vault-drops');
  video.muted = true;

  findsRow.innerHTML = finds
    .slice(0, 9)
    .map((id) => `<span class="vault-find"><img src="${artUrl(id)}" alt="" decoding="async"></span>`)
    .join('');

  // Phones: the film covers the screen. Wide screens: it is scaled so the
  // chest fits above the panel, and its sides fade into the dark.
  function resize() {
    const W = wrap.clientWidth;
    const H = wrap.clientHeight;
    if (!W || !H) return;
    // (the panel's title ribbon stands about 40 px above its box)
    const avail = Math.max(H * 0.42, H - bottomInset() - 40);
    const s = Math.min(Math.max(W / VW, H / VH), Math.max(avail / SPOT.chestH, H / VH));
    const ty = Math.min(0, Math.max(avail + 40 - VH * s, avail * 0.5 - SPOT.chestY * s));
    const tx = (W - VW * s) / 2;
    stage.style.transform = `translate(${tx}px, ${ty}px) scale(${s})`;
    wrap.classList.toggle('narrow', tx > 1);
    // the finds stand on the floor, just clear of the panel
    findsRow.style.top = `${Math.min(SPOT.findsY, (avail - ty) / s - 12)}px`;
    // ...and inside the part of the film on screen
    const side = Math.max(30, -tx / s + 10);
    findsRow.style.left = findsRow.style.right = `${side}px`;
  }
  const ro = new ResizeObserver(resize);
  ro.observe(wrap);
  resize();

  const ready = new Promise((res) => {
    if (video.readyState >= 2) return res();
    video.addEventListener('loadeddata', () => res(), { once: true });
    video.addEventListener('error', () => res(), { once: true });
  });

  let landFn = null;
  let timers = [];
  let gone = false;
  const later = (fn, ms) => timers.push(setTimeout(fn, ms));

  // The film ends on the open chest: hold there for good (the picture is the
  // same as the film's last frame, so a failed or blocked video still shows it).
  function toEnd() {
    video.removeAttribute('src');
    video.load();
    video.poster = LAST;
  }

  function dropAll() {
    const coins = Math.max(gold ? 8 : 0, Math.min(26, Math.round(gold / 12)));
    const stones = Math.min(10, gems * 2);
    const list = [...Array(coins).fill(false), ...Array(stones).fill(true)].sort(() => Math.random() - 0.5);
    const spread = reduceMotion ? 0 : 1500;
    list.forEach((gem, i) => later(() => drop(gem), DROP_AT + (spread * i) / Math.max(1, list.length)));
  }

  function drop(gem) {
    if (gone) return;
    const img = document.createElement('img');
    img.className = `vault-drop${gem ? ' gem' : ''}`;
    img.src = gem ? 'src/assets/art/cur-gem.webp' : 'src/assets/art/cur-gold.webp';
    img.alt = '';
    const x = SPOT.heap.x + (Math.random() - 0.5) * 220;
    const y = SPOT.heap.y + (Math.random() - 0.5) * 50;
    img.style.left = `${x}px`;
    img.style.top = `${y}px`;
    drops.appendChild(img);
    const spin = (Math.random() - 0.5) * 540;
    const fall = 560 + Math.random() * 160;
    const a = img.animate(
      [
        { transform: `translate(-50%, -50%) translate(${(Math.random() - 0.5) * 60}px, -${y + 80}px) rotate(0deg) scale(1.1)`, opacity: 1 },
        { transform: `translate(-50%, -50%) rotate(${spin}deg) scale(0.9)`, opacity: 1, offset: 0.82 },
        { transform: `translate(-50%, -50%) translateY(-14px) rotate(${spin * 1.1}deg) scale(0.85)`, opacity: 1, offset: 0.9 },
        { transform: `translate(-50%, -50%) rotate(${spin * 1.15}deg) scale(0.6)`, opacity: 0 },
      ],
      { duration: fall + 260, easing: 'cubic-bezier(.45,0,.9,.6)' },
    );
    later(() => {
      landFn?.(gem);
      const g = document.createElement('i');
      g.className = 'vault-glint';
      g.style.left = `${x}px`;
      g.style.top = `${y}px`;
      drops.appendChild(g);
      later(() => g.remove(), 700);
    }, fall * 0.82);
    a.onfinish = () => img.remove();
  }

  return {
    ready,
    resize,
    play() {
      wrap.classList.add('on');
      if (reduceMotion) {
        toEnd();
      } else {
        video.addEventListener('ended', () => wrap.classList.add('held'), { once: true });
        video.play()?.catch?.(toEnd);
      }
      later(() => findsRow.classList.add('show'), reduceMotion ? 0 : 900);
      dropAll();
    },
    onLand(fn) {
      landFn = fn;
    },
    dispose() {
      gone = true;
      timers.forEach(clearTimeout);
      timers = [];
      ro.disconnect();
      video.pause();
      video.removeAttribute('src');
      video.load();
    },
  };
}
