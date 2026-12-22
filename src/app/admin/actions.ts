"use server";
import { revalidatePath } from "next/cache";
import { errorText, money } from "@/lib/format";
import { db } from "@/lib/supabase/server";
import type { OrderStatus, State } from "@/lib/types";

// İcazəni bazadakı funksiyalar yoxlayır (private.is_admin).
export async function updateStore(id: string, _: State, f: FormData): Promise<State> {
  const commission = Number(String(f.get("commission")).replace(",", "."));
  if (!(commission >= 0 && commission <= 100)) return { error: "Komissiya 0 ilə 100 arasında olmalıdır." };
  const { error } = await (await db()).rpc("admin_update_store", { p_store: id, p_status: String(f.get("status")), p_commission: commission });
  if (error) return { error: errorText(error.message) };
  revalidatePath("/admin");
  return { ok: "Yadda saxlanıldı." };
}

export async function setStatus(id: string, status: OrderStatus, _: State): Promise<State> {
  const { error } = await (await db()).rpc("set_order_status", { p_order: id, p_status: status });
  if (error) return { error: errorText(error.message) };
  revalidatePath("/admin");
  return null;
}

export async function payStore(id: string, _: State): Promise<State> {
  const { data, error } = await (await db()).rpc("create_payout", { p_store: id });
  if (error) return { error: errorText(error.message) };
  const p = (Array.isArray(data) ? data[0] : data) as { gross: number; commission: number };
  revalidatePath("/admin");
  return { ok: `Mağazaya ${money(p.gross - p.commission)} ver. Komissiya: ${money(p.commission)}.` };
}
