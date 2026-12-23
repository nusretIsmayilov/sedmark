import { NextResponse, type NextRequest } from "next/server";
import { db } from "@/lib/supabase/server";

/** Köhnə tipli link: yalnız qeydiyyatdan keçilən brauzerdə özü daxil edir. */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const code = searchParams.get("code");
  if (code) {
    const { error } = await (await db()).auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(`${origin}/profile?yeni=1`);
    return NextResponse.redirect(`${origin}/login?tesdiq=1`);
  }
  return NextResponse.redirect(`${origin}/login?link=1`);
}
