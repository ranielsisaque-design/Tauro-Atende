import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { requireEnv } from "@/src/env";

let client: SupabaseClient | undefined;

/**
 * Supabase client with the service_role key: bypasses RLS.
 * Server only (webhooks, background jobs). `server-only` breaks the build if
 * this file is ever imported from browser code (rule 8).
 */
export function getAdminClient(): SupabaseClient {
  client ??= createClient(
    requireEnv("NEXT_PUBLIC_SUPABASE_URL"),
    requireEnv("SUPABASE_SERVICE_ROLE_KEY"),
    { auth: { persistSession: false, autoRefreshToken: false } },
  );
  return client;
}
