import type { Metadata } from "next";
import { AdminNav } from "@/components/AdminNav";
import { CancelTable, percent, PeriodSums, PeriodTabs, ProductTable, SalesChart, Tiles, toPeriod } from "@/components/Stats";
import { requireAdmin } from "@/lib/auth";
import { money, ORDER_STATUS } from "@/lib/format";
import { db } from "@/lib/supabase/server";
import type { AdminStats, OrderStatus } from "@/lib/types";

export const metadata: Metadata = { title: "Statistika" };

export default async function Page({ searchParams }: { searchParams: Promise<{ p?: string }> }) {
  await requireAdmin();
  const period = toPeriod((await searchParams).p);
  const { data, error } = await (await db()).rpc("admin_stats", { p_period: period });
  if (error) throw new Error(error.message);
  const s = data as AdminStats;
  const placed = Object.values(s.statuses).reduce((a, b) => a + b, 0);
  const sum = (k: "on_hand" | "refund_due") => s.couriers.reduce((a, x) => a + x[k], 0), owe = s.couriers.reduce((a, x) => a + Math.max(0, -x.on_hand), 0);
  return (
    <section className="wrap page">
      <AdminNav at="/admin/stats" />
      <PeriodTabs path="/admin/stats" value={period} />
      <Tiles items={[[money(s.commission + s.fees), `Sedmark gəliri: komissiya ${money(s.commission)}, çatdırılma ${money(s.fees)}`], [money(s.gross), "Satış"], [s.orders, `Çatdırılan sifariş, orta ${money(s.orders ? s.gross / s.orders : 0)}`], [s.sold_qty, "Satılan mal"], [`${s.returned_qty} (${percent(s.returned_qty, s.returned_qty + s.sold_qty)})`, `Qaytarılan mal, ${money(s.returned_gross)}`], [placed, `Verilən sifariş, ${s.cancelled.orders} ləğv`]]} />
      <h2>Pul indi haradadır</h2>
      <Tiles items={[[money(sum("on_hand") + owe), "Kuryerlərin üzərində nağd"], [money(owe), "Kuryerlərə borcumuz, öz cibindən ödəyiblər"], [money(sum("refund_due")), "Qaytarılan mal üçün mağazalardan geri alınacaq"], [money(s.unpaid), "Çatdırılıb, ödəniş yazılmayıb"]]} />
      <SalesChart s={s} period={period} />
      <h2>Dövrlər üzrə satış</h2><PeriodSums s={s} />
      <h2>Mağazalar</h2>
      <div className="scroll"><table><thead><tr><th>Mağaza</th><th className="n">Satıldı</th><th className="n">Qaytarıldı</th><th className="n">Satış</th><th className="n">Komissiya</th></tr></thead><tbody>{s.stores.map((x) => <tr key={x.id}><td>{x.name}</td><td className="n">{x.sold}</td><td className="n">{x.returned} ({percent(x.returned, x.returned + x.sold)})</td><td className="n">{money(x.gross)}</td><td className="n">{money(x.commission)}</td></tr>)}</tbody></table></div>
      <h2>Kuryerlər</h2>
      {!s.couriers.length ? <p className="mut">Hələ kuryer yoxdur.</p> : <div className="scroll"><table><thead><tr><th>Kuryer</th><th className="n">Çatdırdı</th><th className="n">Tam qaytarma</th><th className="n">Hissəvi</th><th className="n">Yolda ləğv</th><th className="n">Orta vaxt</th><th className="n">Nağd</th><th className="n">Kart</th><th className="n">Üzərində</th></tr></thead><tbody>{s.couriers.map((c) => <tr key={c.id}><td>{c.name}</td><td className="n">{c.delivered}</td><td className="n">{c.returned}</td><td className="n">{c.partial}</td><td className="n">{c.cancelled}</td><td className="n">{c.avg_minutes === null ? "" : `${c.avg_minutes} dəq`}</td><td className="n">{money(c.cash)}</td><td className="n">{money(c.card)}</td><td className="n">{money(c.on_hand)}</td></tr>)}</tbody></table></div>}
      <ProductTable s={s} />
      <CancelTable c={s.cancelled} />
      {s.zones.length > 0 && <><h2>Zonalar</h2><table><thead><tr><th>Zona</th><th className="n">Sifariş</th><th className="n">Satış</th></tr></thead><tbody>{s.zones.map((z) => <tr key={z.name}><td>{z.name}</td><td className="n">{z.orders}</td><td className="n">{money(z.gross)}</td></tr>)}</tbody></table></>}
      {placed > 0 && <><h2>Verilən sifarişlərin vəziyyəti</h2><table><tbody>{(Object.keys(ORDER_STATUS) as OrderStatus[]).filter((k) => s.statuses[k]).map((k) => <tr key={k}><td>{ORDER_STATUS[k]}</td><td className="n">{s.statuses[k]}</td></tr>)}</tbody></table></>}
    </section>
  );
}
