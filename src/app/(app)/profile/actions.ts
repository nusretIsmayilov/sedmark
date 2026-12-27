"use server";
import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { toLatin } from "@/lib/cyrillic";
import { errorText } from "@/lib/format";
import { db } from "@/lib/supabase/server";
import type { State } from "@/lib/types";

export async function saveProfile(_: State, f: FormData): Promise<State> {
  const user = await requireUser("/profile");
  const typed = String(f.get("full_name") ?? "").trim().slice(0, 100), full_name = user.cyrillic ? toLatin(typed) : typed, phone = String(f.get("phone") ?? "").trim().slice(0, 30);
  if (full_name.length < 2 || phone.replace(/\D/g, "").length < 9) return { error: "Ad və telefonu tam yaz." };
  const { error } = await (await db()).from("profiles").update({ full_name, phone }).eq("id", user.id);
  if (error) return { error: errorText(error.message) };
  revalidatePath("/profile", "layout");
  return { ok: "Yadda saxlanıldı." };
}
