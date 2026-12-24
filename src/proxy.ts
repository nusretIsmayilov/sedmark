import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { HOME, kindOf, PROFILE } from "@/lib/kind";

const CATALOG = /^\/($|(kateqoriya|mehsul|dest|destler|endirim|magaza|axtar)(\/|$))/;

/**
 * Sessiyanı yeniləyir. Giriş hüququ hər səhifədə və bazada (RLS) ayrıca yoxlanır.
 * Kataloq statikdir: qonaq üçün heç bir sorğu getmir, satıcı və kuryer isə öz bölməsinə qayıdır.
 */
export async function proxy(request: NextRequest) {
  if (!request.cookies.getAll().some((c) => c.name.startsWith("sb-"))) return NextResponse.next();
  let response = NextResponse.next({ request });
  const jar: Parameters<typeof response.cookies.set>[] = [];
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll: (list, headers) => {
          list.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          list.forEach(({ name, value, options }) => { jar.push([name, value, options]); response.cookies.set(name, value, options); });
          Object.entries(headers ?? {}).forEach(([k, v]) => response.headers.set(k, v));
        },
      },
    },
  );
  const { data } = await supabase.auth.getUser();
  if (data.user && CATALOG.test(request.nextUrl.pathname) && !request.headers.has("next-router-prefetch")) {
    const { data: p } = await supabase.from("profiles").select(PROFILE).eq("id", data.user.id).single(), kind = kindOf(p);
    if (kind === "seller" || kind === "courier") {
      const away = NextResponse.redirect(new URL(HOME[kind], request.url));
      jar.forEach((c) => away.cookies.set(...c));
      return away;
    }
  }
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|manifest.webmanifest|robots.txt|sitemap.xml|.*\\.(?:svg|png|jpg|webp|woff2)$).*)"],
};
