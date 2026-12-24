import "server-only";
import { createClient } from "@supabase/supabase-js";

export const CATALOG = "catalog";
const TTL = Number(process.env.CATALOG_TTL ?? 300);
/**
 * Cookie oxumur, ona görə səhifələr statik (ISR) qala bilir. Yalnız hamıya açıq məlumatı görür (RLS, anon).
 * Cavab 5 dəqiqə saxlanılır; mal, qiymət və ya stok dəyişəndə refreshCatalog() dərhal təzələyir.
 */
export const publicDb = (live = false) =>
  createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: { fetch: (url, init) => fetch(url, live ? { ...init, cache: "no-store" } : { ...init, next: { revalidate: TTL, tags: [CATALOG] } }) },
  });
