import { NextResponse, type NextRequest } from "next/server";
import { db } from "@/lib/supabase/server";

export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const code = searchParams.get("code");
  const next = searchParams.get("next") ?? "/";
  if (code) {
    const { error } = await (await db()).auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(origin + (/^\/(?![/\\])/.test(next) ? next : "/"));
  }
  return NextResponse.redirect(`${origin}/login`);
}
