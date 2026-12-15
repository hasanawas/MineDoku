// Leaderboard miners who keep the weekly board lively (Hasan 2026-12-10).
// Each one has a Miner ID like a real player's and its own habits: how many
// mines it clears on a good day, which hours it plays, and how often it skips
// a day. Its count for the week grows through each day the way a person's
// does, unevenly. Everything comes from the week and the miner's number, so
// every phone shows the same board, and nothing is stored.
import { hash } from './challenges.js';

export const BOT_COUNT = 30;
const DAY = 86400000;

const rngFrom = (seed) => {
  let s = seed >>> 0 || 1;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
};

// The miners themselves: fixed for good, so the same names come back each week.
export const BOTS = Array.from({ length: BOT_COUNT }, (_, i) => {
  const r = rngFrom(hash(`bot:${i}`));
  const id = 10000 + Math.floor(r() * 89999);
  // A few keen ones, many casual ones.
  const keen = r();
  const perDay = keen > 0.9 ? 14 + r() * 12 : keen > 0.65 ? 6 + r() * 8 : 1.5 + r() * 5;
  return {
    name: `Miner${id}`,
    perDay,
    skip: 0.1 + r() * 0.35, // chance of not playing on a day
    start: 6 + Math.floor(r() * 10), // hour they start playing
    hours: 3 + Math.floor(r() * 10), // how long their playing day lasts
  };
});

// Mines a bot has cleared this week by `now`. `weekStart` is the local
// midnight of Monday (a Date), so the count starts at 0 each week.
export function botLevels(bot, weekStart, now) {
  const elapsed = now - weekStart;
  if (elapsed <= 0) return 0;
  const days = Math.min(7, Math.floor(elapsed / DAY));
  let total = 0;
  const wk = `${weekStart.getFullYear()}-${weekStart.getMonth()}-${weekStart.getDate()}`;
  const dayAmount = (d) => {
    const r = rngFrom(hash(`${bot.name}:${wk}:${d}`));
    if (r() < bot.skip) return 0;
    // Some days a lot, some days a little.
    return Math.round(bot.perDay * (0.35 + r() * 1.3));
  };
  for (let d = 0; d < days; d++) total += dayAmount(d);
  if (days < 7) {
    const hour = (elapsed - days * DAY) / 3600000;
    const t = Math.min(1, Math.max(0, (hour - bot.start) / bot.hours));
    total += Math.floor(dayAmount(days) * t);
  }
  return total;
}

// The weekly board with the bots mixed in: real rows (from the server, or just
// the player's own) and bots, ranked together, top 10 plus the player.
export function mixBoard(rows, weekStart, now = Date.now(), top = 10) {
  const all = [
    ...rows.map((r) => ({ ...r })),
    ...BOTS.map((b) => ({ name: b.name, levels: botLevels(b, weekStart, now), title: null, crown: false, me: false, bot: true })),
  ].filter((r) => r.levels > 0 || r.me);
  all.sort((a, b) => b.levels - a.levels || (a.bot === b.bot ? 0 : a.bot ? 1 : -1));
  let rank = 0;
  let last = null;
  all.forEach((r, i) => {
    if (r.levels !== last) rank = i + 1;
    last = r.levels;
    r.rank = rank;
  });
  return all.filter((r, i) => i < top || r.me);
}
