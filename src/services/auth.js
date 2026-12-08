// Player identity, with no email or password: each phone signs in on its own
// (Supabase anonymous sign-in) and gets a unique username like Miner48213.
// Players can add their own name, shown in the game instead of the username.
// With no connection (or accounts off) they play as a local guest; the next
// launch with a connection signs them in and their guest progress moves over.
import { SUPABASE_URL, SUPABASE_KEY } from './config.js';

const GUEST = { id: 'guest', username: 'Guest miner', name: '', isGuest: true };
const CACHE = 'minedoku.profile.v1';
const SIGN_IN_WAIT = 6000; // never hold the loader longer than this

let client = null;
let user = GUEST; // { id, username, name, isGuest }

export const accountsEnabled = () => Boolean(SUPABASE_URL && SUPABASE_KEY);

export async function supabase() {
  if (!accountsEnabled()) return null;
  if (!client) {
    const { createClient } = await import('../vendor/supabase/supabase.esm.js');
    client = createClient(SUPABASE_URL, SUPABASE_KEY, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false, storageKey: 'minedoku.auth' },
    });
  }
  return client;
}

export function getCurrentUser() {
  return user;
}

// What the game shows: their name if they gave one, else the username.
export const displayName = (u = user) => u.name || u.username;

// At launch: sign this phone in (first time) or pick up its session, then its profile.
export async function initAuth() {
  if (!accountsEnabled()) return user;
  const cached = readCache();
  try {
    await withTimeout(signIn(), SIGN_IN_WAIT);
  } catch {
    // Offline or slow: keep playing as the profile we knew, if any.
    if (cached) user = cached;
  }
  return user;
}

async function signIn() {
  const sb = await supabase();
  let { data } = await sb.auth.getSession();
  let session = data.session;
  if (!session) {
    const res = await sb.auth.signInAnonymously();
    if (res.error) throw res.error;
    session = res.data.session;
  }
  let { data: profile, error } = await sb.rpc('claim_profile');
  if (error && staleAccount(error)) {
    // The account behind this saved session is gone (deleted online), so start
    // a fresh one instead of staying a guest on every launch.
    await sb.auth.signOut({ scope: 'local' }).catch(() => {});
    localStorage.removeItem(CACHE);
    const res = await sb.auth.signInAnonymously();
    if (res.error) throw res.error;
    ({ data: profile, error } = await sb.rpc('claim_profile'));
  }
  if (error) throw error;
  setUser(profile);
}

// Errors that mean the saved session belongs to an account that no longer exists.
const staleAccount = (e) => e?.code === '23503' || /not present in table|user.*(not found|does not exist)|JWT|sub claim/i.test(e?.message || '');

function setUser(p) {
  user = { id: p.id, username: p.username, name: p.display_name || '', isGuest: false };
  localStorage.setItem(CACHE, JSON.stringify(user));
}
function readCache() {
  try {
    const u = JSON.parse(localStorage.getItem(CACHE));
    return u && u.id && u.username ? u : null;
  } catch {
    return null;
  }
}

// The player's own name: 1 to 20 characters, any letters. Empty clears it.
export const NAME_MAX = 20;
export function cleanName(name) {
  return String(name || '')
    .replace(/[\u0000-\u001f<>]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, NAME_MAX);
}

export async function setName(name) {
  if (user.isGuest) throw new Error('No connection. Try again in a moment.');
  const clean = cleanName(name);
  const sb = await supabase();
  const { data, error } = await sb
    .from('profiles')
    .update({ display_name: clean || null })
    .eq('id', user.id)
    .select()
    .single();
  if (error) throw new Error('Could not save your name. Check your connection.');
  setUser(data);
  return user;
}

function withTimeout(promise, ms) {
  return Promise.race([promise, new Promise((_, no) => setTimeout(() => no(new Error('timeout')), ms))]);
}

// "Delete my data": removes this player's account online (profile and save go
// with it). A guest has nothing online, so there is nothing to do there.
export async function deleteAccount() {
  if (user.isGuest) return;
  const sb = await supabase();
  const { error } = await sb.rpc('delete_me');
  if (error) throw new Error('Could not delete right now. Check your connection and try again.');
  try {
    await sb.auth.signOut({ scope: 'local' });
  } catch {}
  user = GUEST;
}
