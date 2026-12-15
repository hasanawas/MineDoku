import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newPlayer } from '../src/core/economy.js';
import {
  dayKey, weekKey, dailyDigPlan, bossPlan, completeSpecial, bossTriesLeft, startBossTry, bossState,
  dailyTasks, record, recordClear, claimTask, claimAllTasksBonus, finishTaskNow, TASK_BY_ID,
  streakMissed, saveStreak, spinWheel, freeSpinReady, WHEEL, claimGift, giftMsLeft, GIFT_EVERY_MS, freeTimerMs, EASY_TIMER_UNTIL, FREE_TIMER_EARLY_MS, FREE_TIMER_LATE_MS, GIFT_ON, isOpen,
  earnChest, openChest, CHEST_SLOTS, trackSteps, claimTrackStep, trackAdStep, TRACK, TRACK_STEP_POINTS,
  addTokens, EVENTS_ON, claimEventStep, eventState, EVENT_TRACK, currentEvent, claimAchievement, waiting,
  useExtraAd, extraAdsLeft, EXTRA_AD_LIMITS, specialTreasureLevel,
} from '../src/core/challenges.js';
import { levelInfo } from '../src/core/schedule.js';

const at = (s) => new Date(`${s}T12:00:00`);
const player = (level = 60) => ({ ...newPlayer(), level });

test('weeks start on Monday', () => {
  assert.equal(weekKey(at('2026-12-09')), '2026-12-07');
  assert.equal(weekKey(at('2026-12-13')), '2026-12-07');
  assert.equal(weekKey(at('2026-12-14')), '2026-12-14');
});

test('the Daily Dig and boss mine are the same for everyone and the boss is a big Solid Rock mine', () => {
  assert.deepEqual(dailyDigPlan('2026-12-09'), dailyDigPlan('2026-12-09'));
  assert.notEqual(dailyDigPlan('2026-12-09').key, dailyDigPlan('2026-12-10').key);
  const boss = bossPlan('2026-12-07');
  const info = levelInfo(boss.level);
  assert.equal(info.difficulty.id, 'solid-rock');
  assert.equal(info.size, 8);
});

test('special mines never show a Mythical or a treasure the player has not unlocked', () => {
  assert.ok(specialTreasureLevel(200) < 50);
  assert.ok(specialTreasureLevel(10) <= 10);
});

test('Daily Dig pays once a day; boss gets one free try a week plus ad tries', () => {
  const p = player();
  const plan = dailyDigPlan('2026-12-09');
  assert.ok(completeSpecial(p, plan));
  assert.equal(completeSpecial(p, plan), null);
  const week = '2026-12-07';
  assert.equal(bossTriesLeft(p, week), 1);
  assert.ok(startBossTry(p, week));
  assert.equal(startBossTry(p, week), false);
  bossState(p, week).extra++;
  assert.ok(startBossTry(p, week));
  const gold = p.gold;
  assert.ok(completeSpecial(p, bossPlan(week)));
  assert.ok(p.gold > gold);
  assert.equal(bossTriesLeft(p, week), 0);
});

test('daily tasks: 3 a day, progress from play, claim once, bonus when all are claimed', () => {
  const p = player();
  const d = at('2026-12-09');
  const tasks = dailyTasks(p, dayKey(d));
  assert.equal(tasks.list.length, 3);
  for (const t of tasks.list) finishTaskNow(p, dayKey(d), t.id);
  for (const t of tasks.list) assert.ok(claimTask(p, dayKey(d), t.id));
  assert.equal(claimTask(p, dayKey(d), tasks.list[0].id), null);
  assert.ok(claimAllTasksBonus(p, dayKey(d)));
  assert.equal(claimAllTasksBonus(p, dayKey(d)), null);
  const q = player();
  const list = dailyTasks(q, dayKey(d)).list;
  const clear = list.find((t) => TASK_BY_ID[t.id].ev === 'clear');
  if (clear) {
    recordClear(q, { finds: 6, usedPowerUps: true, livesLost: 1, seconds: 400 }, d);
    assert.equal(clear.n, 1);
  }
});

test('a missed day can be saved once; two missed days cannot', () => {
  const p = player();
  p.daily = { last: '2026-12-07', streak: 4 };
  assert.ok(streakMissed(p, '2026-12-09'));
  assert.ok(saveStreak(p, '2026-12-09'));
  assert.equal(p.daily.last, '2026-12-08');
  p.daily = { last: '2026-12-06', streak: 4 };
  assert.equal(streakMissed(p, '2026-12-09'), false);
});

test('lucky wheel: free spin on a timer, every segment can come up', () => {
  const p = player(5);
  assert.ok(freeSpinReady(p, 1000));
  assert.ok(spinWheel(p, 1000, 0.5, { free: true }) >= 0);
  assert.equal(spinWheel(p, 2000, 0.5, { free: true }), -1);
  assert.equal(spinWheel(p, 2000, 0.9999, { free: false }), WHEEL.length - 1);
  assert.equal(spinWheel(p, 2000, 0, { free: false }), 0);
  assert.ok(freeSpinReady(p, 1000 + FREE_TIMER_LATE_MS));
});

test('free gift: every 24 hours, or now with an ad', () => {
  const p = player(5);
  assert.ok(claimGift(p, 1000));
  assert.equal(claimGift(p, 2000), null);
  assert.ok(giftMsLeft(p, 2000) > 0);
  assert.ok(claimGift(p, 2000, { skip: true }));
  assert.ok(claimGift(p, 2000 + FREE_TIMER_LATE_MS));
});

test('free gift and spin wait 24 hours for everyone (Hasan 2026-12-10)', () => {
  assert.equal(freeTimerMs(1), FREE_TIMER_LATE_MS);
  assert.equal(freeTimerMs(EASY_TIMER_UNTIL), FREE_TIMER_LATE_MS);
  for (const lv of [3, 25]) {
    const p = player(lv);
    claimGift(p, 0);
    spinWheel(p, 0, 0.5, { free: true });
    assert.ok(giftMsLeft(p, FREE_TIMER_EARLY_MS) > 0);
    assert.equal(freeSpinReady(p, FREE_TIMER_EARLY_MS), false);
    assert.equal(giftMsLeft(p, FREE_TIMER_LATE_MS), 0);
    assert.ok(freeSpinReady(p, FREE_TIMER_LATE_MS));
  }
});

test('bonus chests every 5 levels, 4 slots, open later or now with an ad', () => {
  const p = player();
  assert.equal(earnChest(p, 7, 0), null);
  for (let l = 10; l <= 10 + 5 * CHEST_SLOTS; l += 5) earnChest(p, l, 0);
  assert.equal(p.chests.length, CHEST_SLOTS);
  assert.equal(openChest(p, 0, 1000), null);
  const gold = p.gold;
  assert.ok(openChest(p, 0, 1000, { skip: true }));
  assert.ok(p.gold > gold);
});

test('weekly track fills from play; the ad step works once a day; the last step gives a Mythical fragment', () => {
  const p = player(80);
  const week = '2026-12-07';
  const d = at('2026-12-09');
  for (let i = 0; i < 70; i++) recordClear(p, { finds: 1, usedPowerUps: true, livesLost: 1, seconds: 999 }, d);
  assert.equal(trackSteps(p, week), TRACK.length);
  let last;
  while ((last = claimTrackStep(p, week))) if (last.step === TRACK.length - 1) break;
  assert.ok(last.fragment, 'fragment given');
  const q = player(80);
  assert.ok(trackAdStep(q, week, '2026-12-09'));
  assert.equal(trackAdStep(q, week, '2026-12-09'), false);
  assert.equal(trackSteps(q, week), 1);
  assert.equal(q.week.pts, TRACK_STEP_POINTS);
});

test('monthly events are switched off: no tokens are collected', () => {
  const p = player();
  assert.equal(EVENTS_ON, false);
  assert.equal(addTokens(p, 1000, at('2026-12-09')), 0);
  assert.equal(waiting(p).event, false);
});

test('monthly event (when switched on): tokens fill the track and the last step gives the month title', { skip: !EVENTS_ON }, () => {
  const p = player();
  const d = at('2026-12-09');
  addTokens(p, 1000, d);
  let got;
  while ((got = claimEventStep(p, d))) if (got.title) break;
  assert.equal(got.title, currentEvent(d).title);
  assert.equal(p.title, 'Frost Miner');
  assert.equal(eventState(p, d).claimed, EVENT_TRACK.length);
});

test('achievements pay per tier', () => {
  const p = player();
  for (let i = 0; i < 10; i++) recordClear(p, { finds: 6, usedPowerUps: false, livesLost: 0, seconds: 60 }, at('2026-12-09'));
  assert.ok(claimAchievement(p, 'clears'));
  assert.equal(claimAchievement(p, 'clears'), null);
  assert.ok(waiting(p, at('2026-12-09').getTime()).trophies);
});

test('extra ad limits per day', () => {
  const p = player();
  for (let i = 0; i < EXTRA_AD_LIMITS.wheel; i++) assert.ok(useExtraAd(p, '2026-12-09', 'wheel'));
  assert.equal(useExtraAd(p, '2026-12-09', 'wheel'), false);
  assert.equal(extraAdsLeft(p, '2026-12-10', 'wheel'), EXTRA_AD_LIMITS.wheel);
});

test('the free gift is switched off: no home button or badge', () => {
  assert.equal(GIFT_ON, false);
  assert.equal(isOpen({ level: 50 }, 'gift'), false);
  assert.equal(isOpen({ level: 50 }, 'wheel'), true);
});
