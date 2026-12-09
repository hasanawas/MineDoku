// Player save data. Always kept on the device (localStorage) so the game works
// offline; for a signed-in player it is also synced to their Supabase account
// (one `player_state` row each), so their mine follows them to a new phone.
//
// Which save wins when the device and the account differ:
//   - the same account on two devices: the one saved most recently;
//   - a guest's progress at its first sign-in on this device: the account's,
//     unless the guest got further (then the guest's progress moves in).
import { getCurrentUser, supabase, whenSignedIn } from './auth.js';
import { newPlayer } from '../core/economy.js';

const KEY = 'minedoku.player.v2';
const PUSH_DELAY = 1500;

function readAll() {
  try {
    return JSON.parse(localStorage.getItem(KEY)) || {};
  } catch {
    return {};
  }
}
function writeLocal(id, state) {
  const all = readAll();
  all[id] = state;
  localStorage.setItem(KEY, JSON.stringify(all));
}

// How far a save got: level first, then levels cleared, then riches.
export function progressScore(s) {
  if (!s) return -1;
  return (s.level || 0) * 1e9 + (s.cleared || 0) * 1e6 + (s.diamonds || 0) * 100 + (s.gold || 0) / 1000;
}

// Picks the save to play from: see the rules at the top.
export function chooseSave({ local, remote, guest }) {
  if (local && remote) return (remote.savedAt || 0) > (local.savedAt || 0) ? remote : local;
  if (local || remote) {
    const own = local || remote;
    return guest && progressScore(guest) > progressScore(own) ? guest : own;
  }
  return guest || null;
}

export async function loadPlayer() {
  const me = getCurrentUser();
  const all = readAll();
  let saved = all[me.id];
  if (!me.isGuest && saved) {
    // This phone already has the save: play now, and back it up online in the
    // background once signed in, if the account's copy is missing or older.
    const local = saved;
    whenSignedIn()
      .then(() => {
        const id = getCurrentUser().id;
        return getCurrentUser().isGuest ? undefined : fetchRemote(id).then((remote) => ({ id, remote }));
      })
      .then((r) => {
        if (!r || r.remote === undefined) return;
        if (!r.remote || (r.remote.savedAt || 0) < (local.savedAt || 0)) queuePush(r.id, readAll()[r.id] || local, 0);
      })
      .catch(() => {});
  } else if (!me.isGuest) {
    const remote = await fetchRemote(me.id);
    const guest = all.guest && progressScore(all.guest) > progressScore(newPlayer()) ? all.guest : null;
    saved = chooseSave({ local: saved, remote: remote === undefined ? null : remote, guest: saved ? null : guest });
    if (saved) {
      writeLocal(me.id, saved);
      // Push it up if the account doesn't have this exact save yet.
      if (remote !== undefined && (!remote || remote.savedAt !== saved.savedAt)) queuePush(me.id, saved, 0);
    }
  }
  const fresh = newPlayer();
  return { ...fresh, ...saved, isNew: !saved };
}

export async function savePlayer(state) {
  const me = getCurrentUser();
  const { isNew, ...rest } = state;
  rest.savedAt = Date.now();
  writeLocal(me.id, rest);
  if (!me.isGuest) queuePush(me.id, rest, PUSH_DELAY);
}

// undefined = couldn't reach the account (offline), null = the account has no save yet.
async function fetchRemote(id) {
  try {
    const sb = await supabase();
    const ask = sb.from('player_state').select('data').eq('user_id', id).maybeSingle();
    // Never hold the loader on a slow connection: give up after a few seconds.
    const { data, error } = await Promise.race([ask, new Promise((_, no) => setTimeout(() => no(new Error('timeout')), 4000))]);
    if (error) throw error;
    return data ? data.data : null;
  } catch {
    return undefined;
  }
}

// Saves happen often (every dig), so the account gets the latest one after a short pause.
let pending = null;
let timer = 0;
function queuePush(id, state, delay) {
  pending = { id, state };
  clearTimeout(timer);
  timer = setTimeout(pushNow, delay);
}
export async function pushNow() {
  clearTimeout(timer);
  if (!pending) return;
  const { id, state } = pending;
  pending = null;
  try {
    const sb = await supabase();
    const { error } = await sb.from('player_state').upsert({ user_id: id, data: state, updated_at: new Date().toISOString() });
    if (error) throw error;
  } catch {
    // Offline or a hiccup: keep it for the next save or the next launch.
    if (!pending) pending = { id, state };
  }
}

if (typeof window !== 'undefined') {
  // Leaving the app: send the last save right away.
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') pushNow();
  });
  window.addEventListener('online', () => pushNow());
}
