import "server-only";
import { createClient } from "@supabase/supabase-js";

/** RLS-dən yan keçir. Yalnız sifariş vermək və izləmək üçün, girişi özün yoxlayaraq istifadə et. */
export function serviceDb() {
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
