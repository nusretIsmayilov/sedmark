import type { Metadata } from "next";
import { ActionForm } from "@/components/ActionForm";
import { requireAdmin } from "@/lib/auth";
import { dateTime, ITEM_STATUS, money, NEXT_STATUS, ORDER_STATUS, STORE_STATUS } from "@/lib/format";
import { db } from "@/lib/supabase/server";
import type { OrderItem, OrderStatus, Store } from "@/lib/types";
import { confirmItem } from "../shop/actions";
import { payStore, setStatus, updateStore } from "./actions";

export const metadata: Metadata = { title: "Admin" };
type Order = { id: string; number: string; status: OrderStatus; customer_name: string; phone: string; address: string; note: string; payment: "cash" | "card"; total: number; created_at: string; delivery_zones: { name: string }; items: (OrderItem & { stores: { name: string; spot: string; phone: string } })[] };
const VERB: Partial<Record<OrderStatus, string>> = { on_the_way: "Yola çıxdı", delivered: "Çatdırıldı", returned: "Qaytarıldı", cancelled: "Ləğv et" };

export default async function Page() {
  await requireAdmin();
  const supabase = await db();
  const [o, s] = await Promise.all([
    supabase.from("orders").select("id, number, status, customer_name, phone, address, note, payment, total, created_at, delivery_zones(name), items:order_items(id, product_name, color, size, unit_price, qty, status, stores(name, spot, phone))").order("created_at", { ascending: false }).limit(100),
    supabase.from("stores").select("*").order("created_at", { ascending: false }),
  ]);
  if (o.error || s.error) throw new Error((o.error ?? s.error)!.message);
  const orders = o.data as unknown as Order[], stores = s.data as Store[];
  const open = orders.filter((x) => NEXT_STATUS[x.status].length), closed = orders.filter((x) => !NEXT_STATUS[x.status].length);
  const pending = stores.filter((x) => x.status === "pending").length;
  return (
    <section className="band"><div className="wrap">
      <h1>Admin panel</h1>
      <div className="kpi"><div><b>{open.length}</b><span>Açıq sifariş</span></div><div><b>{orders.filter((x) => x.status === "on_the_way").length}</b><span>Yolda</span></div><div><b>{pending}</b><span>Təsdiq gözləyən mağaza</span></div><div><b>{stores.length}</b><span>Cəmi mağaza</span></div></div>
      <h2>Açıq sifarişlər</h2>
      {!open.length && <p className="mut">Açıq sifariş yoxdur.</p>}
      {open.map((x) => (
        <div className="ocard" key={x.id}>
          <div className="ln"><h3>{x.number}: {ORDER_STATUS[x.status]}</h3><span className="mut">{dateTime(x.created_at)}</span></div>
          <p>{x.customer_name}, <a href={`tel:${x.phone}`}>{x.phone}</a><br />{x.delivery_zones.name}, {x.address}{x.note && <><br />Qeyd: {x.note}</>}<br /><b>Qapıda {money(x.total)}, {x.payment === "card" ? "kartla" : "nağd"}</b></p>
          {x.items.map((i) => <div className="ln it" key={i.id}><span>{i.product_name}, {i.color}, {i.size} × {i.qty}<br /><span className="mut">{i.stores.name}, {i.stores.spot}, {i.stores.phone}. {ITEM_STATUS[i.status]}</span></span>
            {x.status === "new" && i.status === "pending" && <div className="acts"><ActionForm className="inl" ghost action={confirmItem.bind(null, i.id, true)} submit="Var" /><ActionForm className="inl" ghost action={confirmItem.bind(null, i.id, false)} submit="Yoxdur" /></div>}</div>)}
          <div className="acts">{NEXT_STATUS[x.status].map((n) => <ActionForm key={n} className="inl" ghost={n === "cancelled" || n === "returned"} action={setStatus.bind(null, x.id, n)} submit={VERB[n]!} />)}</div>
        </div>))}
      <h2>Mağazalar</h2>
      {!stores.length && <p className="mut">Hələ mağaza yoxdur.</p>}
      {stores.map((x) => (
        <div className="ocard" key={x.id}>
          <h3>{x.name}</h3><p className="mut">{x.spot}, {x.phone}</p>
          <ActionForm key={`${x.status}${x.commission_pct}`} className="inl wrapf" action={updateStore.bind(null, x.id)} submit="Yadda saxla">
            <label>Status<select name="status" defaultValue={x.status}>{Object.entries(STORE_STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
            <label>Komissiya, %<input name="commission" inputMode="decimal" defaultValue={x.commission_pct} /></label>
          </ActionForm>
          <ActionForm className="inl" ghost action={payStore.bind(null, x.id)} submit="Hesablaş: ödənildi kimi yaz" />
        </div>))}
      {closed.length > 0 && <><h2>Bağlanmış sifarişlər</h2>{closed.map((x) => <div className="ln" key={x.id}><span>{x.number}, {x.customer_name}</span><span className="mut nw">{ORDER_STATUS[x.status]}, {money(x.total)}</span></div>)}</>}
    </div></section>
  );
}
