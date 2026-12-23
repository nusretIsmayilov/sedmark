import type { Metadata } from "next";
import { AutoRefresh } from "@/components/AutoRefresh";
import { DeliverySteps } from "@/components/DeliverySteps";
import { PeriodTabs, Tiles, toPeriod } from "@/components/Stats";
import { requireCourier } from "@/lib/auth";
import { money, PAYMENT } from "@/lib/format";
import { db } from "@/lib/supabase/server";
import type { CourierRow, Delivery } from "@/lib/types";

export const metadata: Metadata = { title: "Kuryer" };

export default async function Page({ searchParams }: { searchParams: Promise<{ p?: string }> }) {
  await requireCourier();
  const { p } = await searchParams, period = toPeriod(p ?? "today"), supabase = await db();
  const [o, st] = await Promise.all([supabase.rpc("courier_orders"), supabase.rpc("courier_stats", { p_period: period })]);
  if (o.error || st.error) throw new Error((o.error ?? st.error)!.message);
  const orders = o.data as Delivery[], s = st.data as CourierRow | null;
  return (
    <section className="band narrow">
      <AutoRefresh />
      <h1>Çatdırılmalarım: {orders.length}</h1>
      {!orders.length && <p className="mut">Sənə təyin olunmuş açıq sifariş yoxdur. Yeni sifariş burada özü görünəcək.</p>}
      {orders.map((x) => (
        <div className="ocard" key={x.id}>
          <div className="ln"><h2>{x.number}</h2><b className="numtag">{x.zone}</b></div>
          <p>{x.customer_name}, <a href={`tel:${x.phone}`}>{x.phone}</a><br /><a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${x.zone}, ${x.address}`)}`} target="_blank" rel="noreferrer">{x.address}</a>{x.note && <><br />Qeyd: {x.note}</>}<br />Müştərinin seçimi: {PAYMENT[x.payment]}</p>
          <DeliverySteps o={x} />
        </div>))}
      <h2>Statistikam</h2>
      <PeriodTabs path="/courier" value={period} />
      {s && <Tiles items={[[money(s.on_hand), "Üzərindəki nağd pul, indi"], [s.delivered, "Çatdırıldı"], [s.returned, `Tam qaytarıldı, ${s.partial} hissəvi`], [money(s.cash), "Nağd yığılıb"], [money(s.card), "Kartla ödənilib"], [s.avg_minutes === null ? "yoxdur" : `${s.avg_minutes} dəq`, "Orta çatdırılma vaxtı"]]} />}
    </section>
  );
}
