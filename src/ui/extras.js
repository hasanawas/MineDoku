// The screens for the daily, weekly and monthly extras (rules in
// src/core/challenges.js): side buttons on the home screen, the Challenges
// hub (Daily / Weekly / Event / Trophies), the lucky wheel, the free gift,
// bonus chests, the mystery cart and the daily login calendar.
//
// app.js hands over what these screens need with setupExtras(ctx).
import { MYSTERY_CART } from './mystery-cart.js';
import {
  dayKey, weekKey, lastWeekKey, isWeekend, msToTomorrow, msToNextWeek, formatWait,
  isOpen, UNLOCKS, waiting, extraAdsLeft, useExtraAd,
  dailyDigPlan, dailyDigDone, DAILY_DIG_PAY, bossPlan, bossTriesLeft, bossState, BOSS_PAY,
  dailyTasks, TASK_BY_ID, taskDone, claimTask, finishTaskNow, claimAllTasksBonus, ALL_TASKS_BONUS, record,
  streakMissed, saveStreak,
  WHEEL, freeSpinReady, spinWheel, spinMsLeft, freeTimerMs,
  giftMsLeft, giftPay, claimGift,
  CHEST_SLOTS, openChest,
  mysteryPay, MYSTERY_GAP_MS,
  TRACK, TRACK_STEP_POINTS, weekState, trackSteps, claimTrackStep, trackAdStep,
  GOLD_RUSH, currentEvent, eventState, EVENT_TRACK, claimEventStep, EVENTS_ON,
  ACHIEVEMENTS, achievementStatus, claimAchievement, ACHIEVEMENT_PAY,
} from '../core/challenges.js';
import { DAILY_CHEST, dailyStatus, claimDaily, addReward } from '../core/economy.js';
import { TREASURE_BY_ID } from '../core/treasures.js';
import { weekBoard } from '../services/leaderboard.js';
import { mixBoard } from '../core/bots.js';
import { getCurrentUser } from '../services/auth.js';
import { petRailButton } from './pet-ui.js';

let ctx = null;
export function setupExtras(c) {
  ctx = c;
}
const P = () => ctx.player();
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

// ---------- Little pictures ----------
const svg = (body, vb = '0 0 48 48') => `<svg viewBox="${vb}" aria-hidden="true">${body}</svg>`;
export const XI = {
  calendar: svg('<rect x="7" y="10" width="34" height="31" rx="6" fill="#fff4dd" stroke="#3a2412" stroke-width="3.5"/><path d="M7 16a6 6 0 0 1 6-6h22a6 6 0 0 1 6 6v5H7z" fill="#ff5a4e" stroke="#3a2412" stroke-width="3.5" stroke-linejoin="round"/><path d="M16 6v8M32 6v8" stroke="#3a2412" stroke-width="4" stroke-linecap="round"/><path d="M17 30l5 5 9-10" fill="none" stroke="#1ea862" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/>'),
  wheel: svg('<circle cx="24" cy="25" r="18" fill="#fff4dd" stroke="#3a2412" stroke-width="3.5"/><path d="M24 25 24 7A18 18 0 0 1 39.6 16Z" fill="#ff5a4e"/><path d="M24 25 39.6 16A18 18 0 0 1 39.6 34Z" fill="#ffd23f"/><path d="M24 25 39.6 34A18 18 0 0 1 24 43Z" fill="#4ec3ff"/><path d="M24 25 24 43A18 18 0 0 1 8.4 34Z" fill="#7be08a"/><path d="M24 25 8.4 34A18 18 0 0 1 8.4 16Z" fill="#b48bff"/><path d="M24 25 8.4 16A18 18 0 0 1 24 7Z" fill="#ff9a3c"/><circle cx="24" cy="25" r="18" fill="none" stroke="#3a2412" stroke-width="3.5"/><circle cx="24" cy="25" r="4.5" fill="#fff4dd" stroke="#3a2412" stroke-width="3"/><path d="M18 2h12l-6 9z" fill="#fff4dd" stroke="#3a2412" stroke-width="3" stroke-linejoin="round"/>'),
  gift: svg('<rect x="8" y="20" width="32" height="22" rx="4" fill="#ff5a8a" stroke="#3a2412" stroke-width="3.5"/><rect x="5" y="14" width="38" height="9" rx="3" fill="#ff7aa5" stroke="#3a2412" stroke-width="3.5"/><path d="M24 14v28" stroke="#ffd23f" stroke-width="6"/><path d="M24 14v28" stroke="#3a2412" stroke-width="1.5" opacity=".3"/><path d="M24 14c-4-9-14-9-12-3 1 3 7 3 12 3zM24 14c4-9 14-9 12-3-1 3-7 3-12 3z" fill="#ffd23f" stroke="#3a2412" stroke-width="3" stroke-linejoin="round"/>'),
  chest: svg('<path d="M6 22h36v18a3 3 0 0 1-3 3H9a3 3 0 0 1-3-3z" fill="#b8692e" stroke="#3a2412" stroke-width="3.5" stroke-linejoin="round"/><path d="M6 22v-4a12 12 0 0 1 12-12h12a12 12 0 0 1 12 12v4z" fill="#d88a3e" stroke="#3a2412" stroke-width="3.5" stroke-linejoin="round"/><path d="M6 24h36" stroke="#ffd23f" stroke-width="4"/><path d="M14 8v35M34 8v35" stroke="#ffd23f" stroke-width="3.5"/><rect x="20" y="20" width="8" height="10" rx="2" fill="#ffd23f" stroke="#3a2412" stroke-width="3"/>'),
  flag: svg('<path d="M11 44V6" stroke="#3a2412" stroke-width="4" stroke-linecap="round"/><path d="M12 8h26l-6 8 6 8H12z" fill="#4ec3ff" stroke="#3a2412" stroke-width="3.5" stroke-linejoin="round"/><path d="M19 12l2 3.5 4 .6-3 2.8.7 4-3.7-2-3.7 2 .7-4-3-2.8 4-.6z" fill="#fff4dd"/>'),
  star: svg('<path d="M24 4l6 13 14 1.6-10.5 9.6 3 14L24 35l-12.5 7.2 3-14L4 18.6 18 17z" fill="#ffd23f" stroke="#3a2412" stroke-width="3.5" stroke-linejoin="round"/><path d="M19 19l5-9" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".7"/>'),
  trophy: svg('<path d="M14 6h20v12a10 10 0 0 1-20 0z" fill="#ffc83a" stroke="#3a2412" stroke-width="3.5" stroke-linejoin="round"/><path d="M14 10H7a7 7 0 0 0 8 11M34 10h7a7 7 0 0 1-8 11" fill="none" stroke="#3a2412" stroke-width="3.5"/><path d="M24 28v7" stroke="#3a2412" stroke-width="4"/><path d="M15 42h18v-4a3 3 0 0 0-3-3H18a3 3 0 0 0-3 3z" fill="#b8692e" stroke="#3a2412" stroke-width="3.5" stroke-linejoin="round"/><path d="M19 10v8" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".7"/>'),
  skull: svg('<path d="M24 5c10 0 17 7 17 16 0 6-3 9-6 11v6a3 3 0 0 1-3 3H16a3 3 0 0 1-3-3v-6c-3-2-6-5-6-11C7 12 14 5 24 5z" fill="#e9e1d2" stroke="#3a2412" stroke-width="3.5" stroke-linejoin="round"/><circle cx="17" cy="21" r="5" fill="#3a2412"/><circle cx="31" cy="21" r="5" fill="#3a2412"/><path d="M24 26l-3 5h6z" fill="#3a2412"/><path d="M19 41v-5M24 41v-5M29 41v-5" stroke="#3a2412" stroke-width="2.5"/>'),
  pick: svg('<path d="M16 16 40 40" stroke="#3a2412" stroke-width="7" stroke-linecap="round"/><path d="M16 16 40 40" stroke="#c98a4b" stroke-width="3.5" stroke-linecap="round"/><path d="M4 30Q8 8 30 4l-3 6Q14 14 10 27z" fill="#c9d2da" stroke="#3a2412" stroke-width="3" stroke-linejoin="round"/>'),
  cart: svg('<path d="M12 6c3-3 7-2 9 0 3-3 8-3 10 0 3-2 7 0 7 3H10c0-1 1-2 2-3z" fill="#ffc83a" stroke="#3a2412" stroke-width="2.5"/><path d="M24 0l4 4-4 5-4-5z" fill="#7fd6ff" stroke="#0d3e6a" stroke-width="1.8"/><path d="M3 9h42l-5 18H8z" fill="#7a4a28" stroke="#3a2412" stroke-width="3.5" stroke-linejoin="round"/><path d="M6 16h36" stroke="#5a3418" stroke-width="2.5"/><circle cx="14" cy="30" r="5" fill="#555c63" stroke="#2a2f35" stroke-width="3"/><circle cx="34" cy="30" r="5" fill="#555c63" stroke="#2a2f35" stroke-width="3"/>', '0 -2 48 38'),
  lock: svg('<rect x="10" y="21" width="28" height="21" rx="5" fill="#9aa3ab" stroke="#3a2412" stroke-width="3.5"/><path d="M16 21v-6a8 8 0 0 1 16 0v6" fill="none" stroke="#3a2412" stroke-width="4"/>'),
  check: svg('<circle cx="24" cy="24" r="19" fill="#1ea862" stroke="#0b4a2a" stroke-width="3.5"/><path d="M15 25l6 6 12-13" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>'),
  rush: svg('<circle cx="24" cy="24" r="18" fill="#ffc83a" stroke="#3a2412" stroke-width="3.5"/><circle cx="24" cy="24" r="12" fill="none" stroke="#b8692e" stroke-width="2.5"/><path d="M27 12 18 26h7l-3 10 9-14h-7z" fill="#fff4dd" stroke="#3a2412" stroke-width="2.5" stroke-linejoin="round"/>'),
};
// The event token: a little gem in the month's colour.
const tokenIcon = (color) => svg(`<circle cx="24" cy="24" r="20" fill="${color}" stroke="#3a2412" stroke-width="3.5"/><circle cx="24" cy="24" r="14" fill="none" stroke="#fff" stroke-width="2" opacity=".55"/><path d="M24 11l3.4 8.2 8.6.7-6.6 5.6 2 8.5L24 29.4 16.6 34l2-8.5L12 19.9l8.6-.7z" fill="#fff" stroke="#3a2412" stroke-width="2" stroke-linejoin="round"/>`);

const adTag = '<span class="rw-ad-tag">AD</span>';

// A payout as little icons and numbers.
export function payHtml(pay = {}) {
  const parts = [];
  if (pay.gold) parts.push(`<span class="xp"><span class="item-icon">${ctx.icons.gold}</span>${pay.gold}</span>`);
  if (pay.diamonds) parts.push(`<span class="xp"><span class="item-icon">${ctx.icons.diamond}</span>${pay.diamonds}</span>`);
  if (pay.compasses) parts.push(`<span class="xp"><span class="item-icon">${ctx.icons.compass}</span>${pay.compasses}</span>`);
  if (pay.maps) parts.push(`<span class="xp"><span class="item-icon">${ctx.icons.map}</span>${pay.maps}</span>`);
  if (pay.fragment) parts.push(`<span class="xp myth">Mythical fragment</span>`);
  if (pay.treasure) parts.push(`<span class="xp"><img class="xp-img" src="${ctx.artUrl(pay.treasure)}" alt="" />${esc(TREASURE_BY_ID[pay.treasure].name)}</span>`);
  return parts.join('');
}
const payWords = (pay) => ctx.describeReward(pay) + (pay.treasure ? `${ctx.describeReward(pay) ? ', ' : ''}a ${TREASURE_BY_ID[pay.treasure].name}` : '');

async function afterPay(pay, words) {
  await ctx.save();
  ctx.refreshWallet();
  ctx.play('reward');
  if (words) ctx.toast(words);
  refreshRails();
}

// Watches a rewarded ad for one of these features. True if it was watched to the end
// and today's limit for this kind wasn't used up.
async function watch(kind) {
  if (!ctx.adsEnabled() || extraAdsLeft(P(), dayKey(), kind) <= 0) return false;
  const wasOpen = ctx.modal.open;
  if (wasOpen) ctx.modal.close();
  const watched = await ctx.showRewarded(kind);
  if (!watched) return false;
  useExtraAd(P(), dayKey(), kind);
  return true;
}

// ---------- Home side buttons ----------

function railButton(id, icon, label, { dot = false, count = 0, sub = '', cls = '' } = {}) {
  return `<button class="xr-btn ${cls}" data-action="x-${id}" aria-label="${esc(label)}">
    <span class="xr-icon">${icon}</span>
    <span class="xr-word">${esc(sub || label)}</span>
    ${count ? `<span class="xr-count">${count}</span>` : dot ? '<span class="xr-dot"></span>' : ''}
  </button>`;
}

export function railsHtml() {
  const p = P();
  const w = waiting(p);
  const now = Date.now();
  const left = [];
  const right = [];
  // Hasan (2026-12-09): Daily, Weekly and Trophies sit behind ONE Challenges button.
  left.push(railButton('challenges', XI.trophy, 'Challenges', { dot: w.calendar || w.dig || w.tasks || w.track || w.boss || w.trophies }));
  if (isOpen(p, 'wheel')) {
    const ms = spinMsLeft(p, now);
    left.push(railButton('wheel', XI.wheel, 'Spin', { dot: w.wheel, sub: ms ? formatWait(ms) : 'Spin', cls: ms ? 'waiting' : 'ready' }));
  }
  if (isOpen(p, 'gift')) {
    const ms = giftMsLeft(p, now);
    left.push(railButton('gift', XI.gift, 'Free gift', { dot: !ms, sub: ms ? formatWait(ms) : 'Gift', cls: ms ? 'waiting' : 'ready' }));
  }
  if (isOpen(p, 'chests') || w.chestCount) left.push(railButton('chests', XI.chest, 'Chests', { count: w.chests, dot: false, sub: `${w.chestCount}/${CHEST_SLOTS}` }));
  const petBtn = petRailButton();
  if (petBtn) right.push(petBtn);
  if (isOpen(p, 'event')) {
    const ev = currentEvent();
    right.push(`<button class="xr-btn event" data-action="x-event" aria-label="${esc(ev.name)}" style="--ev:${ev.color}">
      <span class="xr-icon">${tokenIcon(ev.color)}</span><span class="xr-word">Event</span>${w.event ? '<span class="xr-dot"></span>' : ''}</button>`);
  }
  if (isWeekend()) right.push(`<button class="xr-btn rush" data-action="x-weekly" aria-label="Weekend Gold Rush: mines pay 1.5 times gold"><span class="xr-icon">${XI.rush}</span><span class="xr-word">Rush ×1.5</span></button>`);
  return `<div class="x-rail left">${left.join('')}</div><div class="x-rail right">${right.join('')}</div>`;
}

export function refreshRails() {
  const host = document.getElementById('x-rails');
  if (host) host.innerHTML = railsHtml();
  placeRails();
}

// Keeps the side buttons clear of everything else on the home screen: they
// start below the top bar and the season ribbon, and get smaller (then tighter)
// when the phone is short or the text is scaled up, so they never reach the
// Double tap hint or the bottom buttons.
// A long label (like "Challenges") shrinks until it sits inside its button.
function fitWords(host) {
  for (const word of host.querySelectorAll('.xr-word')) {
    word.style.fontSize = '';
    const room = word.parentElement.clientWidth - 8;
    const w = word.scrollWidth;
    if (w > room) word.style.fontSize = `${(parseFloat(getComputedStyle(word).fontSize) * room) / w}px`;
  }
}

export function placeRails() {
  const host = document.getElementById('x-rails');
  if (!host) return;
  host.classList.remove('tight', 'tighter');
  const bar = document.querySelector('.topbar');
  const rib = document.querySelector('.season-ribbon');
  let top = 0;
  for (const el of [bar, rib]) if (el) top = Math.max(top, el.getBoundingClientRect().bottom);
  host.style.setProperty('--rail-top', `${Math.round(top + 16)}px`);
  const floor = Math.min(
    ...[document.getElementById('tap-hint'), document.querySelector('.landing-bar')]
      .filter(Boolean)
      .map((el) => el.getBoundingClientRect().top),
    innerHeight,
  ) - 10;
  fitWords(host);
  const lowest = () => Math.max(...[...host.querySelectorAll('.x-rail')].map((r) => r.getBoundingClientRect().bottom));
  if (lowest() > floor) host.classList.add('tight');
  if (lowest() > floor) host.classList.add('tighter');
  if (host.classList.contains('tight')) fitWords(host);
}
addEventListener('resize', () => placeRails());
document.fonts?.ready.then(() => placeRails());
// The gift and spin timers on the home screen count down.
setInterval(() => {
  if (!ctx || !document.body.classList.contains('on-landing')) return;
  const now = Date.now();
  const timers = [['x-gift', giftMsLeft(P(), now), 'Gift'], ['x-wheel', spinMsLeft(P(), now), 'Spin']];
  for (const [id, ms, word] of timers) {
    const btn = document.querySelector(`[data-action="${id}"] .xr-word`);
    if (btn && btn.textContent !== (ms ? formatWait(ms) : word)) return refreshRails();
  }
}, 1000);

// ---------- Daily login calendar ----------

function calendarHtml() {
  const p = P();
  const day = dayKey();
  const st = dailyStatus(p, day);
  const missed = st.available && streakMissed(p, day);
  // Which day of the 7 we're on, and which are already collected.
  const current = st.available ? st.day : p.daily.streak;
  const cells = DAILY_CHEST.map((pay, k) => {
    const n = k + 1;
    const got = st.available ? n < current : n <= current;
    const now = st.available && n === current;
    return `<li class="xc-day ${got ? 'got' : ''} ${now ? 'now' : ''} ${n === 7 ? 'big' : ''}">
      <span class="xc-dn">Day ${n}</span>
      <span class="xc-dp">${got ? XI.check : n === 7 ? XI.chest + payHtml(pay) : payHtml(pay)}</span>
    </li>`;
  }).join('');
  let action = `<p class="muted small xc-center">Come back in ${formatWait(msToTomorrow())} for day ${(current % 7) + 1}.</p>`;
  if (st.available) {
    action = `<div class="xc-row-btns">
      <button class="primary" data-action="x-claim-day">Claim day ${current}</button>
      ${missed && ctx.adsEnabled() && extraAdsLeft(p, day, 'streak') > 0 ? `<button class="x-ad" data-action="x-save-streak">${adTag}Save my ${p.daily.streak}-day streak</button>` : ''}
    </div>
    ${missed ? `<p class="muted small xc-center">You missed yesterday. Watch an ad to keep your streak, or start again from day 1.</p>` : ''}`;
  }
  return `<ol class="xc-cal">${cells}</ol>${action}`;
}

// Once a day, the calendar greets the player on the home screen.
export function maybeDailyWelcome() {
  const p = P();
  if (p.isNew || ctx.modal.open) return;
  const day = dayKey();
  if (p.daily?.last === day || localStorage.getItem('minedoku.calendarShown') === day) return;
  localStorage.setItem('minedoku.calendarShown', day);
  ctx.openModal(`<div class="x-sheet">
    <h2>Daily reward</h2>
    <p class="muted xc-center">Log in every day for bigger rewards. Day 7 is a big chest!</p>
    <div id="x-cal">${calendarHtml()}</div>
    <div class="win-actions"><button class="ghost" data-action="close-modal">Later</button></div>
  </div>`);
}

async function claimDay(inHub) {
  const got = claimDaily(P(), dayKey());
  if (!got) return;
  await afterPay(got.reward);
  return showPayout(`Day ${got.day} reward!`, got.reward, got.day === 7 ? 'chest' : 'gift', inHub ? 'x-daily' : '');
}

// ---------- The Challenges hub ----------

const TABS = [
  { id: 'daily', name: 'Daily' },
  { id: 'weekly', name: 'Weekly' },
  { id: 'event', name: 'Event' },
  { id: 'trophies', name: 'Trophies' },
].filter((t) => t.id !== 'event' || EVENTS_ON);
let hubTab = 'daily';

export function openHub(tab = hubTab) {
  hubTab = tab;
  const w = waiting(P());
  const dots = { daily: w.calendar || w.dig || w.tasks, weekly: w.track || w.boss, event: w.event, trophies: w.trophies };
  const body = { daily: dailyTab, weekly: weeklyTab, event: eventTab, trophies: trophiesTab }[tab]();
  ctx.openModal(`<div class="x-sheet x-hub tab-sheet">
    <nav class="shop-tabs x-tabs" role="tablist">
      ${TABS.map((t) => `<button role="tab" class="${t.id === tab ? 'active' : ''}" aria-selected="${t.id === tab}" data-action="x-tab" data-tab="${t.id}">${t.name}${dots[t.id] && t.id !== tab ? '<i class="xt-dot"></i>' : ''}</button>`).join('')}
    </nav>
    <div class="x-scroll">${body}</div>
    <div class="win-actions"><button class="primary" data-action="close-modal">Done</button></div>
  </div>`);
  if (tab === 'weekly') loadBoard();
}

const locked = (feature, what) => `<div class="x-card locked"><span class="x-ic">${XI.lock}</span><div><strong>${what}</strong><span class="muted small">Opens at level ${UNLOCKS[feature]}</span></div></div>`;

function dailyTab() {
  const p = P();
  const day = dayKey();
  let html = `<h3>Login calendar</h3>${calendarHtml()}`;
  // Daily Dig
  html += '<h3>Daily Dig</h3>';
  if (!isOpen(p, 'dailyDig')) html += locked('dailyDig', 'Daily Dig');
  else {
    const done = dailyDigDone(p, day);
    html += `<div class="x-card dig ${done ? 'done' : ''}">
      <span class="x-ic">${XI.pick}</span>
      <div><strong>Today's puzzle</strong><span class="muted small">The same mine for every miner today. ${done ? 'Done! New one in ' + formatWait(msToTomorrow()) : ''}</span>
      <span class="x-pay">${payHtml(DAILY_DIG_PAY)}</span></div>
      ${done ? `<span class="x-ic small">${XI.check}</span>` : '<button class="primary small" data-action="x-play-dig">Play</button>'}
    </div>`;
  }
  // Tasks
  html += '<h3>Daily tasks</h3>';
  if (!isOpen(p, 'tasks')) html += locked('tasks', 'Daily tasks');
  else {
    const tasks = dailyTasks(p, day);
    const adLeft = ctx.adsEnabled() && extraAdsLeft(p, day, 'task') > 0;
    html += '<ul class="x-list">';
    for (const t of tasks.list) {
      const def = TASK_BY_ID[t.id];
      const done = taskDone(t);
      let btn = '';
      if (t.claimed) btn = `<span class="x-ic small">${XI.check}</span>`;
      else if (done) btn = `<button class="primary small" data-action="x-claim-task" data-id="${t.id}">Claim</button>`;
      else if (adLeft) btn = `<button class="small x-ad" data-action="x-ad-task" data-id="${t.id}">${adTag}Finish</button>`;
      html += `<li class="x-task ${t.claimed ? 'claimed' : ''}">
        <div><strong>${esc(def.text)}</strong>
          <span class="x-bar"><i style="width:${Math.round((100 * t.n) / def.goal)}%"></i><b>${t.n}/${def.goal}</b></span>
          <span class="x-pay">${payHtml(def.pay)}</span></div>
        ${btn}</li>`;
    }
    html += '</ul>';
    const all = tasks.list.every((t) => t.claimed);
    html += `<div class="x-card bonus ${tasks.bonus ? 'done' : ''}"><span class="x-ic">${XI.gift}</span>
      <div><strong>All 3 done</strong><span class="x-pay">${payHtml(ALL_TASKS_BONUS)}</span></div>
      ${tasks.bonus ? `<span class="x-ic small">${XI.check}</span>` : `<button class="small ${all ? 'primary' : ''}" data-action="x-task-bonus" ${all ? '' : 'disabled'}>Claim</button>`}</div>
      <p class="muted small xc-center">New tasks in ${formatWait(msToTomorrow())}</p>`;
  }
  return html;
}

function weeklyTab() {
  const p = P();
  const day = dayKey();
  const week = weekKey();
  let html = '';
  // Weekend Gold Rush
  html += `<div class="x-card rush ${isWeekend() ? 'on' : ''}"><span class="x-ic">${XI.rush}</span><div>
    <strong>Weekend Gold Rush</strong>
    <span class="muted small">${isWeekend() ? `On now! Every mine pays ×${GOLD_RUSH} gold, and the ad on the reward screen makes it ×3.` : 'Saturday and Sunday: every mine pays ×1.5 gold.'}</span></div></div>`;
  // Boss mine
  html += '<h3>Boss mine</h3>';
  if (!isOpen(p, 'boss')) html += locked('boss', 'Boss mine');
  else {
    const b = bossState(p, week);
    const tries = bossTriesLeft(p, week);
    let btn;
    if (b.done) btn = `<span class="x-ic small">${XI.check}</span>`;
    else if (tries > 0) btn = '<button class="primary small" data-action="x-play-boss">Fight</button>';
    else if (ctx.adsEnabled() && extraAdsLeft(p, day, 'boss') > 0) btn = `<button class="small x-ad" data-action="x-ad-boss">${adTag}1 more try</button>`;
    else btn = '<span class="muted small">No tries left</span>';
    html += `<div class="x-card boss ${b.done ? 'done' : ''}"><span class="x-ic">${XI.skull}</span><div>
      <strong>This week's boss</strong>
      <span class="muted small">A huge Solid Rock mine. ${b.done ? 'Beaten!' : `${tries} ${tries === 1 ? 'try' : 'tries'} left.`} New boss in ${formatWait(msToNextWeek())}.</span>
      <span class="x-pay">${payHtml(BOSS_PAY)}</span></div>${btn}</div>`;
  }
  // Weekly track
  html += '<h3>Weekly challenge</h3>';
  if (!isOpen(p, 'track')) html += locked('track', 'Weekly challenge');
  else {
    const ws = weekState(p, week);
    const steps = trackSteps(p, week);
    const into = steps >= TRACK.length ? TRACK_STEP_POINTS : ws.pts % TRACK_STEP_POINTS;
    html += `<p class="muted small">Clear mines, finish tasks, the Daily Dig and the boss to fill it. Ends in ${formatWait(msToNextWeek())}.</p>
      <ol class="x-track">${TRACK.map((pay, k) => `<li class="${k < ws.claimed ? 'got' : k < steps ? 'ready' : ''} ${k === TRACK.length - 1 ? 'last' : ''}"><span class="xt-n">${k + 1}</span><span class="xt-pay">${k < ws.claimed ? XI.check : payHtml(pay)}</span></li>`).join('')}</ol>
      <span class="x-bar wide"><i style="width:${Math.round((100 * into) / TRACK_STEP_POINTS)}%"></i><b>${steps >= TRACK.length ? 'Complete!' : `Step ${steps + 1}: ${into}/${TRACK_STEP_POINTS}`}</b></span>
      <div class="xc-row-btns">
        ${ws.claimed < steps ? '<button class="primary" data-action="x-claim-track">Claim step</button>' : ''}
        ${ctx.adsEnabled() && ws.adDay !== day && steps < TRACK.length ? `<button class="x-ad" data-action="x-ad-track">${adTag}+1 step</button>` : ''}
      </div>`;
  }
  // Leaderboard
  html += `<h3>Leaderboard</h3><p class="muted small">Most mines cleared this week. Top 3 win 10 diamonds and a crown, top 10 win 5 diamonds.</p><div id="x-board" class="x-board"><p class="muted small xc-center">Loading…</p></div>`;
  return html;
}

async function loadBoard() {
  const p = P();
  const server = isOpen(p, 'leaderboard') ? await weekBoard(weekKey()) : null;
  const el = document.getElementById('x-board');
  if (!el) return;
  if (!isOpen(p, 'leaderboard')) {
    el.innerHTML = `<p class="muted small xc-center">Opens at level ${UNLOCKS.leaderboard}.</p>`;
    return;
  }
  // Only Miner IDs are shown, for everyone (Hasan 2026-12-10). The player's
  // own row comes from this phone, so it is up to date even offline.
  const me = getCurrentUser();
  const myName = me.isGuest ? 'You' : me.username;
  const mine = { name: myName, levels: weekState(p, weekKey()).levels || 0, title: p.title || null, crown: !!p.crown, me: true };
  const others = (server || []).filter((r) => !r.me);
  const [y, m, d] = weekKey().split('-').map(Number);
  const rows = mixBoard([...others, mine], new Date(y, m - 1, d));
  el.innerHTML = `<ol class="x-ranks">${rows
    .map((r) => `<li class="${r.me ? 'me' : ''} ${r.rank <= 3 ? `top r${r.rank}` : ''}"><span class="xr-rank">${r.rank}</span><span class="xr-name">${r.crown ? '<span class="xr-crown">♛</span>' : ''}${esc(r.name)}${r.title ? `<i>${esc(r.title)}</i>` : ''}</span><b>${r.levels}</b></li>`)
    .join('')}</ol>`;
}

// Last week's place pays once, the first time the game is opened in a new week.
export async function payLastWeek() {
  const p = P();
  const last = lastWeekKey();
  if (p.rankPaid === last || !isOpen(p, 'leaderboard')) return;
  const rows = await weekBoard(last);
  if (!rows) return; // offline: try next time
  p.rankPaid = last;
  const me = rows.find((r) => r.me);
  if (me && me.rank <= 10) {
    const top3 = me.rank <= 3;
    const pay = { diamonds: top3 ? 10 : 5 };
    addReward(p, pay);
    if (top3) p.crown = true;
    await afterPay(pay, `Last week you were #${me.rank} on the leaderboard: +${pay.diamonds} diamonds${top3 ? ' and a crown' : ''}!`);
  } else await ctx.save();
}

function eventTab() {
  const p = P();
  if (!isOpen(p, 'event')) return locked('event', 'Monthly event');
  const ev = currentEvent();
  const e = eventState(p);
  const next = EVENT_TRACK[e.claimed];
  return `<div class="x-event" style="--ev:${ev.color}">
    <span class="xe-token">${tokenIcon(ev.color)}</span>
    <h3>${esc(ev.name)}</h3>
    <p class="muted small">Collect ${esc(ev.token)}s: 2 for every mine, +1 with no power-ups, 6 for the Daily Dig, 12 for the boss. Ends in ${formatWait(ev.endsIn)}.</p>
    <p class="xe-count"><span class="item-icon">${tokenIcon(ev.color)}</span>${e.tokens}</p>
  </div>
  <ol class="x-steps">${EVENT_TRACK.map((s, k) => `<li class="${k < e.claimed ? 'got' : e.tokens >= s.at ? 'ready' : ''}">
    <span class="xs-at"><span class="item-icon">${tokenIcon(ev.color)}</span>${s.at}</span>
    <span class="x-pay">${payHtml(s.pay)}${s.title ? `<span class="xp title">Title: ${esc(ev.title)}</span>` : ''}</span>
    ${k < e.claimed ? `<span class="x-ic small">${XI.check}</span>` : ''}
  </li>`).join('')}</ol>
  <div class="xc-row-btns">${next && e.tokens >= next.at ? '<button class="primary" data-action="x-claim-event">Claim</button>' : ''}</div>
  ${p.titles?.length ? `<p class="muted small xc-center">Your titles: ${p.titles.map(esc).join(', ')}</p>` : ''}`;
}

function trophiesTab() {
  const p = P();
  const adOk = ctx.adsEnabled() && extraAdsLeft(p, dayKey(), 'achieve2x') > 0;
  // Ready to claim first, then the closest to done (Hasan 2026-12-13);
  // fully finished trophies go last.
  const rank = (a) => {
    const s = achievementStatus(p, a);
    if (s.ready) return 2;
    if (s.done) return -1;
    return Math.min(0.999, s.have / s.goal);
  };
  const sorted = ACHIEVEMENTS.map((a, i) => ({ a, i, r: rank(a) })).sort((x, y) => y.r - x.r || x.i - y.i).map((x) => x.a);
  return `<ul class="x-list">${sorted.map((a) => {
    const s = achievementStatus(p, a);
    const pay = ACHIEVEMENT_PAY(s.tier);
    const stars = a.tiers.map((_, k) => `<i class="${k < s.claimed ? 'on' : ''}">★</i>`).join('');
    let btn = '';
    if (s.ready) btn = `<span class="x-btns"><button class="primary small" data-action="x-claim-ach" data-id="${a.id}">Claim</button>${adOk ? `<button class="small x-ad" data-action="x-claim-ach" data-id="${a.id}" data-double="1">${adTag}×2</button>` : ''}</span>`;
    else if (s.done) btn = `<span class="x-ic small">${XI.trophy}</span>`;
    return `<li class="x-task ach ${s.done ? 'claimed' : ''}"><div>
      <strong>${esc(a.name)} <span class="x-stars">${stars}</span></strong>
      <span class="muted small">${esc(a.note)}</span>
      ${s.done ? '' : `<span class="x-bar"><i style="width:${Math.min(100, Math.round((100 * s.have) / s.goal))}%"></i><b>${Math.min(s.have, s.goal)}/${s.goal}</b></span><span class="x-pay">${payHtml(pay)}</span>`}
    </div>${btn}</li>`;
  }).join('')}</ul>`;
}

// ---------- Lucky wheel ----------
const WHEEL_COLOURS = ['#ff5a4e', '#4ec3ff', '#ffd23f', '#b48bff', '#ff9a3c', '#7be08a', '#ff7aa5', '#ffffff'];
let wheelTurn = 0;
function wheelSvg() {
  const n = WHEEL.length;
  const r = 100;
  const seg = (k) => {
    const a0 = ((k - 0.5) / n) * Math.PI * 2 - Math.PI / 2;
    const a1 = ((k + 0.5) / n) * Math.PI * 2 - Math.PI / 2;
    return `<path d="M0 0L${(Math.cos(a0) * r).toFixed(2)} ${(Math.sin(a0) * r).toFixed(2)}A${r} ${r} 0 0 1 ${(Math.cos(a1) * r).toFixed(2)} ${(Math.sin(a1) * r).toFixed(2)}Z" fill="${WHEEL_COLOURS[k]}" stroke="#3a2412" stroke-width="3"/>`;
  };
  const label = (k) => {
    const pay = WHEEL[k].pay;
    const [key, v] = Object.entries(pay)[0];
    const icon = { gold: ctx.icons.gold, diamonds: ctx.icons.diamond, compasses: ctx.icons.compass, maps: ctx.icons.map }[key];
    return `<g transform="rotate(${(k * 360) / n}) translate(0 -64)"><foreignObject x="-17" y="-20" width="34" height="34"><div xmlns="http://www.w3.org/1999/xhtml" class="xw-ico">${icon}</div></foreignObject><text y="28" text-anchor="middle">${v}</text></g>`;
  };
  return `<svg class="xw-svg" viewBox="-110 -110 220 220"><g class="xw-rot" style="transform:rotate(${wheelTurn}deg)">${WHEEL.map((_, k) => seg(k)).join('')}${WHEEL.map((_, k) => label(k)).join('')}<circle r="${r}" fill="none" stroke="#3a2412" stroke-width="6"/></g><circle r="16" fill="#ffd23f" stroke="#3a2412" stroke-width="5"/></svg>`;
}
function openWheel() {
  const p = P();
  const day = dayKey();
  const now = Date.now();
  const free = freeSpinReady(p, now);
  const wait = spinMsLeft(p, now);
  const adLeft = extraAdsLeft(p, day, 'wheel');
  ctx.openModal(`<div class="x-sheet">
    <h2>Lucky wheel</h2>
    <div class="xw"><span class="xw-pin">${svg('<path d="M4 4h40L24 44z" fill="#fff4dd" stroke="#3a2412" stroke-width="4" stroke-linejoin="round"/>')}</span>${wheelSvg()}</div>
    <div class="xc-row-btns" id="xw-btns">
      ${free ? '<button class="primary" data-action="x-spin">Free spin</button>' : ''}
      ${!free && ctx.adsEnabled() && adLeft > 0 ? `<button class="primary x-ad" data-action="x-spin-ad">${adTag}Spin again (${adLeft} left)</button>` : ''}
    </div>
    <p class="muted small xc-center">${free ? `A free spin every ${everyWords(p)}.` : `Free spin again in ${formatWait(wait)}.`}</p>
    <div class="win-actions"><button class="ghost" data-action="close-modal">Close</button></div>
  </div>`);
}
async function doSpin(viaAd) {
  const p = P();
  const day = dayKey();
  if (viaAd) {
    if (!(await watch('wheel'))) return openWheel();
    openWheel();
  }
  const i = spinWheel(p, Date.now(), Math.random(), { free: !viaAd });
  if (i < 0) return;
  record(p, 'spin');
  document.getElementById('xw-btns')?.replaceChildren();
  const seg = 360 / WHEEL.length;
  const target = 360 - i * seg;
  wheelTurn = wheelTurn - (wheelTurn % 360) + 360 * 5 + target + (Math.random() - 0.5) * seg * 0.6;
  const rot = document.querySelector('.xw-rot');
  ctx.play('roll');
  await ctx.save();
  if (rot) {
    rot.getBoundingClientRect();
    rot.style.transform = `rotate(${wheelTurn}deg)`;
    await new Promise((r) => setTimeout(r, ctx.calm() ? 100 : 3900));
  }
  const pay = WHEEL[i].pay;
  await afterPay(pay);
  await new Promise((r) => setTimeout(r, 500));
  return showPayout(WHEEL[i].jackpot ? 'JACKPOT!' : 'You won!', pay, 'wheel', 'x-wheel', { double: doubler('wheel2x', pay) });
}

// "4 hours" early on, "day" from level 20.
const everyWords = (p) => (freeTimerMs(p.level) > 5 * 3600 * 1000 ? 'day' : '4 hours');

// ---------- Free gift ----------
function openGift() {
  const p = P();
  const ms = giftMsLeft(p, Date.now());
  const pay = giftPay(p.level);
  const adOk = ctx.adsEnabled() && extraAdsLeft(p, dayKey(), 'gift') > 0;
  ctx.openModal(`<div class="x-sheet">
    <h2>Free gift</h2>
    <div class="x-big-ic ${ms ? '' : 'wiggle'}">${XI.gift}</div>
    <p class="x-pay center">${payHtml(pay)}</p>
    ${ms ? `<p class="muted xc-center">Next free gift in <b id="x-gift-left">${formatWait(ms)}</b></p>` : `<p class="muted xc-center">A gift every ${everyWords(p)}.</p>`}
    <div class="xc-row-btns">
      ${ms ? (adOk ? `<button class="primary x-ad" data-action="x-gift-ad">${adTag}Open now</button>` : '') : '<button class="primary" data-action="x-gift-claim">Open</button>'}
    </div>
    <div class="win-actions"><button class="ghost" data-action="close-modal">Close</button></div>
  </div>`);
}

// ---------- Bonus chests ----------
function openChests() {
  const p = P();
  const now = Date.now();
  const chests = p.chests || [];
  const adOk = ctx.adsEnabled() && extraAdsLeft(p, dayKey(), 'chest') > 0;
  const slots = Array.from({ length: CHEST_SLOTS }, (_, k) => {
    const c = chests[k];
    if (!c) return `<li class="x-slot empty"><span class="muted small">Empty</span></li>`;
    const ready = c.readyAt <= now;
    return `<li class="x-slot ${ready ? 'ready' : ''}">
      <span class="x-big-ic ${ready ? 'wiggle' : ''}">${XI.chest}</span>
      <span class="muted small">Level ${c.level}</span>
      ${ready ? `<button class="primary small" data-action="x-chest" data-i="${k}">Open</button>` : `<span class="xs-time">${formatWait(c.readyAt - now)}</span>${adOk ? `<button class="small x-ad" data-action="x-chest-ad" data-i="${k}">${adTag}Open now</button>` : ''}`}
    </li>`;
  }).join('');
  ctx.openModal(`<div class="x-sheet">
    <h2>Bonus chests</h2>
    <p class="muted small xc-center">Every 5th level gives a chest. It opens after 4 hours, or straight away with an ad. Chests can hold a treasure missing from your Treasure Book!</p>
    <ul class="x-slots">${slots}</ul>
    ${chests.length >= CHEST_SLOTS ? '<p class="muted small xc-center">All slots are full: open a chest to make room.</p>' : ''}
    <div class="win-actions"><button class="ghost" data-action="close-modal">Close</button></div>
  </div>`);
}
async function doOpenChest(i, viaAd) {
  if (viaAd && !(await watch('chest'))) return openChests();
  const pay = openChest(P(), i, Date.now(), { skip: viaAd });
  if (!pay) return openChests();
  await afterPay(pay);
  showPayout('Bonus chest!', pay, 'chest', 'x-chests');
}

// The prize moment: a box opens and the prizes pop out (see reveal.js),
// then the screen it came from opens again.
async function showPayout(title, pay, box = 'gift', then = '', opts = {}) {
  await ctx.reveal({ title, pay, box, ...opts });
  refreshRails();
  if (then) extrasAction(then);
}
// An "AD: double it" for a reveal: watches the ad, then pays the prize again.
const doubler = (kind, pay) => async () => {
  if (!(await watch(kind))) return false;
  addReward(P(), { gold: pay.gold || 0, diamonds: pay.diamonds || 0, compasses: pay.compasses || 0, maps: pay.maps || 0 });
  await ctx.save();
  return true;
};

// ---------- Mystery cart ----------
// Now and then a small cart rolls across the home screen. Tap it, watch an ad,
// and see what's inside. A few times a day.
let mysteryTimer = 0;
let lastMystery = 0;
export function scheduleMystery() {
  clearTimeout(mysteryTimer);
  const p = P();
  if (!isOpen(p, 'mystery') || !ctx.adsEnabled()) return;
  mysteryTimer = setTimeout(rollMystery, 25000 + Math.random() * 35000);
}
function rollMystery() {
  const p = P();
  if (!document.body.classList.contains('on-landing') || ctx.modal.open || document.querySelector('.x-mystery')) return scheduleMystery();
  if (extraAdsLeft(p, dayKey(), 'mystery') <= 0 || Date.now() - lastMystery < MYSTERY_GAP_MS) return scheduleMystery();
  lastMystery = Date.now();
  const el = document.createElement('button');
  el.className = 'x-mystery';
  el.dataset.action = 'x-mystery';
  el.setAttribute('aria-label', 'Mystery cart! Tap to see what is inside');
  el.innerHTML = MYSTERY_CART;
  document.querySelector('.landing')?.appendChild(el);
  ctx.play('roll');
  setTimeout(() => el.remove(), 9000);
  scheduleMystery();
}
async function openMystery() {
  document.querySelector('.x-mystery')?.remove();
  ctx.openModal(`<div class="x-sheet">
    <h2>Mystery cart!</h2>
    <div class="x-big-ic wiggle mystery-big">${MYSTERY_CART}</div>
    <p class="muted xc-center">Something shiny is rattling inside. Diamonds? Compasses? Gold?</p>
    <div class="xc-row-btns"><button class="primary x-ad" data-action="x-mystery-ad">${adTag}Open it</button></div>
    <div class="win-actions"><button class="ghost" data-action="close-modal">Let it go</button></div>
  </div>`);
}

// ---------- Special mines (Daily Dig, boss) ----------
async function playDig() {
  ctx.modal.close();
  ctx.startSpecial(dailyDigPlan(dayKey()));
}
async function playBoss() {
  ctx.modal.close();
  ctx.startSpecial(bossPlan(weekKey()));
}

// ---------- Actions ----------
export async function extrasAction(action, target) {
  const p = P();
  const day = dayKey();
  switch (action) {
    case 'x-challenges': {
      // Open on the first tab that has something waiting.
      const w = waiting(p);
      return openHub(w.calendar || w.dig || w.tasks ? 'daily' : w.track || w.boss ? 'weekly' : w.trophies ? 'trophies' : 'daily');
    }
    case 'x-daily':
      return openHub('daily');
    case 'x-weekly':
      return openHub('weekly');
    case 'x-event':
      return openHub('event');
    case 'x-trophies':
      return openHub('trophies');
    case 'x-tab':
      return openHub(target.dataset.tab);
    case 'x-wheel':
      return openWheel();
    case 'x-spin':
      return doSpin(false);
    case 'x-spin-ad':
      return doSpin(true);
    case 'x-gift':
      return openGift();
    case 'x-gift-claim':
    case 'x-gift-ad': {
      const viaAd = action === 'x-gift-ad';
      if (viaAd && !(await watch('gift'))) return openGift();
      const pay = claimGift(p, Date.now(), { skip: viaAd });
      if (!pay) return openGift();
      await afterPay(pay);
      return showPayout('Free gift!', pay, 'gift', '', { double: doubler('gift2x', pay) });
    }
    case 'x-chests':
      return openChests();
    case 'x-chest':
    case 'x-chest-ad':
      return doOpenChest(Number(target.dataset.i), action === 'x-chest-ad');
    case 'x-mystery':
      return openMystery();
    case 'x-mystery-ad': {
      if (!(await watch('mystery'))) return;
      const pay = mysteryPay(Math.random(), p.level);
      addReward(p, pay);
      await afterPay(pay);
      return showPayout('Mystery cart!', pay, 'cart');
    }
    case 'x-claim-day':
      return claimDay(Boolean(document.querySelector('.x-hub')));
    case 'x-save-streak': {
      const inHub = Boolean(document.querySelector('.x-hub'));
      if (!(await watch('streak'))) return inHub ? openHub('daily') : maybeDailyWelcome();
      saveStreak(p, day);
      await ctx.save();
      ctx.toast(`Streak saved! Day ${(p.daily.streak % 7) + 1} is yours`);
      return openHub('daily');
    }
    case 'x-play-dig':
      return playDig();
    case 'x-claim-task': {
      const pay = claimTask(p, day, target.dataset.id);
      if (!pay) return openHub('daily');
      await afterPay(pay);
      return showPayout('Task done!', pay, 'chest', 'x-daily');
    }
    case 'x-ad-task': {
      if (!(await watch('task'))) return openHub('daily');
      finishTaskNow(p, day, target.dataset.id);
      const pay = claimTask(p, day, target.dataset.id);
      if (!pay) return openHub('daily');
      await afterPay(pay);
      return showPayout('Task done!', pay, 'chest', 'x-daily');
    }
    case 'x-task-bonus': {
      const pay = claimAllTasksBonus(p, day);
      if (pay) {
        await afterPay(pay);
        return showPayout('All tasks done!', pay, 'gift', 'x-daily', { double: doubler('task', pay) });
      }
      return openHub('daily');
    }
    case 'x-play-boss':
      return playBoss();
    case 'x-ad-boss': {
      if (!(await watch('boss'))) return openHub('weekly');
      bossState(p, weekKey()).extra++;
      await ctx.save();
      return playBoss();
    }
    case 'x-claim-track': {
      const got = claimTrackStep(p, weekKey());
      if (got) {
        await afterPay(got.pay);
        const extra = got.fragment ? { ...got.pay, fragment: `${got.fragment.id}-piece` } : got.pay;
        return showPayout(`Weekly step ${got.step + 1}!`, extra, got.step === TRACK.length - 1 ? 'boss' : 'flag', 'x-weekly');
      }
      return openHub('weekly');
    }
    case 'x-ad-track': {
      if (!(await watch('track'))) return openHub('weekly');
      trackAdStep(p, weekKey(), day);
      await ctx.save();
      return openHub('weekly');
    }
    case 'x-claim-event': {
      const got = claimEventStep(p);
      if (got) {
        await afterPay(got.pay);
        return showPayout(got.title ? 'Event complete!' : `${currentEvent().name}!`, { ...got.pay, title: got.title }, 'token', 'x-event', { color: currentEvent().color, double: doubler('event2x', got.pay) });
      }
      return openHub('event');
    }
    case 'x-claim-ach': {
      const id = target.dataset.id;
      const double = target.dataset.double === '1';
      if (double && !(await watch('achieve2x'))) return openHub('trophies');
      const pay = claimAchievement(p, id);
      if (!pay) return openHub('trophies');
      if (double) addReward(p, pay);
      const shown = double ? { gold: pay.gold * 2, diamonds: pay.diamonds * 2 } : pay;
      await afterPay(shown);
      return showPayout('Trophy earned!', shown, 'trophy', 'x-trophies');
    }
  }
}

// ---------- Rewarded ads for special mines and events (used by app.js) ----------
export { watch as watchExtraAd };
