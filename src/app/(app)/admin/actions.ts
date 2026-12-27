"use server";
import { revalidatePath } from "next/cache";
import { errorText, money } from "@/lib/format";
import { refreshCatalog } from "@/lib/refresh";
import { readReason } from "@/lib/reason";
import { db } from "@/lib/supabase/server";
import type { State } from "@/lib/types";

// İcazəni bazadakı funksiyalar yoxlayır (private.is_admin).
export async function updateStore(id: string, _: State, f: FormData): Promise<State> {
  const commission = Number(String(f.get("commission")).replace(",", "."));
  if (!(commission >= 0 && commission <= 100)) return { error: "Komissiya 0 ilə 100 arasında olmalıdır." };
  const { error } = await (await db()).rpc("admin_update_store", { p_store: id, p_status: String(f.get("status")), p_commission: commission });
  if (error) return { error: errorText(error.message) };
  revalidatePath("/admin", "layout");
  refreshCatalog();
  return { ok: "Yadda saxlanıldı." };
}

async function run(fn: string, args: Record<string, unknown>, ok?: (data: unknown) => string): Promise<State> {
  const { data, error } = await (await db()).rpc(fn, args);
  if (error) return { error: errorText(error.message) };
  revalidatePath("/admin", "layout");
  refreshCatalog();
  return ok ? { ok: ok(data) } : null;
}
export const cancelOrder = async (id: string, _: State, f: FormData) => run("admin_cancel_order", { p_order: id, p_reason: readReason(f) });
export const continuePartial = async (id: string, _: State) => run("continue_partial", { p_order: id });
export const assignCourier = async (id: string, _: State, f: FormData) =>
  run("assign_courier", { p_order: id, p_courier: String(f.get("courier") ?? "") || null }, () => "Yadda saxlanıldı.");
export const addCourier = async (_: State, f: FormData) =>
  run("admin_set_courier", { p_email: String(f.get("email") ?? ""), p_active: true }, () => "Kuryer əlavə edildi.");
export const removeCourier = async (_: State, f: FormData) =>
  run("admin_set_courier", { p_email: String(f.get("email") ?? ""), p_active: false }, () => "Kuryer hüququ götürüldü.");
export const setCyrillic = async (id: string, on: boolean, _: State) => run("admin_set_cyrillic", { p_user: id, p_on: on });
export const settleCourier = async (id: string, _: State) =>
  run("settle_courier", { p_courier: id }, (v) => `${money(Number(v))} təhvil alındı kimi yazıldı.`);

export async function payStore(id: string, _: State): Promise<State> {
  const { data, error } = await (await db()).rpc("create_payout", { p_store: id });
  if (error) return { error: errorText(error.message) };
  const p = (Array.isArray(data) ? data[0] : data) as { gross: number; commission: number };
  revalidatePath("/admin", "layout");
  refreshCatalog();
  return { ok: `Mağazaya ${money(p.gross - p.commission)} ver. Komissiya: ${money(p.commission)}.` };
}
