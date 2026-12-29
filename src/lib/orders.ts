import "server-only";
import { cookies } from "next/headers";
import { getUser } from "./auth";
import { serviceDb } from "./supabase/admin";
import type { TrackedOrder } from "./types";

const FIELDS = "id, number, status, subtotal, delivery_fee, total, payment, created_at, address, paid_at, cancel_by, cancel_reason, assigned_at, phone, customer_id, courier:profiles!orders_courier_id_fkey(full_name, phone, avatar_path), history:order_status_history(status, created_at), items:order_items(id, product_name, color, size, unit_price, qty, status, outcome, image_path, cancel_by, cancel_reason, bundle_name)";
type Row = TrackedOrder & { phone: string; customer_id: string | null };
const digits = (s: string) => s.replace(/\D/g, "").slice(-9);
const UUID = /^[0-9a-f]{8}-([0-9a-f]{4}-){3}[0-9a-f]{12}$/i;

/** Müştəriyə yalnız lazım olan sahələr gedir. Kuryerin nömrəsi yalnız yolda olanda. */
function pub({ phone: _p, customer_id: _c, ...o }: Row): TrackedOrder {
  void _p; void _c;
  return { ...o, courier: o.courier && { full_name: o.courier.full_name, avatar_path: o.status === "on_the_way" ? o.courier.avatar_path : null, phone: o.status === "on_the_way" ? o.courier.phone : null } };
}
export async function myOrders(): Promise<TrackedOrder[]> {
  const user = await getUser(), last = (await cookies()).get("last_order")?.value;
  const q = serviceDb().from("orders").select(FIELDS).order("created_at", { ascending: false }).limit(50);
  if (user) q.eq("customer_id", user.id);
  else if (last && UUID.test(last)) q.eq("id", last);
  else return [];
  const { data, error } = await q;
  if (error) throw new Error(error.message);
  return (data as unknown as Row[]).map(pub);
}
/** Qeydiyyatsız müştəri: nömrə VƏ telefon uyğun gəlməlidir. */
export async function findOrder(number: string, phone: string): Promise<TrackedOrder | null> {
  const n = number.replace(/\D/g, "").slice(0, 12), p = digits(phone);
  if (!n || p.length < 9) return null;
  const { data, error } = await serviceDb().from("orders").select(FIELDS).eq("number", `SM-${n}`).maybeSingle();
  if (error) throw new Error(error.message);
  const row = data as unknown as Row | null;
  return row && digits(row.phone) === p ? pub(row) : null;
}
/** Sifariş bu adamındır? Hesab, bu brauzerdəki son sifariş və ya telefon ilə. */
export async function ownsOrder(id: string, phone: string): Promise<boolean> {
  if (!UUID.test(id)) return false;
  const { data } = await serviceDb().from("orders").select("customer_id, phone").eq("id", id).maybeSingle();
  if (!data) return false;
  const user = await getUser();
  return (!!user && data.customer_id === user.id) || (await cookies()).get("last_order")?.value === id || (digits(phone).length === 9 && digits(data.phone) === digits(phone));
}
