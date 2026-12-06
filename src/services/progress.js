// Player save data. Today it lives in the browser (localStorage).
//
// This is the seam for Supabase later: keep these functions and swap the
// bodies for Supabase calls (a `player_state` row per user). The rest of the
// game only talks to this module. Gold, diamonds and power-ups should move to
// the server at that point so they can't be edited in the browser.
import { getCurrentUser } from './auth.js';
import { newPlayer } from '../core/economy.js';

const KEY = 'minedoku.player.v2';

function readAll() {
  try {
    return JSON.parse(localStorage.getItem(KEY)) || {};
  } catch {
    return {};
  }
}

export async function loadPlayer() {
  const saved = readAll()[getCurrentUser().id];
  const fresh = newPlayer();
  return { ...fresh, ...saved, isNew: !saved };
}

export async function savePlayer(state) {
  const all = readAll();
  const { isNew, ...rest } = state;
  all[getCurrentUser().id] = rest;
  localStorage.setItem(KEY, JSON.stringify(all));
}
