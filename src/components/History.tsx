import { Bike, ChevronDown } from "lucide-react";
import { CANCEL_BY, dateTime, itemLabel, itemMoney, itemState, money, ORDER_STATUS, PAYMENT } from "@/lib/format";
import type { CancelBy, OrderItem, OrderStatus } from "@/lib/types";
import { Thumb } from "./OrderCard";

export type Past = { id: string; number: string; status: OrderStatus; customer: string; courier: string | null; created_at: string; amount: number; paid_method: "cash" | "card" | null; cancel_by: CancelBy | null; cancel_reason: string | null; items: (OrderItem & { stores: { name: string } })[] };
const MONTHS = ["yanvar", "fevral", "mart", "aprel", "may", "iyun", "iyul", "avqust", "sentyabr", "oktyabr", "noyabr", "dekabr"];
const day = (d: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Baku" }).format(d);
function dayName(key: string, now: Date) {
  if (key === day(now)) return "Bu gün";
  if (key === day(new Date(now.getTime() - 86400_000))) return "Dünən";
  const [y, m, d] = key.split("-").map(Number);
  return `${d} ${MONTHS[m - 1]}${key.slice(0, 4) === day(now).slice(0, 4) ? "" : ` ${y}`}`;
}
/** Bitmiş sifarişlər günlərə bölünür. Sətrə toxunanda mallar açılır. */
export function History({ list }: { list: Past[] }) {
  const now = new Date(), days = new Map<string, Past[]>();
  for (const x of list) { const k = day(new Date(x.created_at)); days.set(k, [...(days.get(k) ?? []), x]); }
  return [...days].map(([k, orders]) => (
    <div className="hday" key={k}><h3>{dayName(k, now)}</h3><div className="hbox">{orders.map((x) => (
      <details className="hrow" key={x.id}>
        <summary>
          <span className="hm"><b>{x.customer}</b><small className="mut">{x.number}, {dateTime(x.created_at).slice(-5)}</small>{x.courier && <small className="mut hc"><Bike aria-label="Kuryer" />{x.courier}</small>}</span>
          <span className="he"><b className="pr">{money(x.amount)}</b>{x.paid_method && <small className="mut">{PAYMENT[x.paid_method]}</small>}<b className={`pill ${x.status}`}>{ORDER_STATUS[x.status]}</b></span>
          <ChevronDown className="chev" />
        </summary>
        {x.cancel_by && <p className="err">{CANCEL_BY[x.cancel_by]}: {x.cancel_reason}</p>}
        {x.items.map((i) => <div className="oi" key={i.id}><Thumb path={i.image_path} /><span><b>{itemLabel(i)} × {i.qty}</b><small className="mut">{i.stores.name}. {itemState(i)}{itemMoney(i) && `. ${itemMoney(i)}`}</small>{i.bundle_name && <small className="mut">Dəst: {i.bundle_name}</small>}</span><span className="nw">{money(i.unit_price * i.qty)}</span></div>)}
      </details>))}</div></div>));
}
