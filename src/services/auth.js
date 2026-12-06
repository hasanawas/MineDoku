// Player identity. For now everyone plays as a local guest.
//
// Seam for Supabase later (not wired yet):
//   - signInWithEmail(email): supabase.auth.signInWithOtp({ email })
//   - setUsername(name): insert into `profiles` (id = auth user id,
//     username unique, case-insensitive). See docs/supabase-plan.md.
//   - getCurrentUser(): return the signed-in profile, or the guest.

const GUEST = { id: 'guest', username: 'Guest miner', isGuest: true };

export function getCurrentUser() {
  return GUEST;
}

export async function signInWithEmail() {
  throw new Error('Accounts are coming soon.');
}

export async function setUsername() {
  throw new Error('Accounts are coming soon.');
}
