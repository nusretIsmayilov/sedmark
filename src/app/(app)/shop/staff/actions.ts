"use server";
import { revalidatePath } from "next/cache";
import { errorText } from "@/lib/format";
import { db } from "@/lib/supabase/server";
import type { State } from "@/lib/types";

// İcazəni bazadakı funksiyalar yoxlayır (sahib, dəvət olunan və ya admin).
async function run(fn: string, args: Record<string, unknown>, ok?: string): Promise<State> {
  const { error } = await (await db()).rpc(fn, args);
  if (error) return { error: errorText(error.message) };
  revalidatePath("/", "layout");
  return ok ? { ok } : null;
}
export const inviteStaff = async (_: State, f: FormData) => run("staff_invite", { p_login: String(f.get("login") ?? "") }, "Dəvət göndərildi. O, profilində qəbul etməlidir.");
export const answerInvite = async (store: string, accept: boolean, _: State) => run("staff_answer", { p_store: store, p_accept: accept });
export const removeStaff = async (store: string, user: string, _: State) => run("staff_remove", { p_store: store, p_user: user });
