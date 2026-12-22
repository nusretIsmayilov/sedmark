import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

/** İstifadəçinin adından işləyir: bütün RLS qaydaları tətbiq olunur. */
export async function db() {
  const store = await cookies();
  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll: () => store.getAll(),
        setAll: (list) => {
          try {
            list.forEach(({ name, value, options }) => store.set(name, value, options));
          } catch {
            // Server Component cookie yaza bilmir; sessiyanı proxy.ts yeniləyir.
          }
        },
      },
    },
  );
}
