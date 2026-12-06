// Ads. The game asks this module for three kinds of ad:
//
//   showRewarded(kind)  the player chose to watch an ad for a reward
//                       (a free Compass, one more life, or double gold).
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

function mockAd({ title, seconds, skippable }) {
  return new Promise((resolve) => {
    const overlay = document.createElement('div');
    overlay.className = 'ad-overlay';
    overlay.innerHTML = `
      <div class="ad-card" role="dialog" aria-label="Advertisement">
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
        finish.textContent = skippable ? 'Continue' : 'Collect reward';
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
  const title = { compass: 'Watch to earn a free Compass', life: 'Watch to get one more life', doubleGold: 'Watch to double your gold' }[kind];
  return mockAd({ title, seconds: 5, skippable: false });
}

export async function showInterstitial() {
  if (!adsEnabled()) return;
  await mockAd({ title: 'A short break between mines', seconds: 3, skippable: true });
}

export function mountBanner(el) {
  if (!el) return;
  if (!adsEnabled()) {
    el.remove();
    return;
  }
  el.innerHTML = '<span class="ad-tag">Ad</span> Banner ad space';
}
