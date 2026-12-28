import { Check, X } from "lucide-react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ActionForm } from "@/components/ActionForm";
import { AutoRefresh } from "@/components/AutoRefresh";
import { Thumb } from "@/components/OrderCard";
import { getMyStore, requireSeller } from "@/lib/auth";
import { CANCEL_BY, dateTime, itemLabel, itemMoney, itemState, money } from "@/lib/format";
import { REASONS } from "@/lib/reason";
import { db } from "@/lib/supabase/server";
import type { OrderItem } from "@/lib/types";
import { cancelItem, confirmItem } from "../actions";

export const metadata: Metadata = { title: "Sifarişlər" };
type Item = OrderItem & { created_at: string; order_number: string };

export default async function Page() {
  const store = await getMyStore((await requireSeller("/shop/orders")).id);
  if (!store) redirect("/shop");
  const { data, error } = await (await db()).from("order_items").select("id, product_name, color, size, unit_price, qty, status, outcome, picked_up_at, returned_to_store_at, order_number, created_at, image_path, cancel_by, cancel_reason, bundle_name, commission_pct, store_paid, store_refund").eq("store_id", store.id).order("created_at", { ascending: false }).limit(100);
  if (error) throw new Error(error.message);
  const all = data as Item[];
  const waiting = all.filter((i) => i.status === "pending" && !i.outcome), packed = all.filter((i) => i.status === "confirmed" && !i.outcome && !i.picked_up_at);
  const road = all.filter((i) => i.status === "confirmed" && i.picked_up_at && !i.outcome);
  const back = all.filter((i) => i.picked_up_at && (i.outcome === "returned" || i.outcome === "cancelled") && !i.returned_to_store_at);
  const owed = back.reduce((a, i) => a + (i.store_paid ?? 0), 0);
  const done = all.filter((i) => ![waiting, packed, road, back].some((l) => l.includes(i)));
  const row = (i: Item, acts?: React.ReactNode) => (
    <div className="ocard oi" key={i.id}><Thumb path={i.image_path} size={72} /><span><b>{itemLabel(i)}</b><small className="mut">{i.order_number}, {i.qty} ədəd, {money(i.unit_price * i.qty)}</small><small className="mut">{dateTime(i.created_at)}</small>{i.bundle_name && <small className="mut">Dəst: {i.bundle_name}</small>}
      <small className={i.cancel_reason ? "err" : "state"}>{itemState(i)}{i.cancel_reason && `. ${i.cancel_by ? CANCEL_BY[i.cancel_by] : ""}: ${i.cancel_reason}`}</small>{itemMoney(i) && <small className="state">{itemMoney(i)}</small>}</span>{acts}</div>);
  const cancel = (i: Item) => <ActionForm className="inl" ghost danger icon={<X />} action={cancelItem.bind(null, i.id)} submit="Ləğv et" confirm={{ title: "Bu malı ləğv edirsən?", text: `${i.order_number}: ${itemLabel(i)}. Müştəri, kuryer və Sedmark səbəbi görəcək.`, yes: "Ləğv et", danger: true, reasons: REASONS.store }} />;
  return (
    <section className="wrap page">
      <AutoRefresh /><h1>Sifarişlər</h1>
      <h2>Təsdiq gözləyir: {waiting.length}</h2>
      {!waiting.length && <p className="mut">Yeni sifariş yoxdur. Gələndə bildiriş alacaqsan.</p>}
      {waiting.map((i) => row(i, <div className="acts"><ActionForm className="inl" icon={<Check />} action={confirmItem.bind(null, i.id)} submit="Təsdiqlə" confirm={{ title: "Mal var və hazırdır?", text: `${i.order_number}: ${itemLabel(i)}, ${i.qty} ədəd. Təsdiqləyəndən sonra malı kuryer üçün ayır.`, yes: "Bəli, var" }} />{cancel(i)}</div>))}
      {packed.length > 0 && <><h2>Hazırla, kuryer götürəcək: {packed.length}</h2><p className="mut">Kuryer malı götürəndə pulunu nağd verir. Pulu almadan malı vermə.</p>{packed.map((i) => row(i, <div className="acts">{cancel(i)}</div>))}</>}
      {back.length > 0 && <><h2>Sənə qayıdır: {back.length}</h2><p className="note">Kuryer bu malları geri gətirəcək. Malı yoxla{owed > 0 && <>, ona cəmi <b>{money(owed)}</b> qaytar</>}. Stok özü bərpa olunur.</p>{back.map((i) => row(i))}</>}
      {road.length > 0 && <><h2>Kuryerdə: {road.length}</h2>{road.map((i) => row(i))}</>}
      {done.length > 0 && <><h2>Tarixçə</h2>{done.map((i) => row(i))}</>}
    </section>
  );
}
