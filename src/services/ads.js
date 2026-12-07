// Ads. The game asks this module for three kinds of ad:
//
//   showRewarded(kind)  the player chose to watch an ad for a reward
//                       (free gold, a diamond, a Compass, one more life, or a
//                       double payout; see AD_LIMITS in src/core/economy.js).
//                       Resolves true only if the ad was watched to the end.
//   showInterstitial()  a full-screen ad between levels (never for new players;
//                       see INTERSTITIAL in src/core/economy.js).
//   mountBanner(el)     a small banner on the home screen.
//
// No ad network is connected yet. MODE controls what happens until then:
//   'placeholder'  shows a mock ad so the flow can be tried out
//   'off'          hides all ad slots and rewarded-ad buttons
// To go live, replace the bodies below with your ad network's SDK calls
// (for example Google AdSense/Ad Manager on the web, or AdMob in an app wrapper).

export const MODE = 'placeholder';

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

export async function showRewarded(kind) {
  if (!adsEnabled()) return false;
  const title = {
    compass: 'Watch to earn a free Compass',
    life: 'Watch to get one more life',
    doubleGold: 'Watch to double your gold',
    freeGold: 'Watch to get free gold',
    freeDiamond: 'Watch to get a free diamond',
    doubleDaily: 'Watch to open your daily chest again',
    doubleMythical: 'Watch to double your Mythical treasure',
  }[kind];
  return mockAd({ title, seconds: 5, skippable: false });
}

export async function showInterstitial() {
  if (!adsEnabled()) return;
  await mockAd({ title: nextBreak(), seconds: 3, skippable: true, kind: 'break' });
}

export function mountBanner(el) {
  if (!el) return;
  if (!adsEnabled()) {
    el.remove();
    return;
  }
  el.innerHTML = '<span class="ad-tag">Ad</span> Banner ad space';
}
