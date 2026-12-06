// Progress storage. Today it lives in the browser (localStorage).
//
// This is the seam for Supabase later: keep the same three functions and swap
// the body for Supabase calls (a `level_results` table keyed by user id and
// level id). The rest of the game only talks to this module.
import { getCurrentUser } from './auth.js';

const KEY = 'minedoku.progress.v1';

function readAll() {
  try {
    return JSON.parse(localStorage.getItem(KEY)) || {};
  } catch {
    return {};
  }
}

function userBucket(all) {
  const user = getCurrentUser();
  all[user.id] ??= { levels: {} };
  return all[user.id];
}

// Returns { levels: { [levelId]: { bestTime, hintsUsed, completedAt } } }
export async function loadProgress() {
  return userBucket(readAll());
}

export async function saveLevelResult(levelId, { time, hintsUsed }) {
  const all = readAll();
  const bucket = userBucket(all);
  const prev = bucket.levels[levelId];
  bucket.levels[levelId] = {
    bestTime: prev ? Math.min(prev.bestTime, time) : time,
    hintsUsed: prev ? Math.min(prev.hintsUsed, hintsUsed) : hintsUsed,
    completedAt: new Date().toISOString(),
  };
  localStorage.setItem(KEY, JSON.stringify(all));
  return bucket;
}

export async function resetProgress() {
  const all = readAll();
  delete all[getCurrentUser().id];
  localStorage.setItem(KEY, JSON.stringify(all));
}
