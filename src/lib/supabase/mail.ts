import "server-only";
import { createClient } from "@supabase/supabase-js";

/** Email ilə qeydiyyat üçün: təsdiq linki sessiyanı özü gətirir, ona görə hansı brauzerdə açılsa işləyir. */
export function mailAuth() {
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, {
    auth: { flowType: "implicit", persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  }).auth;
}
