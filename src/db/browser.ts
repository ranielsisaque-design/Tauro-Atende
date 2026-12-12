import { createBrowserClient } from "@supabase/ssr";

/**
 * Supabase client for browser code (owner panel). Uses the anon key only;
 * every read goes through RLS.
 */
export function getBrowserClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) {
    throw new Error("NEXT_PUBLIC_SUPABASE_URL e NEXT_PUBLIC_SUPABASE_ANON_KEY são obrigatórias.");
  }
  return createBrowserClient(url, anonKey);
}
