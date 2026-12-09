// Weekly leaderboard: the most mines cleared this week (Monday to Sunday).
// Scores live in Supabase (`weekly_scores`, see supabase/setup.sql) and are only
// reached through two functions, so a player can only raise their own score.
// Guests (no connection) simply don't appear until they're signed in.
import { supabase, accountsEnabled, getCurrentUser } from './auth.js';

const ok = () => accountsEnabled() && !getCurrentUser().isGuest;

let pending = null;
let timer = 0;
// Sends this week's count after a short pause (levels are cleared one after another).
export function submitWeek(week, levels, { title = null, crown = false } = {}) {
  if (!ok()) return;
  pending = { p_week: week, p_levels: levels, p_title: title, p_crown: crown };
  clearTimeout(timer);
  timer = setTimeout(async () => {
    const args = pending;
    pending = null;
    try {
      const sb = await supabase();
      await sb.rpc('submit_week_score', args);
    } catch {}
  }, 2000);
}

// The top 10 for a week, plus the player's own row if they're further down.
// Returns null when it can't be reached (offline, or the database isn't set up yet).
export async function weekBoard(week) {
  if (!ok()) return null;
  try {
    const sb = await supabase();
    const { data, error } = await sb.rpc('week_leaderboard', { p_week: week });
    if (error) throw error;
    return data || [];
  } catch {
    return null;
  }
}
