// Player identity: a Supabase account (email code + unique username), or a
// local guest when accounts are off or the player chose to play as a guest.
//
// Sign-in is one flow for new and returning players: we email a 6-digit code
// (supabase.auth.signInWithOtp), the player types it in (verifyOtp), and a new
// player then picks a username. See supabase/setup.sql for the tables.
import { SUPABASE_URL, SUPABASE_KEY } from './config.js';

const GUEST = { id: 'guest', username: 'Guest miner', isGuest: true };
const GUEST_KEY = 'minedoku.guest';

let client = null;
let user = GUEST; // { id, email, username, isGuest }
let authUser = null; // signed in to Supabase (may still need a username)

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

// Signed in, but has not picked a username yet.
export const needsUsername = () => Boolean(authUser && user.isGuest);

// The player said "play as guest" on this device: don't ask again at launch.
export const choseGuest = () => localStorage.getItem(GUEST_KEY) === '1';
export function playAsGuest() {
  localStorage.setItem(GUEST_KEY, '1');
}

// At launch: pick up a saved session (no network needed for that) and its profile.
export async function initAuth() {
  const sb = await supabase();
  if (!sb) return user;
  try {
    const { data } = await sb.auth.getSession();
    if (data.session) await useSession(data.session);
  } catch {}
  return user;
}

async function useSession(session) {
  authUser = session.user;
  const cached = readProfileCache(authUser.id);
  try {
    const sb = await supabase();
    const { data, error } = await sb.from('profiles').select('username').eq('id', authUser.id).maybeSingle();
    if (error) throw error;
    if (data) setUser(data.username);
  } catch {
    // Offline: carry on with the name we knew last time.
    if (cached) setUser(cached);
  }
}

function setUser(username) {
  user = { id: authUser.id, email: authUser.email, username, isGuest: false };
  localStorage.setItem(`minedoku.profile.${authUser.id}`, username);
}
const readProfileCache = (id) => localStorage.getItem(`minedoku.profile.${id}`);

// Step 1: email the player a code. Same call for new and returning players.
export async function sendCode(email) {
  const sb = await supabase();
  const { error } = await sb.auth.signInWithOtp({ email, options: { shouldCreateUser: true } });
  if (error) throw friendly(error);
}

// Step 2: check the code. Returns true when the player still needs a username.
export async function verifyCode(email, code) {
  const sb = await supabase();
  const { data, error } = await sb.auth.verifyOtp({ email, token: code, type: 'email' });
  if (error) throw friendly(error);
  await useSession(data.session);
  return needsUsername();
}

// Usernames: 3 to 16 letters, digits or _. Unique, whatever the letter case.
export const USERNAME_RULE = /^[A-Za-z0-9_]{3,16}$/;
export const validUsername = (name) => USERNAME_RULE.test(name);

// A name to start from, made from the email: hasan.n@... -> hasan_n
export function suggestUsername(email = '') {
  let base = String(email).split('@')[0].toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');
  base = base.slice(0, 12).replace(/_+$/, '');
  if (base.length < 3) base = `miner${base ? `_${base}` : ''}`;
  return base;
}
// The same name with a few digits on the end, for when it is taken.
export const withDigits = (base, rnd = Math.random) =>
  `${base.slice(0, 12)}${String(Math.floor(rnd() * 900) + 100)}`;

export async function usernameAvailable(name) {
  if (!validUsername(name)) return false;
  const sb = await supabase();
  const { data, error } = await sb.rpc('username_available', { name });
  if (error) throw friendly(error);
  return data === true;
}

// The first free name: the suggestion itself, else it with digits.
export async function freeSuggestion(email) {
  const base = suggestUsername(email);
  try {
    if (await usernameAvailable(base)) return base;
    for (let i = 0; i < 4; i++) {
      const name = withDigits(base);
      if (await usernameAvailable(name)) return name;
    }
  } catch {}
  return base;
}

// Step 3 (new players): claim the username. Throws { taken: true } if someone got it first.
export async function setUsername(name) {
  if (!validUsername(name)) throw new Error('Use 3 to 16 letters, numbers or _');
  const sb = await supabase();
  const { error } = await sb.from('profiles').insert({ id: authUser.id, username: name });
  if (error) {
    if (error.code === '23505') throw Object.assign(new Error('That name is taken'), { taken: true });
    throw friendly(error);
  }
  setUser(name);
}

export async function signOut() {
  const sb = await supabase();
  try {
    await sb?.auth.signOut();
  } catch {}
  authUser = null;
  user = GUEST;
  playAsGuest();
}

// Supabase's messages, in the game's words.
function friendly(error) {
  const msg = String(error?.message || error || '');
  if (/rate limit|security purposes|only request this after/i.test(msg)) return new Error('Too many tries. Wait a minute, then try again.');
  if (/expired|invalid|token/i.test(msg)) return new Error('That code is wrong or has expired.');
  if (/fetch|network|Failed to/i.test(msg)) return new Error('No connection. Check your internet and try again.');
  if (/email/i.test(msg)) return new Error('Please check your email address.');
  return new Error(msg || 'Something went wrong. Try again.');
}
