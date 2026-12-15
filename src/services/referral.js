// Referral bonus (Hasan 2026-12-15). A player shares their Miner ID as an
// invite code. A new player types it in; once they clear level 1 they get
// 50 gold, and the friend who invited them collects 150 gold and 3 diamonds
// the next time they open the game. The server keeps the links (see
// `referrals` in supabase/setup.sql), so a code works only once per player.
import { supabase, accountsEnabled, getCurrentUser } from './auth.js';
import { plugin } from './native.js';

export const REFERRAL = {
  inviter: { gold: 150, diamonds: 3 },
  friend: { gold: 50 },
  enterUntilLevel: 10, // the code box shows for new players only
  storeUrl: 'https://play.google.com/store/apps/details?id=io.github.hasanawas.minedoku',
};

const ok = () => accountsEnabled() && !getCurrentUser().isGuest;

// Returns 'ok', 'self', 'unknown', 'used' or 'offline'.
export async function useReferral(code, ready) {
  if (!ok()) return 'offline';
  try {
    const sb = await supabase();
    const { data, error } = await sb.rpc('use_referral', { p_code: code, p_ready: !!ready });
    if (error) throw error;
    return data;
  } catch {
    return 'offline';
  }
}

export async function referralReady() {
  if (!ok()) return;
  try {
    const sb = await supabase();
    await sb.rpc('referral_ready');
  } catch {}
}

// How many invited friends to pay for now.
export async function collectReferrals() {
  if (!ok()) return 0;
  try {
    const sb = await supabase();
    const { data, error } = await sb.rpc('collect_referrals');
    if (error) throw error;
    return Number(data) || 0;
  } catch {
    return 0;
  }
}

export function inviteText(code) {
  return `Dig for treasure with me in MineDoku! Type my code ${code} in Settings > Invite friends and we both get free gold. ${REFERRAL.storeUrl}`;
}

// Shares the invite (the phone's share sheet where there is one), else copies it.
export async function shareInvite(code) {
  const text = inviteText(code);
  try {
    const share = plugin('Share');
    if (share?.share) {
      await share.share({ title: 'MineDoku', text });
      return 'shared';
    }
    if (navigator.share) {
      await navigator.share({ title: 'MineDoku', text });
      return 'shared';
    }
  } catch {}
  try {
    await navigator.clipboard.writeText(text);
    return 'copied';
  } catch {
    return 'failed';
  }
}
