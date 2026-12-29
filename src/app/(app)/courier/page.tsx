import { Check, MapPin, MessageCircle, Navigation, Phone, Route, Wallet } from "lucide-react";
import type { Metadata } from "next";
import { AutoRefresh } from "@/components/AutoRefresh";
import { DeliverySteps } from "@/components/DeliverySteps";
import { getScript, requireCourier } from "@/lib/auth";
import { CANCEL_BY, money, PAYMENT } from "@/lib/format";
import { length, type Point, routeLink, SEDEREK, sortRoute } from "@/lib/route";
import { db } from "@/lib/supabase/server";
import type { CourierRow, Delivery } from "@/lib/types";

export const metadata: Metadata = { title: "Çatdırılmalarım" };
const STEPS = ["Götür və ödə", "Təhvil ver", "Ödəniş al"];

async function Card({ x, stop }: { x: Delivery; stop?: number }) {
  const t = await getScript();
  const step = x.status === "confirmed" ? 0 : x.status === "on_the_way" ? 1 : x.paid ? 3 : 2, off = x.status === "cancelled", done = !off && step === 3;
  const wa = x.phone.replace(/\D/g, "").replace(/^0/, "994"), exact = x.lat !== null && x.lng !== null, place = encodeURIComponent(`${x.zone}, ${x.address}`);
  // Nöqtə varsa, Waze yolu dərhal başladır. Yalnız yazılı ünvandırsa, axtarış açır ki, kuryer düzgün yeri seçsin.
  const waze = exact ? `https://waze.com/ul?ll=${x.lat},${x.lng}&navigate=yes` : `https://waze.com/ul?q=${place}`;
  const google = exact ? `https://www.google.com/maps/dir/?api=1&destination=${x.lat},${x.lng}` : `https://www.google.com/maps/search/?api=1&query=${place}`;
  return t(
    <article className={off ? "dcard off" : "dcard"}>
      {off && <div className="offbar" role="alert"><b>LƏĞV EDİLDİ</b><span>{x.cancel_by && CANCEL_BY[x.cancel_by]}: {x.cancel_reason}</span></div>}
      <div className="ln"><h2>{stop && <span className="stopn">{stop}</span>}{x.number}</h2><b className="numtag">{x.zone}</b></div>
      {!off && !done && <ol className="prog">{STEPS.map((s, i) => <li key={s} className={i < step ? "on" : i === step ? "now" : ""}><span>{i < step ? <Check /> : i + 1}</span>{s}</li>)}</ol>}
      {!off && !done && <div className="cust"><b>{x.customer_name}</b><span className="iline"><MapPin />{x.address}</span>{x.note && <span className="qeyd">Qeyd: {x.note}</span>}<span className="iline"><Wallet />{money(x.total)}, {PAYMENT[x.payment]}</span>
        <div className="calls"><a href={`tel:${x.phone}`}><Phone />Zəng</a><a href={`https://wa.me/${wa}`} target="_blank" rel="noreferrer"><MessageCircle />WhatsApp</a><a href={waze} target="_blank" rel="noreferrer"><Navigation />Waze</a></div>
        <small className="mut">{!exact && "Müştəri dəqiq nöqtə göndərməyib, ünvanı yoxla. "}<a href={google} target="_blank" rel="noreferrer">Google Maps-də aç</a></small></div>}
      <DeliverySteps o={x} />
    </article>
  );
}
export default async function Page() {
  const user = await requireCourier(), t = await getScript(), supabase = await db();
  const [o, st, last] = await Promise.all([supabase.rpc("courier_orders"), supabase.rpc("courier_stats", { p_period: "today" }), supabase.rpc("courier_last_stop")]);
  if (o.error || st.error) throw new Error((o.error ?? st.error)!.message);
  const orders = o.data as Delivery[], s = st.data as CourierRow | null;
  // Yoldakı sifarişlər ən qısa yol üzrə: Sədərəkdən və ya son çatdırılan ünvandan. Nöqtəsi olmayanlar sonda, zona üzrə.
  const road = orders.filter((x) => x.status === "on_the_way"), from = (last.data as Point | null) ?? SEDEREK;
  const exact = sortRoute(from, road.flatMap((x) => (x.lat !== null && x.lng !== null ? [{ ...x, lat: x.lat, lng: x.lng }] : [])));
  const vague = road.filter((x) => x.lat === null || x.lng === null).sort((a, b) => a.zone.localeCompare(b.zone, "az"));
  const ready = orders.filter((x) => x.status === "confirmed"), ended = orders.filter((x) => x.status === "delivered" || x.status === "returned");
  const total = (l: Delivery[], f: (i: Delivery["items"][number]) => number) => Math.round(l.reduce((a, x) => a + x.items.reduce((b, i) => b + f(i), 0), 0) * 100) / 100;
  const toPay = total(ready, (i) => (i.picked ? 0 : i.pay)), toGet = total(orders, (i) => (i.picked && !i.back && (i.outcome === "returned" || i.outcome === "cancelled") ? i.refund : 0)), hand = s?.on_hand ?? 0;
  const groups: [string, Delivery[]][] = [
    ["Ləğv edilib", orders.filter((x) => x.status === "cancelled")],
    ["Müştəriyə apar", [...exact, ...vague]],
    ["Mağazadan götür", ready],
    ["Ödənişi al", ended.filter((x) => !x.paid)],
    ["Sədərəkdə mağazaya qaytar", ended.filter((x) => x.paid)],
  ];
  return t(
    <section className="wrap page narrow">
      <AutoRefresh />
      <h1>Salam{user.full_name ? `, ${user.full_name.split(" ")[0]}` : ""}</h1>
      <div className="kpi three"><div className="lead"><b>{money(Math.abs(hand))}</b><span>{hand < 0 ? "Öz cibindən verdin, Sedmark qaytaracaq" : "Üzərindəki nağd"}</span></div><div><b>{road.length + ready.length}</b><span>Açıq çatdırılma</span></div><div><b>{s?.delivered ?? 0}</b><span>Bu gün çatdırdın</span></div></div>
      {toPay > 0 && <p className="note">Mağazalara ödəyəcəksən: <b>{money(toPay)}</b>.{hand < toPay && ` Üzərində ${money(Math.max(0, hand))} var, ${money(Math.round((toPay - Math.max(0, hand)) * 100) / 100)} çatmır. Sedmark-dan al.`}</p>}
      {toGet !== 0 && <p className="note">{toGet > 0 ? "Mağazalardan geri alacaqsan" : "Mağazalara əlavə verəcəksən"}: <b>{money(Math.abs(toGet))}</b>.</p>}
      {!orders.length && <div className="empty"><p>Açıq çatdırılma yoxdur. Yeni sifariş təyin olunanda bildiriş gələcək.</p></div>}
      {groups.filter(([, l]) => l.length).map(([name, l]) => <div key={name}><h2>{name}: {l.length}</h2>
        {l[0].status === "on_the_way" && l.length > 1 && <div className="routeb"><p className="mut">{exact.length > 1 ? `Ən qısa yol üzrə düzülüb, düz xətlə təxminən ${Math.round(length(from, exact))} km.` : "Dəqiq nöqtəsi olan ünvan azdır, sıra zona üzrədir."}{exact.length > 1 && vague.length > 0 && ` Dəqiq nöqtəsi olmayan ${vague.length} ünvan sondadır.`}</p>{exact.length > 0 && <a className="btn yel" href={`https://waze.com/ul?ll=${exact[0].lat},${exact[0].lng}&navigate=yes`} target="_blank" rel="noreferrer"><Navigation />Waze: növbəti ünvan, {exact[0].number}</a>}{exact.length > 1 && <><small className="mut">Təhvil verəndən sonra buraya qayıt, düymə özü növbəti ünvana keçəcək.</small><a className="btn ghost" href={routeLink(exact)} target="_blank" rel="noreferrer"><Route />Bütün yol, Google Maps</a></>}</div>}
        {l.map((x, i) => <Card key={x.id} x={x} stop={x.status === "on_the_way" && l.length > 1 ? i + 1 : undefined} />)}</div>)}
    </section>
  );
}
