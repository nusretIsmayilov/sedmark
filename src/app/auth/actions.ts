"use server";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { errorText } from "@/lib/format";
import { db } from "@/lib/supabase/server";
import type { State } from "@/lib/types";

const text = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const safeNext = (v: string) => (/^\/(?![/\\])/.test(v) ? v : "/");

export async function signIn(_: State, f: FormData): Promise<State> {
  const { error } = await (await db()).auth.signInWithPassword({ email: text(f, "email"), password: String(f.get("password") ?? "") });
  if (error) return { error: errorText(error.message) };
  redirect(safeNext(text(f, "next")));
}

export async function signUp(_: State, f: FormData): Promise<State> {
  const full_name = text(f, "full_name"), phone = text(f, "phone"), password = String(f.get("password") ?? "");
  if (full_name.length < 2) return { error: "Adını yaz." };
  if (phone.replace(/\D/g, "").length < 9) return { error: "Telefon nömrəsini tam yaz." };
  if (password.length < 8) return { error: "Parol ən azı 8 simvol olmalıdır." };
  const next = safeNext(text(f, "next"));
  const origin = (await headers()).get("origin") ?? "";
  const { data, error } = await (await db()).auth.signUp({
    email: text(f, "email"), password,
    options: { data: { full_name, phone }, emailRedirectTo: `${origin}/auth/callback?next=${encodeURIComponent(next)}` },
  });
  if (error) return { error: errorText(error.message) };
  if (!data.session) return { ok: "Emailinə təsdiq linki göndərdik. Linkə bas, sonra daxil ol." };
  redirect(next);
}

export async function signOut() {
  await (await db()).auth.signOut();
  redirect("/");
}
