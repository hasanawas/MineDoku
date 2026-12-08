// Supabase project for player accounts. Leave both empty and the game runs
// as before, with guest progress saved on the device only.
//
// The URL and the publishable (anon) key are meant to be public: the database's
// row level security keeps each player to their own rows (see supabase/setup.sql).
// NEVER put the service role / secret key here.
export const SUPABASE_URL = 'https://ccsamtyrcdwrrucjapmw.supabase.co';
export const SUPABASE_KEY = 'sb_publishable_KbRJeCrcxZ7tmDdIV_gHHA_BOsuLuRC';
