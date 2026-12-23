"use server";
import { revalidatePath } from "next/cache";
import { errorText } from "@/lib/format";
import { db } from "@/lib/supabase/server";
import type { State } from "@/lib/types";

// İcazəni baza yoxlayır: yalnız təyin olunmuş kuryer və ya admin.
async function step(fn: string, args: Record<string, unknown>): Promise<State> {
  const { error } = await (await db()).rpc(fn, args);
  if (error) return { error: errorText(error.message) };
  revalidatePath("/courier");
  revalidatePath("/admin", "layout");
  return null;
}
export const pickup = async (order: string, store: string, _: State) => step("pickup_items", { p_order: order, p_store: store });
export const deliver = async (order: string, _: State, f: FormData) => step("complete_delivery", { p_order: order, p_kept: f.getAll("kept").map(String) });
export const pay = async (order: string, method: "cash" | "card" | null, _: State) => step("collect_payment", { p_order: order, p_method: method });
