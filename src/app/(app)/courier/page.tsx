import { Check, MapPin, MessageCircle, Navigation, Phone, Wallet } from "lucide-react";
import type { Metadata } from "next";
import { AutoRefresh } from "@/components/AutoRefresh";
import { DeliverySteps } from "@/components/DeliverySteps";
import { getScript, requireCourier } from "@/lib/auth";
import { CANCEL_BY, money, PAYMENT } from "@/lib/format";
import { db } from "@/lib/supabase/server";
import type { CourierRow, Delivery } from "@/lib/types";

export const metadata: Metadata = { title: "Çatdırılmalarım" };
const STEPS = ["Götür", "Təhvil ver", "Ödəniş al"];

async function Card({ x }: { x: Delivery }) {
  const t = await getScript();
  const step = x.status === "confirmed" ? 0 : x.status === "on_the_way" ? 1 : x.paid ? 3 : 2, off = x.status === "cancelled";
  const wa = x.phone.replace(/\D/g, "").replace(/^0/, "994"), exact = x.lat !== null && x.lng !== null, place = encodeURIComponent(`${x.zone}, ${x.address}`);
  // Nöqtə varsa, Waze yolu dərhal başladır. Yalnız yazılı ünvandırsa, axtarış açır ki, kuryer düzgün yeri seçsin.
  const waze = exact ? `https://waze.com/ul?ll=${x.lat},${x.lng}&navigate=yes` : `https://waze.com/ul?q=${place}`;
  const google = exact ? `https://www.google.com/maps/dir/?api=1&destination=${x.lat},${x.lng}` : `https://www.google.com/maps/search/?api=1&query=${place}`;
  return t(
    <article className={off ? "dcard off" : "dcard"}>
      {off && <div className="offbar" role="alert"><b>LƏĞV EDİLDİ</b><span>{x.cancel_by && CANCEL_BY[x.cancel_by]}: {x.cancel_reason}</span></div>}
      <div className="ln"><h2>{x.number}</h2><b className="numtag">{x.zone}</b></div>
      {!off && <ol className="prog">{STEPS.map((s, i) => <li key={s} className={i < step ? "on" : i === step ? "now" : ""}><span>{i < step ? <Check /> : i + 1}</span>{s}</li>)}</ol>}
      {!off && <div className="cust"><b>{x.customer_name}</b><span className="iline"><MapPin />{x.address}</span>{x.note && <span className="qeyd">Qeyd: {x.note}</span>}<span className="iline"><Wallet />{money(x.total)}, {PAYMENT[x.payment]}</span>
        <div className="calls"><a href={`tel:${x.phone}`}><Phone />Zəng</a><a href={`https://wa.me/${wa}`} target="_blank" rel="noreferrer"><MessageCircle />WhatsApp</a><a href={waze} target="_blank" rel="noreferrer"><Navigation />Waze</a></div>
        <small className="mut">{!exact && "Müştəri dəqiq nöqtə göndərməyib, ünvanı yoxla. "}<a href={google} target="_blank" rel="noreferrer">Google Maps-də aç</a></small></div>}
      <DeliverySteps o={x} />
    </article>
  );
}
export default async function Page() {
  const user = await requireCourier(), t = await getScript(), supabase = await db();
  const [o, st] = await Promise.all([supabase.rpc("courier_orders"), supabase.rpc("courier_stats", { p_period: "today" })]);
  if (o.error || st.error) throw new Error((o.error ?? st.error)!.message);
  const orders = o.data as Delivery[], s = st.data as CourierRow | null;
  const groups: [string, Delivery[]][] = [
    ["Ləğv edilib", orders.filter((x) => x.status === "cancelled")],
    ["Müştəriyə apar", orders.filter((x) => x.status === "on_the_way")],
    ["Mağazadan götür", orders.filter((x) => x.status === "confirmed")],
    ["Tamamla", orders.filter((x) => x.status === "delivered" || x.status === "returned")],
  ];
  return t(
    <section className="wrap page narrow">
      <AutoRefresh />
      <h1>Salam{user.full_name ? `, ${user.full_name.split(" ")[0]}` : ""}</h1>
      <div className="kpi three"><div className="lead"><b>{money(s?.on_hand ?? 0)}</b><span>Üzərindəki nağd</span></div><div><b>{groups[1][1].length + groups[2][1].length}</b><span>Açıq çatdırılma</span></div><div><b>{s?.delivered ?? 0}</b><span>Bu gün çatdırdın</span></div></div>
      {!orders.length && <div className="empty"><p>Açıq çatdırılma yoxdur. Yeni sifariş təyin olunanda bildiriş gələcək.</p></div>}
      {groups.filter(([, l]) => l.length).map(([name, l]) => <div key={name}><h2>{name}: {l.length}</h2>{l.map((x) => <Card key={x.id} x={x} />)}</div>)}
    </section>
  );
}
