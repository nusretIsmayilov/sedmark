"use server";
import { serviceDb } from "@/lib/supabase/admin";
import type { TrackedOrder } from "@/lib/types";

const FIELDS = "number, phone, status, subtotal, delivery_fee, total, payment, created_at, items:order_items(id, product_name, color, size, unit_price, qty, status, outcome)";
type Row = TrackedOrder & { phone: string };
const digits = (s: string) => s.replace(/\D/g, "").slice(-9);
const pub = ({ number, status, subtotal, delivery_fee, total, payment, created_at, items }: Row): TrackedOrder => ({ number, status, subtotal, delivery_fee, total, payment, created_at, items });

export type TrackState = { error?: string; order?: TrackedOrder } | null;

/** Qeydiyyatsız müştəri: nömrə VƏ telefon uyğun gəlməlidir. */
export async function trackOrder(_: TrackState, f: FormData): Promise<TrackState> {
  const n = String(f.get("number") ?? "").replace(/\D/g, "").slice(0, 12), phone = digits(String(f.get("phone") ?? ""));
  if (!n || phone.length < 9) return { error: "Sifariş nömrəsini və telefonu tam yaz." };
  const { data, error } = await serviceDb().from("orders").select(FIELDS).eq("number", `SM-${n}`).maybeSingle();
  if (error) { console.error(error.message); return { error: "Xəta baş verdi. Yenidən yoxla." }; }
  const row = data as unknown as Row | null;
  if (!row || digits(row.phone) !== phone) return { error: "Sifariş tapılmadı. Nömrəni və telefonu yoxla." };
  return { order: pub(row) };
}
