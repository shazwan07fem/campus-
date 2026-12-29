/**
 * CAMPUS+ USIM — Supabase & App Configuration
 *
 * PENTING (KESELAMATAN):
 * 1. Gantikan placeholder di bawah dengan Project URL dan Anon (public) Key
 *    dari Supabase Dashboard > Project Settings > API.
 * 2. JANGAN sesekali meletakkan `service_role` key di dalam kod frontend!
 *    Key `anon` adalah selamat untuk frontend apabila Row Level Security (RLS) diaktifkan.
 */

export const SUPABASE_CONFIG = {
  url: 'YOUR_SUPABASE_URL',
  anonKey: 'YOUR_SUPABASE_ANON_KEY',
};

export const APP_CONFIG = {
  appName: 'CAMPUS+ USIM',
  isOfficialPortal: false,
};
