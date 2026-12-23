import type { Metadata } from "next";
import { cookies } from "next/headers";
import { OrderCard } from "@/components/OrderCard";
import { TrackForm } from "@/components/TrackForm";
import { serviceDb } from "@/lib/supabase/admin";
import type { TrackedOrder } from "@/lib/types";

export const metadata: Metadata = { title: "Sifarişi izlə" };

export default async function Page() {
  const id = (await cookies()).get("last_order")?.value;
  let last: TrackedOrder | null = null;
  if (id && /^[0-9a-f-]{36}$/i.test(id)) {
    const { data } = await serviceDb().from("orders")
      .select("number, status, subtotal, delivery_fee, total, payment, created_at, items:order_items(id, product_name, color, size, unit_price, qty, status, outcome)").eq("id", id).maybeSingle();
    last = data as unknown as TrackedOrder | null;
  }
  return <section className="band narrow"><h1>Sifarişi izlə</h1>{last && <><p className="mut">Son sifarişin</p><OrderCard o={last} /></>}<TrackForm /></section>;
}
