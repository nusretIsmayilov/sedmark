"use server";
import { createHash } from "node:crypto";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { HOME, kindOf } from "@/lib/auth";
import { errorText } from "@/lib/format";
import { normalizePhone, phoneEmail } from "@/lib/phone";
import { serviceDb } from "@/lib/supabase/admin";
import { mailAuth } from "@/lib/supabase/mail";
import { db } from "@/lib/supabase/server";
import type { State } from "@/lib/types";

const text = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const safeNext = (v: string) => (/^\/(?![/\\])/.test(v) ? v : "/");

async function enter(email: string, password: string, next: string): Promise<State> {
  const supabase = await db();
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) return { error: errorText(error.message) };
  const { data: p } = await supabase.from("profiles").select("role, is_seller").eq("id", data.user.id).single();
  redirect(next === "/" ? HOME[kindOf(p)] : next);
}

export async function signIn(_: State, f: FormData): Promise<State> {
  const login = text(f, "login"), password = String(f.get("password") ?? ""), next = safeNext(text(f, "next"));
  if (login.includes("@")) return enter(login, password, next);
  const phone = normalizePhone(login);
  if (!phone) return { error: "Nömrəni belə yaz: 050 555 12 34, və ya emailini yaz." };
  return enter(phoneEmail(phone), password, next);
}

export async function signUp(_: State, f: FormData): Promise<State> {
  const full_name = text(f, "full_name").slice(0, 100), password = String(f.get("password") ?? ""), next = safeNext(text(f, "next"));
  const byEmail = text(f, "method") === "email", account_type = text(f, "type") === "seller" ? "seller" : "customer";
  const phone = normalizePhone(text(f, "phone"));
  if (full_name.length < 2) return { error: "Adını yaz." };
  if (!phone) return { error: "Mobil nömrəni belə yaz: 050 555 12 34" };
  if (password.length < 8) return { error: "Parol ən azı 8 simvol olmalıdır." };
  const meta = { full_name, phone: `+${phone}`, account_type };
  const start = account_type === "seller" ? "/shop" : next;
  const head = await headers();

  if (byEmail) {
    const origin = head.get("origin") ?? "";
    const { data, error } = await mailAuth().signUp({ email: text(f, "email"), password, options: { data: meta, emailRedirectTo: `${origin}/auth/welcome` } });
    if (error) return { error: errorText(error.message) };
    if (!data.session) return { ok: "Emailinə təsdiq linki göndərdik. Linkə basanda hesabın özü açılacaq." };
    await (await db()).auth.setSession(data.session);
    redirect(start);
  }

  const service = serviceDb();
  const ip_hash = createHash("sha256").update((head.get("x-forwarded-for") ?? "").split(",")[0]).digest("hex").slice(0, 24);
  const { count } = await service.from("signup_log").select("id", { count: "exact", head: true }).eq("ip_hash", ip_hash).gte("created_at", new Date(Date.now() - 3600_000).toISOString());
  if ((count ?? 0) >= 20) return { error: "Çox cəhd oldu. Bir az sonra yenidən yoxla." };
  await service.from("signup_log").insert({ ip_hash });
  const { error } = await service.auth.admin.createUser({ email: phoneEmail(phone), password, email_confirm: true, user_metadata: meta });
  if (error) return { error: errorText(error.message) };
  return enter(phoneEmail(phone), password, start);
}

export async function signOut(): Promise<State> {
  await (await db()).auth.signOut();
  redirect("/");
}
