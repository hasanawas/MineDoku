// The pet canary's screen: hatch it, watch it in 3D, feed it seeds (ads, or
// gold once a day), see its looks and perks, and collect its golden egg.
// Rules in src/core/pet.js.
import { PET, STAGES, adopt, stageOf, nextStage, seedsFor, goldBonus, sleepy, adFeedsLeft, goldFeedReady, feed, eggReady, collectEgg, EGG_PAY } from '../core/pet.js';

let ctx = null;
export function setupPet(c) {
  ctx = c;
}
const P = () => ctx.player();
const dayKey = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const adTag = '<span class="rw-ad-tag">AD</span>';

// A little canary for the home button.
export const BIRD_ICON = `<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M8 30c2 8 10 12 18 11 9-1 15-8 14-17" fill="#ffc400" stroke="#3a2412" stroke-width="3.2" stroke-linejoin="round"/><circle cx="27" cy="17" r="11" fill="#ffc400" stroke="#3a2412" stroke-width="3.2"/><path d="M8 30c-3-1-5-4-5-7 4 1 8 2 11 5" fill="#e0a000" stroke="#3a2412" stroke-width="3" stroke-linejoin="round"/><path d="M14 27c4-4 10-5 15-2-3 5-9 7-15 6z" fill="#e8a800" stroke="#3a2412" stroke-width="2.6" stroke-linejoin="round"/><path d="M37 17l7 2-7 3z" fill="#ff8c2e" stroke="#3a2412" stroke-width="2.4" stroke-linejoin="round"/><circle cx="31" cy="15" r="3.4" fill="#1a0e06"/><circle cx="32.2" cy="13.8" r="1.2" fill="#fff"/><circle cx="30" cy="21" r="2.4" fill="#ff9b8a" opacity=".8"/><path d="M25 6c0-3 3-4 4-2M28 6c1-3 4-3 4 0" fill="none" stroke="#3a2412" stroke-width="2.4" stroke-linecap="round"/><path d="M22 41v4M28 41v4" stroke="#e08a50" stroke-width="3" stroke-linecap="round"/></svg>`;
const EGG_ICON = `<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M24 4c9 0 16 14 16 25a16 16 0 0 1-32 0C8 18 15 4 24 4z" fill="#ffd23f" stroke="#3a2412" stroke-width="3.2"/><path d="M15 18c2-5 5-8 8-9" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".8"/><path d="M12 30l6-4 6 4 6-4 6 4" fill="none" stroke="#e08a00" stroke-width="2.6" stroke-linejoin="round"/></svg>`;
const SPECKLED_EGG = `<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M24 4c9 0 16 14 16 25a16 16 0 0 1-32 0C8 18 15 4 24 4z" fill="#f6ecd8" stroke="#3a2412" stroke-width="3.2"/><circle cx="18" cy="22" r="2" fill="#c9a07a"/><circle cx="29" cy="16" r="1.6" fill="#c9a07a"/><circle cx="30" cy="31" r="2.4" fill="#c9a07a"/><circle cx="19" cy="34" r="1.4" fill="#c9a07a"/><path d="M15 18c2-5 5-8 8-9" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".8"/></svg>`;

// The home screen button (null until the pet unlocks).
export function petRailButton() {
  const p = P();
  if (!p.pet && (p.level || 1) < PET.unlockLevel) return '';
  const day = dayKey();
  const dot = !p.pet || adFeedsLeft(p, day) === PET.adFeedsPerDay || goldFeedReady(p, day) || eggReady(p, day);
  return `<button class="xr-btn pet ${p.pet && sleepy(p, day) ? 'sleepy' : ''}" data-action="pet-open" aria-label="Your pet canary">
    <span class="xr-icon">${p.pet ? BIRD_ICON : SPECKLED_EGG}</span>
    <span class="xr-word">${p.pet ? `Lv ${p.pet.level}` : 'Egg!'}</span>
    ${dot ? '<span class="xr-dot"></span>' : ''}
  </button>`;
}

let view = null;
function disposeView() {
  view?.dispose();
  view = null;
}

function hatchScreen() {
  ctx.openModal(`<div class="x-sheet pet-sheet">
    <h2>A canary egg!</h2>
    <div class="x-big-ic wiggle pet-egg">${SPECKLED_EGG}</div>
    <p class="muted xc-center">Miners always took a canary underground. Hatch yours: it rides in your cart, adds gold to every mine and grows into something special.</p>
    <div class="xc-row-btns"><button class="primary" data-action="pet-hatch">Hatch it</button></div>
    <div class="win-actions"><button class="ghost" data-action="close-modal">Later</button></div>
  </div>`);
}

export async function openPet() {
  const p = P();
  if (!p.pet) return hatchScreen();
  const day = dayKey();
  const pet = p.pet;
  const st = stageOf(pet.level);
  const next = nextStage(pet.level);
  const need = seedsFor(pet.level);
  const maxed = pet.level >= PET.maxLevel;
  const bonus = Math.round(goldBonus(p, day) * 100);
  const isSleepy = sleepy(p, day);
  const adsLeft = adFeedsLeft(p, day);
  const goldOk = goldFeedReady(p, day);
  const egg = eggReady(p, day);
  disposeView();
  ctx.openModal(`<div class="x-sheet pet-sheet">
    <div class="pet-stage">
      <canvas class="pet-canvas" id="pet-canvas" aria-label="Your canary. Tap it to make it hop"></canvas>
      ${isSleepy ? '<span class="pet-zzz">Zzz</span>' : ''}
    </div>
    <h2 class="pet-name">${esc(st.name)}</h2>
    <p class="xc-center pet-sub"><span class="pet-lv">Level ${pet.level}${maxed ? ' · MAX' : ''}</span><span class="pet-bonus">+${bonus}% gold every mine</span></p>
    ${isSleepy ? '<p class="xc-center pet-warn">Your canary is sleepy and hungry: its gold bonus is halved until you feed it.</p>' : ''}
    ${maxed ? '' : `<span class="x-bar wide"><i style="width:${Math.round((100 * pet.seeds) / need)}%"></i><b>Seeds ${pet.seeds}/${need} to level ${pet.level + 1}</b></span>`}
    <div class="xc-row-btns">
      ${!maxed && ctx.adsEnabled() && adsLeft > 0 ? `<button class="primary x-ad" data-action="pet-feed-ad">${adTag}Feed seeds (${adsLeft} left)</button>` : ''}
      ${!maxed && goldOk ? `<button class="x-gold" data-action="pet-feed-gold" ${p.gold >= PET.goldFeed.gold ? '' : 'disabled'}><span class="item-icon">${ctx.icons.gold}</span>${PET.goldFeed.gold} for seeds</button>` : ''}
      ${egg ? `<button class="primary" data-action="pet-egg"><span class="pet-egg-ic">${EGG_ICON}</span>Collect golden egg</button>` : ''}
    </div>
    ${!maxed && adsLeft <= 0 && !goldOk ? '<p class="muted small xc-center">Full for today! Feed it again tomorrow.</p>' : ''}
    <h3>Its looks</h3>
    <ul class="pet-gallery">${STAGES.map((s) => `<li class="${pet.level >= s.from ? 'have' : ''} ${s === st ? 'now' : ''}" data-look="${s.id}">
      <span class="pg-pic"><img alt="" data-portrait="${s.id}" /></span>
      <strong>${esc(s.name)}</strong><span class="muted small">${pet.level >= s.from ? (s === st ? 'Now' : 'Grown') : `Level ${s.from}`}</span></li>`).join('')}</ul>
    <h3>Perks</h3>
    <ul class="pet-perks">
      <li class="have">+1% gold from every mine for each level${pet.level >= 20 ? ' (+5% more at Crystal)' : ''}</li>
      ${STAGES.filter((s) => s.perk && s.id !== 'crystal').map((s) => `<li class="${pet.level >= s.from ? 'have' : ''}"><b>${esc(s.name)}:</b> ${esc(s.perk)}${pet.level >= s.from ? '' : ` (level ${s.from})`}</li>`).join('')}
    </ul>
    <div class="win-actions"><button class="primary" data-action="close-modal">Done</button></div>
  </div>`);
  ctx.modal.addEventListener('close', disposeView, { once: true });
  if (!ctx.threeOk()) return;
  try {
    const { createPetView, portraitsOf } = await import('../three/pet-view.js');
    const canvas = document.getElementById('pet-canvas');
    if (!canvas) return;
    view = createPetView(canvas, st.id, { reduceMotion: ctx.calm() });
    canvas.addEventListener('pointerdown', () => ctx.play('chirp'));
    // The gallery: each look as a still picture (the ones not grown yet are shown dark).
    const pics = await portraitsOf(STAGES.map((s) => s.id), 120);
    STAGES.forEach((s, k) => {
      const img = document.querySelector(`[data-portrait="${s.id}"]`);
      if (img) img.src = pics[k];
    });
  } catch (err) {
    console.warn('pet view unavailable', err);
  }
}

async function doFeed(by) {
  const p = P();
  const day = dayKey();
  if (by === 'ad') {
    if (!ctx.adsEnabled() || adFeedsLeft(p, day) <= 0) return;
    ctx.modal.close();
    const watched = await ctx.showRewarded('petFeed');
    if (!watched) return openPet();
  }
  const r = feed(p, day, { by });
  if (!r) return openPet();
  await ctx.save();
  ctx.refreshWallet();
  ctx.refreshRails();
  await openPet();
  ctx.play('chirp');
  setTimeout(() => view?.hop(), 400);
  if (r.stage) {
    ctx.play('win');
    ctx.toast(`Your canary grew into a ${r.stage.name}!`);
    ctx.remountMine();
  } else if (r.levelUp) {
    ctx.play('reward');
    ctx.toast(`Level ${p.pet.level}! Now +${Math.round(goldBonus(p, day) * 100)}% gold`);
  }
}

export async function petAction(action) {
  const p = P();
  const day = dayKey();
  switch (action) {
    case 'pet-open':
      ctx.hopOnCart();
      ctx.play('chirp');
      return openPet();
    case 'pet-hatch':
      if (!adopt(p, day)) return;
      await ctx.save();
      ctx.play('win');
      ctx.remountMine();
      ctx.refreshRails();
      await openPet();
      setTimeout(() => {
        ctx.play('chirp');
        view?.hop();
      }, 700);
      return;
    case 'pet-feed-ad':
      return doFeed('ad');
    case 'pet-feed-gold':
      return doFeed('gold');
    case 'pet-egg': {
      const pay = collectEgg(p, day);
      if (!pay) return;
      await ctx.save();
      await ctx.reveal({ title: 'Golden egg!', box: 'egg', pay });
      ctx.refreshRails();
      return openPet();
    }
  }
}

export { EGG_PAY };
