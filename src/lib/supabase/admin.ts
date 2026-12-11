import "server-only";
import { createClient } from "@supabase/supabase-js";
import { supabaseUrl } from "./env";

/** Klijent s punim pravima. Samo na serveru (sinkronizacija, webhook, dodavanje korisnika). */
export function createAdminClient() {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!key) throw new Error("Nedostaje SUPABASE_SERVICE_ROLE_KEY");
  return createClient(supabaseUrl(), key.trim(), {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
