import type { Metadata } from "next";
import { ActionForm } from "@/components/ActionForm";
import { AdminNav } from "@/components/AdminNav";
import { AutoRefresh } from "@/components/AutoRefresh";
import { DeliverySteps } from "@/components/DeliverySteps";
import { History } from "@/components/History";
import { Thumb } from "@/components/OrderCard";
import { requireAdmin } from "@/lib/auth";
import { dateTime, itemLabel, itemMoney, itemState, money, net, PAYMENT } from "@/lib/format";
import { REASONS } from "@/lib/reason";
import { db } from "@/lib/supabase/server";
import type { CancelBy, Delivery, OrderItem, OrderStatus } from "@/lib/types";
import { cancelItem, confirmItem } from "../shop/actions";
import { assignCourier, cancelOrder, continuePartial } from "./actions";

export const metadata: Metadata = { title: "Admin" };
type Item = OrderItem & { bundle_group: string | null; bundle_name: string | null; list_price: number | null; store_id: string; stores: { name: string; spot: string; phone: string } };
type Order = { id: string; number: string; status: OrderStatus; customer_name: string; phone: string; address: string; note: string; payment: "cash" | "card"; delivery_fee: number; total: number; created_at: string; paid_at: string | null; paid_method: "cash" | "card" | null; paid_amount: number | null; courier_id: string | null; lat: number | null; lng: number | null; cancel_by: CancelBy | null; cancel_reason: string | null; delivery_zones: { name: string }; items: Item[] };
const FIELDS = "id, number, status, customer_name, phone, address, note, payment, delivery_fee, total, created_at, paid_at, paid_method, paid_amount, courier_id, lat, lng, cancel_by, cancel_reason, delivery_zones(name), items:order_items(id, product_name, color, size, unit_price, qty, status, outcome, picked_up_at, returned_to_store_at, image_path, cancel_by, cancel_reason, store_id, bundle_group, bundle_name, list_price, commission_pct, store_paid, store_refund, stores(name, spot, phone))";

const toDelivery = (x: Order): Delivery => ({
  ...x, zone: x.delivery_zones.name, paid: !!x.paid_at,
  items: x.items.filter((i) => i.status === "confirmed").map((i) => ({ ...i, picked: !!i.picked_up_at, back: !!i.returned_to_store_at, pay: net(i.unit_price, i.qty, i.commission_pct ?? 0), refund: i.store_paid ?? 0, store: i.stores.name, spot: i.stores.spot, store_phone: i.stores.phone })),
});

export default async function Page() {
  const me = await requireAdmin(), supabase = await db();
  const [open, closed, people, returning] = await Promise.all([
    supabase.from("orders").select(FIELDS).or("status.in.(new,confirmed,on_the_way),and(status.in.(delivered,returned),paid_at.is.null)").order("created_at").limit(200),
    supabase.from("orders").select(FIELDS).or("status.eq.cancelled,paid_at.not.is.null").order("created_at", { ascending: false }).limit(50),
    supabase.from("profiles").select("id, full_name, role").in("role", ["courier", "admin"]).order("full_name"),
    supabase.from("orders").select(`${FIELDS}, wait:order_items!inner(id)`).in("wait.outcome", ["returned", "cancelled"]).not("wait.picked_up_at", "is", null).is("wait.returned_to_store_at", null).order("created_at").limit(100),
  ]);
  const error = open.error ?? closed.error ?? people.error ?? returning.error;
  if (error) throw new Error(error.message);
  const orders = open.data as unknown as Order[], back = (returning.data as unknown as Order[]).filter((x) => !orders.some((o) => o.id === x.id));
  const done = (closed.data as unknown as Order[]).filter((x) => !back.some((b) => b.id === x.id));
  const name = (id: string | null) => people.data!.find((p) => p.id === id)?.full_name ?? "Kuryer";
  const groups: [string, Order[]][] = [
    ["Mağaza təsdiqini gözləyir", orders.filter((x) => x.status === "new")],
    ["Kuryer təyin et", orders.filter((x) => x.status === "confirmed" && !x.courier_id)],
    ["Kuryer malı götürəcək", orders.filter((x) => x.status === "confirmed" && x.courier_id)],
    ["Yolda", orders.filter((x) => x.status === "on_the_way")],
    ["Ödəniş gözləyir", orders.filter((x) => x.status === "delivered" || x.status === "returned")],
    ["Mal mağazaya qayıdır", back],
  ];
  return (
    <section className="wrap page">
      <AutoRefresh /><AdminNav at="/admin" />
      <div className="kpi">{groups.map(([t, l]) => <div key={t}><b>{l.length}</b><span>{t}</span></div>)}</div>
      {!orders.length && !back.length && <p className="mut">Açıq sifariş yoxdur.</p>}
      {groups.filter(([, l]) => l.length).map(([title, list]) => <div key={title}><h2>{title}: {list.length}</h2>{list.map((x) => {
        const waiting = x.items.some((i) => i.status === "pending"), some = x.items.some((i) => i.status === "confirmed");
        const picked = x.items.some((i) => i.picked_up_at);
        return (
          <div className="ocard" key={x.id}>
            <div className="ln"><h3>{x.number}</h3><span className="mut">{dateTime(x.created_at)}</span></div>
            <p>{x.customer_name}, <a href={`tel:${x.phone}`}>{x.phone}</a><br />{x.delivery_zones.name}, {x.address}{x.note && <><br />Qeyd: {x.note}</>}<br /><b>{money(x.total)}, {PAYMENT[x.payment]}</b>{x.courier_id && <><br />Kuryer: <b>{name(x.courier_id)}</b></>}</p>
            {x.items.map((i) => <div className="oi" key={i.id}><Thumb path={i.image_path} /><span><b>{itemLabel(i)} × {i.qty}</b><small className="mut">{i.stores.name}, {i.stores.spot}, {i.stores.phone}</small>{i.bundle_name && <small className="mut">Dəst: {i.bundle_name}</small>}<small className={i.cancel_reason ? "err" : "state"}>{itemState(i)}{i.cancel_reason && `: ${i.cancel_reason}`}</small>{itemMoney(i) && <small className="state">{itemMoney(i)}</small>}</span>
              {x.status === "new" && i.status === "pending" && <div className="acts"><ActionForm className="inl" ghost action={confirmItem.bind(null, i.id)} submit="Var" /><ActionForm className="inl" ghost danger action={cancelItem.bind(null, i.id)} submit="Yoxdur" confirm={{ title: "Bu mal ləğv edilsin?", text: itemLabel(i), yes: "Ləğv et", danger: true, reasons: REASONS.store }} /></div>}</div>)}
            {x.status === "new" && !waiting && <p className="note">{some ? "Bəzi mallar mağazada yoxdur. Müştəriyə zəng et: qalanı ilə razıdırsa, davam et." : "Malların heç biri mağazada yoxdur. Müştəriyə xəbər ver və ləğv et."}</p>}
            {x.status === "confirmed" && !picked && <ActionForm key={x.courier_id} className="inl wrapf" action={assignCourier.bind(null, x.id)} submit={x.courier_id ? "Kuryeri dəyiş" : "Təyin et"}>
              <label>Kuryer<select name="courier" defaultValue={x.courier_id ?? ""}><option value="">Seç</option>{people.data!.map((p) => <option key={p.id} value={p.id}>{p.id === me.id ? "Özüm" : p.full_name ?? "Adsız"}</option>)}</select></label></ActionForm>}
            <div className="acts">
              {x.status === "new" && !waiting && some && <ActionForm className="inl" action={continuePartial.bind(null, x.id)} submit="Qalan mallarla davam et" />}
              {["new", "confirmed", "on_the_way"].includes(x.status) && <ActionForm className="inl" ghost danger action={cancelOrder.bind(null, x.id)} submit="Ləğv et" confirm={{ title: `${x.number} ləğv edilsin?`, text: "Müştəri, mağaza və kuryer səbəbi görəcək.", yes: "Ləğv et", danger: true, reasons: REASONS.admin }} />}
            </div>
            {x.status !== "new" && <details><summary>Kuryerin addımını özün et</summary><DeliverySteps o={toDelivery(x)} /></details>}
          </div>);
      })}</div>)}
      {done.length > 0 && <><h2>Tarixçə</h2><History list={done.map((x) => ({ ...x, customer: x.customer_name, courier: x.courier_id && name(x.courier_id), amount: x.paid_amount ?? x.total }))} /></>}
    </section>
  );
}
