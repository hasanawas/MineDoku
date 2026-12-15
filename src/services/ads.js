// Ads. The game asks this module for three kinds of ad:
//
//   showRewarded(kind)  the player chose to watch an ad for a reward
//                       (free gold, a diamond, a Compass, one more life, or a
//                       double payout; see AD_LIMITS in src/core/economy.js).
//                       Resolves true only if the ad was watched to the end.
//   showInterstitial()  a full-screen ad between levels (never for new players;
//                       see INTERSTITIAL in src/core/economy.js).
//   mountBanner(el)     a small banner at the bottom of the game screen.
//
// In the Android app these are real Google AdMob ads (IDs in ads-config.js),
// with Google's consent form first where the law asks for it (Europe, UK).
// On the website there is no ad network, so a mock ad stands in.
import { ADMOB_UNITS, TESTING } from './ads-config.js';

const NATIVE = typeof window !== 'undefined' && Boolean(window.Capacitor?.isNativePlatform?.());

export const MODE = NATIVE ? 'admob' : 'placeholder';

export const adsEnabled = () => MODE !== 'off';

// Between mines the miner downs tools for a break, named the way miners do.
const BREAKS = ['Tea break', 'Crib break', 'Snap break', 'Bait break'];
const MUG = `<svg class="ad-mug" viewBox="0 0 64 64" aria-hidden="true"><path d="M24 14c-3-4 3-6 0-10M34 14c-3-4 3-6 0-10" fill="none" stroke="#f3e6c8" stroke-width="2.6" stroke-linecap="round" opacity=".75"/><path d="M12 20h36v24a10 10 0 0 1-10 10H22a10 10 0 0 1-10-10z" fill="#c8662e" stroke="#3a2412" stroke-width="3"/><path d="M48 26h3a7 7 0 0 1 0 14h-3" fill="none" stroke="#3a2412" stroke-width="5"/><path d="M48 26h3a7 7 0 0 1 0 14h-3" fill="none" stroke="#c8662e" stroke-width="2"/><path d="M12 20h36v5H12z" fill="#5a2c12"/><path d="M18 30v14" stroke="#e88a4a" stroke-width="3" stroke-linecap="round"/></svg>`;
function nextBreak() {
  let n = 0;
  try {
    n = (Number(localStorage.getItem('minedoku.breakCount')) || 0) + 1;
    localStorage.setItem('minedoku.breakCount', String(n));
  } catch {}
  return BREAKS[n % BREAKS.length];
}

function mockAd({ title, seconds, skippable, kind = '' }) {
  return new Promise((resolve) => {
    const overlay = document.createElement('div');
    overlay.className = 'ad-overlay';
    overlay.innerHTML = `
      <div class="ad-card ${kind}" role="dialog" aria-label="Advertisement">
        ${kind === 'break' ? MUG : ''}
        <span class="ad-tag">Ad</span>
        <p class="ad-title">${title}</p>
        <p class="ad-note">Your ad network's video will play here.</p>
        <div class="ad-bar"><span style="animation-duration:${seconds}s"></span></div>
        <div class="ad-actions">
          <span class="ad-count">${seconds}</span>
          ${skippable ? '' : '<button class="ghost small" data-ad="close">Close (no reward)</button>'}
        </div>
      </div>`;
    document.body.appendChild(overlay);
    let left = seconds;
    const counter = overlay.querySelector('.ad-count');
    const done = (watched) => {
      clearInterval(timer);
      overlay.remove();
      resolve(watched);
    };
    const timer = setInterval(() => {
      left--;
      counter.textContent = left > 0 ? left : '';
      if (left <= 0) {
        clearInterval(timer);
        const finish = document.createElement('button');
        finish.className = 'primary small';
        finish.textContent = kind === 'break' ? 'Back to digging' : skippable ? 'Continue' : 'Collect reward';
        finish.addEventListener('click', () => done(true));
        overlay.querySelector('.ad-actions').replaceChildren(finish);
        finish.focus();
      }
    }, 1000);
    overlay.querySelector('[data-ad="close"]')?.addEventListener('click', () => done(false));
  });
}

// Called with the ad's kind each time a rewarded ad is watched to the end
// (the Miner's Chest counts them, see MINER_CHEST in src/core/economy.js).
let onWatched = null;
export const onRewardWatched = (fn) => (onWatched = fn);

export async function showRewarded(kind) {
  const watched = await playRewarded(kind);
  if (watched) {
    try {
      await onWatched?.(kind);
    } catch {}
  }
  return watched;
}

async function playRewarded(kind) {
  if (!adsEnabled()) return false;
  if (MODE === 'admob') return admobRewarded();
  const title = {
    compass: 'Watch to earn a free Compass',
    life: 'Watch to get one more life',
    doubleGold: 'Watch to double your loot',
    freeGold: 'Watch to get free gold',
    freeDiamond: 'Watch to get a free diamond',
    doubleDaily: 'Watch to open your daily chest again',
    doubleMythical: 'Watch to double your Mythical treasure',
    wheel: 'Watch for another spin of the lucky wheel',
    gift: 'Watch to open your free gift now',
    chest: 'Watch to open this chest now',
    mystery: 'Watch to open the mystery cart',
    task: 'Watch to finish this task now',
    track: 'Watch to jump one step on the weekly track',
    boss: 'Watch for one more try at the boss mine',
    streak: 'Watch to save your login streak',
    special2x: 'Watch to double your reward',
    achieve2x: 'Watch to double your trophy reward',
    stuck: 'Watch for a free Compass',
    petFeed: 'Watch to feed your canary',
  }[kind] || 'Watch for a reward';
  return mockAd({ title, seconds: 5, skippable: false });
}

export async function showInterstitial() {
  if (!adsEnabled()) return;
  if (MODE === 'admob') return admobInterstitial();
  await mockAd({ title: nextBreak(), seconds: 3, skippable: true, kind: 'break' });
}

export function mountBanner(el) {
  if (!el) return;
  if (!adsEnabled()) {
    el.remove();
    return;
  }
  if (MODE === 'admob') return admobBanner(el);
  el.innerHTML = '<span class="ad-tag">Ad</span> Banner ad space';
}

// ---------- Google AdMob (Android app) ----------

let lib = null; // the AdMob plugin, once started
let started = null;
let canRequestAds = true;
let privacyFormNeeded = false;
// Why the last ad could not load, shown small in the "No ad" toast so we can
// tell an AdMob "no fill" (code 3, normal for a new app) from a set-up problem.
let lastAdError = '';
const why = (e) => {
  const code = e?.code ?? e?.errorCode;
  const msg = String(e?.message || e?.errorMessage || e || '').slice(0, 80);
  return code != null && code !== '' ? `code ${code}${msg ? `: ${msg}` : ''}` : msg;
};

// Start AdMob: Google's consent form first where needed (Europe, UK), then the SDK.
export function initAds() {
  if (MODE !== 'admob') return Promise.resolve();
  if (!started) started = startAdMob().catch((e) => {
    lastAdError = `start: ${why(e)}`;
    lib = null;
  });
  return started;
}

async function startAdMob() {
  const m = await import('../vendor/admob/admob.esm.js');
  const { AdMob, AdmobConsentStatus } = m;
  try {
    let info = await AdMob.requestConsentInfo();
    if (info.status === AdmobConsentStatus.REQUIRED && info.isConsentFormAvailable) info = await AdMob.showConsentForm();
    canRequestAds = info.canRequestAds !== false;
    privacyFormNeeded = info.privacyOptionsRequirementStatus === 'REQUIRED';
  } catch {}
  await AdMob.initialize({ initializeForTesting: TESTING });
  lib = m;
  if (canRequestAds) {
    // one at a time, so the phone never loads two ads at once
    // Only rewarded ads are used (Hasan 2026-12-12: no forced ads). Loading an
    // interstitial that never shows would count as an unmatched request and
    // lower the app's match rate, so none is loaded.
    prepare('rewarded');
  }
}

// "Privacy choices" in Settings, for players who were shown the consent form.
export const privacyChoicesAvailable = () => MODE === 'admob' && privacyFormNeeded;
export async function showPrivacyChoices() {
  await initAds();
  try {
    await lib?.AdMob.showPrivacyOptionsForm();
  } catch {}
}

// Ads load ahead of time, so they start the moment the player taps.
const ready = { rewarded: null, interstitial: null };
function prepare(type) {
  const opts = { adId: ADMOB_UNITS[type], isTesting: TESTING };
  const load = type === 'rewarded' ? lib.AdMob.prepareRewardVideoAd(opts) : lib.AdMob.prepareInterstitial(opts);
  ready[type] = load.then(
    () => true,
    (e) => {
      lastAdError = why(e) || 'load failed';
      // No ad this time (normal while the app is new): try again a little
      // later, so one is ready by the time the player taps.
      if (type === 'rewarded') {
        retryIn = Math.min(retryIn * 2, 5 * 60000);
        setTimeout(() => ready.rewarded === load2 && (ready.rewarded = null, prepare('rewarded')), retryIn);
      }
      return false;
    },
  );
  const load2 = ready[type];
  if (type === 'rewarded') load2.then((ok) => ok && (retryIn = 15000));
  return ready[type];
}
let retryIn = 15000;
async function loaded(type) {
  await initAds();
  if (!lib) return false;
  if (!canRequestAds) {
    lastAdError = 'consent: ads not allowed yet';
    return false;
  }
  if (!ready[type] || !(await ready[type])) await prepare(type);
  return ready[type];
}

// Waits for one of the plugin's events, or gives up after a while.
function once(names, ms = 180000) {
  return new Promise((resolve) => {
    const handles = [];
    const finish = (name) => {
      clearTimeout(timer);
      handles.forEach((h) => h.then((x) => x.remove()));
      resolve(name);
    };
    const timer = setTimeout(() => finish('timeout'), ms);
    for (const n of names) handles.push(lib.AdMob.addListener(n, () => finish(n)));
  });
}

async function admobRewarded() {
  if (!(await loaded('rewarded'))) {
    noAd();
    return false;
  }
  const { AdMob, RewardAdPluginEvents: E } = lib;
  let earned = false;
  const reward = AdMob.addListener(E.Rewarded, () => (earned = true));
  const closed = once([E.Dismissed, E.FailedToShow]);
  hideNativeBanner();
  try {
    await AdMob.showRewardVideoAd();
    await closed;
  } catch {}
  (await reward).remove();
  ready.rewarded = null;
  // the next one loads once the game is back on screen and settled
  setTimeout(() => ready.rewarded || prepare('rewarded'), 2500);
  syncBanner();
  return earned;
}

async function admobInterstitial() {
  if (!(await loaded('interstitial'))) return;
  const { AdMob, InterstitialAdPluginEvents: E } = lib;
  const closed = once([E.Dismissed, E.FailedToShow], 60000);
  hideNativeBanner();
  try {
    await AdMob.showInterstitial();
    await closed;
  } catch {}
  ready.interstitial = null;
  syncBanner();
}

// The banner is drawn by Android on top of the game, so it is shown only
// while its slot is on screen and nothing (a pop-up, the reward screen) covers it.
let bannerSlot = null;
let bannerShown = false;
let watcher = null;
function admobBanner(el) {
  bannerSlot = el;
  el.classList.add('native');
  if (!watcher) {
    watcher = new MutationObserver(() => requestAnimationFrame(syncBanner));
    watcher.observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['open', 'class'] });
  }
  initAds().then(syncBanner);
}
// Shown under the board, and on the Mine cleared screen once it is up
// (Hasan 2026-12-13), whose buttons then sit above the banner's strip.
const rewardUp = () => document.querySelector('#reward:not(.preparing)');
const bannerWanted = () => {
  if (document.querySelector('dialog[open], .curtain, .trophy, .ad-overlay, .reveal')) return false;
  if (rewardUp()) return true;
  return bannerSlot?.isConnected && document.body.classList.contains('in-game') && !document.querySelector('.reward:not(.preparing)');
};
let bannerBusy = Promise.resolve();
function syncBanner() {
  bannerBusy = bannerBusy.then(async () => {
    if (!lib || !canRequestAds) return;
    const want = Boolean(bannerWanted());
    document.body.classList.toggle('banner-on', want && Boolean(rewardUp()));
    if (want === bannerShown) return;
    bannerShown = want;
    try {
      if (want) {
        await lib.AdMob.showBanner({
          adId: ADMOB_UNITS.banner,
          // The fixed 320x50 size, so it always fits its 50 px slot and never
          // overlaps a button (an accidental tap breaks AdMob's rules).
          adSize: lib.BannerAdSize.BANNER,
          position: lib.BannerAdPosition.BOTTOM_CENTER,
          isTesting: TESTING,
        });
      } else await lib.AdMob.hideBanner();
    } catch {
      bannerShown = false;
    }
  });
}
function hideNativeBanner() {
  if (!bannerShown || !lib) return;
  bannerShown = false;
  lib.AdMob.hideBanner().catch(() => {});
}

function noAd() {
  const el = document.createElement('div');
  el.className = 'toast';
  el.innerHTML = 'No ad ready right now. Try again in a minute.';
  if (lastAdError) {
    const small = document.createElement('small');
    small.style.cssText = 'display:block;opacity:.65;font-size:.7rem;margin-top:2px';
    small.textContent = lastAdError;
    el.append(small);
  }
  document.body.appendChild(el);
  setTimeout(() => el.classList.add('out'), 4200);
  setTimeout(() => el.remove(), 4700);
}
