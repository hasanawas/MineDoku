// Invite friends (referral bonus), the "Enjoying MineDoku?" rate prompt and
// the "New update!" pop-up. The last two use Google Play's own in-app review
// and in-app update screens, so they only run in the Android app.
import { REFERRAL, useReferral, referralReady, collectReferrals, shareInvite } from '../services/referral.js';
import { plugin, isNative } from '../services/native.js';
import { getCurrentUser, accountsEnabled, whenSignedIn } from '../services/auth.js';

let d = null; // openModal, modal, reveal, player, save, toast, play, refreshWallet, openHelp, esc
export function setupGrowth(deps) {
  d = deps;
}

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

// ---------- Invite friends ----------

// The Settings block: your code with Share, and (for new players) a box for a friend's code.
export function inviteHtml() {
  if (!accountsEnabled()) return '';
  const me = getCurrentUser();
  if (me.isGuest) return '';
  const p = d.player();
  const canEnter = !p.ref && p.level <= REFERRAL.enterUntilLevel;
  return `<div class="invite">
    <div class="invite-top">
      <span><strong>Invite friends</strong><span class="muted">You get ${REFERRAL.inviter.gold} gold + ${REFERRAL.inviter.diamonds} diamonds when a friend clears level 1</span></span>
      <button class="primary small" data-action="invite-share">Share</button>
    </div>
    <span class="muted player-id">Your code <b>${esc(me.username)}</b></span>
    ${canEnter ? `<form class="invite-form" data-ref-form>
      <input name="code" maxlength="20" autocomplete="off" autocapitalize="characters" placeholder="Friend's code (Miner…)" />
      <button class="ghost small" type="submit">Use code</button>
    </form>` : ''}
    ${p.ref && !p.ref.paid ? `<span class="muted">Code saved. Clear level 1 for ${REFERRAL.friend.gold} gold!</span>` : ''}
  </div>`;
}

export async function onShare() {
  const res = await shareInvite(getCurrentUser().username);
  if (res === 'copied') d.toast('Invite copied. Paste it to a friend!');
  else if (res === 'failed') d.toast('Could not share right now');
}

const ERRORS = {
  self: "That's your own code. Send it to a friend!",
  unknown: 'No miner has that code. Check the spelling',
  used: 'You already used a friend\'s code',
  offline: "Can't reach the mine office. Try again online",
};

async function payFriend() {
  const p = d.player();
  p.ref.paid = true;
  p.gold += REFERRAL.friend.gold;
  await d.save();
  d.refreshWallet();
  await d.reveal({ title: 'Friend bonus!', box: 'gift', pay: { gold: REFERRAL.friend.gold } });
}

document.addEventListener('submit', async (e) => {
  const form = e.target.closest?.('[data-ref-form]');
  if (!form) return;
  e.preventDefault();
  const code = form.elements.code.value.trim();
  if (!code) return;
  const button = form.querySelector('button');
  button.disabled = true;
  const p = d.player();
  const cleared = p.level > 1; // level 1 already done: pay right away
  const res = await useReferral(code, cleared);
  button.disabled = false;
  if (res !== 'ok') return d.toast(ERRORS[res] || ERRORS.offline);
  p.ref = { code: code.toUpperCase(), paid: false };
  await d.save();
  d.play('reward');
  if (cleared) {
    d.modal.close();
    await payFriend();
  } else {
    d.toast(`Code saved! Clear level 1 for ${REFERRAL.friend.gold} gold`);
    form.remove();
  }
});

// Called after a level is cleared.
export async function afterLevel(levelNumber) {
  const p = d.player();
  if (levelNumber === 1 && p.ref && !p.ref.paid) {
    await referralReady();
    await payFriend();
  }
}

// At start-up, once signed in: pay the inviter for every friend who made it.
export async function collectInvites() {
  await whenSignedIn();
  const n = await collectReferrals();
  if (!n) return;
  const pay = { gold: REFERRAL.inviter.gold * n, diamonds: REFERRAL.inviter.diamonds * n };
  const p = d.player();
  p.gold += pay.gold;
  p.diamonds += pay.diamonds;
  await d.save();
  d.refreshWallet();
  await d.whenIdle();
  await d.reveal({ title: n > 1 ? `${n} friends joined!` : 'Your friend joined!', box: 'gift', pay });
}

// ---------- Rate us ----------
// Asked after a clean win (no lives lost) from level 8, at most 3 times,
// at least 5 days apart, and never again after "Yes" or a second "Not really".
const RATE = { fromLevel: 8, gapDays: 5, maxAsks: 3 };
export function shouldAskRating(levelNumber, livesLost) {
  if (!isNative() || !plugin('AppReview')) return false;
  const p = d.player();
  const r = (p.rate ||= { asks: 0, at: 0, done: false, no: 0 });
  if (r.done || r.no >= 2 || r.asks >= RATE.maxAsks) return false;
  if (levelNumber < RATE.fromLevel || livesLost > 0) return false;
  return Date.now() - r.at > RATE.gapDays * 864e5;
}

export function askRating() {
  const r = d.player().rate;
  r.asks++;
  r.at = Date.now();
  d.save();
  d.openModal(`
    <h2>Enjoying MineDoku?</h2>
    <p class="muted">Your stars help other miners find the game.</p>
    <div class="win-actions">
      <button class="ghost" data-action="rate-no">Not really</button>
      <button class="primary" data-action="rate-yes">Yes! ★★★★★</button>
    </div>`);
}

export async function rateYes() {
  const r = d.player().rate;
  r.done = true;
  d.save();
  d.modal.close();
  try {
    await plugin('AppReview').requestReview();
  } catch {
    try {
      await plugin('AppReview').openAppStore();
    } catch {}
  }
}

export function rateNo() {
  d.player().rate.no++;
  d.save();
  d.openHelp(); // tell us what to fix instead
}

// ---------- New update ----------
// On start-up, Google Play is asked whether a newer build is out. If so, a
// game-style pop-up offers it. A build below minVersionCode in update.json
// (on the website) must update: the pop-up then has no "Later".
const UPDATE_URL = 'https://hasanawas.github.io/MineDoku/update.json';
const UPDATE_AVAILABLE = 2;
const DOWNLOADED = 11;

async function minVersion() {
  try {
    const ctl = new AbortController();
    setTimeout(() => ctl.abort(), 5000);
    const res = await fetch(UPDATE_URL, { cache: 'no-store', signal: ctl.signal });
    const json = await res.json();
    return Number(json.minVersionCode) || 0;
  } catch {
    return 0;
  }
}

export async function checkForUpdate() {
  const up = plugin('AppUpdate');
  if (!up) return;
  let info;
  try {
    info = await up.getAppUpdateInfo();
  } catch {
    return;
  }
  if (info?.updateAvailability !== UPDATE_AVAILABLE) return;
  const forced = Number(info.currentVersionCode) < (await minVersion());
  const p = d.player();
  // A normal update is offered once a day at most.
  if (!forced && Date.now() - (p.updAskAt || 0) < 864e5) return;
  p.updAskAt = Date.now();
  d.save();
  await d.whenIdle();
  d.openModal(`
    <div class="update-sheet${forced ? ' forced' : ''}">
      <div class="upd-badge">NEW</div>
      <h2>New update!</h2>
      <p class="muted">${forced ? 'This update fixes an important problem. Update to keep digging.' : 'Fresh fixes and treasures are waiting in the mine.'}</p>
      <div class="win-actions">
        ${forced ? '' : '<button class="ghost" data-action="close-modal">Later</button>'}
        <button class="primary" data-action="update-now" data-forced="${forced ? 1 : 0}">Update</button>
      </div>
    </div>`);
  if (forced) {
    // A forced update can't be closed with Back.
    d.modal.addEventListener('cancel', (e) => e.preventDefault(), { once: true });
  }
}

export async function updateNow(forced) {
  const up = plugin('AppUpdate');
  if (!up) return;
  try {
    const info = await up.getAppUpdateInfo();
    if (forced || !info.flexibleUpdateAllowed) {
      if (info.immediateUpdateAllowed) await up.performImmediateUpdate();
      else await up.openAppStore();
      return;
    }
    d.modal.close();
    d.toast('Downloading the update…');
    await up.addListener?.('onFlexibleUpdateStateChange', async (s) => {
      if (s.installStatus === DOWNLOADED) {
        d.toast('Update ready. Restarting…');
        setTimeout(() => up.completeFlexibleUpdate().catch(() => {}), 1200);
      }
    });
    await up.startFlexibleUpdate();
  } catch {
    try {
      await up.openAppStore();
    } catch {}
  }
}
