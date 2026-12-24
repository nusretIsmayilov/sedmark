"use server";
import { revalidatePath } from "next/cache";
import { refreshCatalog } from "@/lib/refresh";
import { errorText } from "@/lib/format";
import { findOrder, ownsOrder } from "@/lib/orders";
import { readReason } from "@/lib/reason";
import { serviceDb } from "@/lib/supabase/admin";
import type { State, TrackedOrder } from "@/lib/types";

export type TrackState = { error?: string; order?: TrackedOrder; phone?: string } | null;
export async function trackOrder(_: TrackState, f: FormData): Promise<TrackState> {
  const phone = String(f.get("phone") ?? "");
  const order = await findOrder(String(f.get("number") ?? ""), phone).catch(() => null);
  return order ? { order, phone } : { error: "Sifariş tapılmadı. Nömrəni və telefonu yoxla." };
}
export async function cancelMyOrder(id: string, phone: string, _: State, f: FormData): Promise<State> {
  if (!(await ownsOrder(id, phone))) return { error: "Bu sifarişi ləğv etmək üçün icazən yoxdur." };
  const { error } = await serviceDb().rpc("cancel_order_as_customer", { p_order: id, p_reason: readReason(f) });
  if (error) return { error: errorText(error.message) };
  revalidatePath("/orders");
  refreshCatalog();
  return { ok: "Sifariş ləğv edildi." };
}
