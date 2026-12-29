"use server";
import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { toLatin } from "@/lib/cyrillic";
import { errorText } from "@/lib/format";
import { db } from "@/lib/supabase/server";
import type { State } from "@/lib/types";

/** Kuryerin şəkli. Köhnə fayl silinir ki, yaddaşda qalmasın. */
export async function savePhoto(path: string | null): Promise<State> {
  const user = await requireUser("/profile");
  if (user.kind !== "courier" && user.kind !== "admin") return { error: "Bu hesabda profil şəkli yoxdur." };
  if (path !== null && !(typeof path === "string" && path.startsWith(`${user.id}/`) && path.length < 120)) return { error: "Şəkil düzgün deyil." };
  const supabase = await db(), { error } = await supabase.from("profiles").update({ avatar_path: path }).eq("id", user.id);
  if (error) return { error: errorText(error.message) };
  if (user.avatar && user.avatar !== path) await supabase.storage.from("avatars").remove([user.avatar]);
  revalidatePath("/profile", "layout");
  return { ok: path ? "Şəkil yadda saxlanıldı." : "Şəkil silindi." };
}
export async function saveProfile(_: State, f: FormData): Promise<State> {
  const user = await requireUser("/profile");
  const typed = String(f.get("full_name") ?? "").trim().slice(0, 100), full_name = user.cyrillic ? toLatin(typed) : typed, phone = String(f.get("phone") ?? "").trim().slice(0, 30);
  if (full_name.length < 2 || phone.replace(/\D/g, "").length < 9) return { error: "Ad və telefonu tam yaz." };
  const { error } = await (await db()).from("profiles").update({ full_name, phone }).eq("id", user.id);
  if (error) return { error: errorText(error.message) };
  revalidatePath("/profile", "layout");
  return { ok: "Yadda saxlanıldı." };
}
