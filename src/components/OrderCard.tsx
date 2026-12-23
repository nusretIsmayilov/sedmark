import { dateTime, itemLabel, money, ORDER_STATUS } from "@/lib/format";
import type { OrderStatus, TrackedOrder } from "@/lib/types";

export function OrderCard({ o }: { o: TrackedOrder }) {
  const flow: OrderStatus[] = o.status === "cancelled" ? ["new", "cancelled"] : ["new", "confirmed", "on_the_way", o.status === "returned" ? "returned" : "delivered"];
  const at = flow.indexOf(o.status);
  return (
    <div className="ocard">
      <div className="ln"><h2>{o.number}</h2><span className="mut">{dateTime(o.created_at)}</span></div>
      {o.items.map((i) => <div className="ln" key={i.id}><span>{itemLabel(i)} × {i.qty}{i.status === "unavailable" && <b className="err"> (mağazada qalmayıb)</b>}{i.outcome === "returned" && <span className="mut"> (qaytarıldı)</span>}</span><span className="nw">{money(i.unit_price * i.qty)}</span></div>)}
      <div className="ln"><span>Çatdırılma</span><span>{money(o.delivery_fee)}</span></div>
      <div className="ln big"><span>Cəmi, {o.payment === "card" ? "kartla" : "nağd"}</span><span className="nw">{money(o.total)}</span></div>
      <ol className="steps">{flow.map((s, i) => <li key={s} className={i <= at ? "on" : ""}>{ORDER_STATUS[s]}</li>)}</ol>
    </div>
  );
}
