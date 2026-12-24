import type { EmailOtpType } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import { db } from "@/lib/supabase/server";

/** Emaildəki link. token_hash istənilən brauzerdə və cihazda işləyir, hesab birbaşa açılır. */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const token_hash = searchParams.get("token_hash"), type = (searchParams.get("type") ?? "email") as EmailOtpType;
  if (token_hash) {
    const { error } = await (await db()).auth.verifyOtp({ type, token_hash });
    if (!error) return NextResponse.redirect(`${origin}/profile?yeni=1`);
  }
  return NextResponse.redirect(`${origin}/login?link=1`);
}
