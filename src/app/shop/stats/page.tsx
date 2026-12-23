import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { percent, PeriodSums, PeriodTabs, ProductTable, SalesChart, Tiles, toPeriod } from "@/components/Stats";
import { getMyStore, requireUser } from "@/lib/auth";
import { money } from "@/lib/format";
import { db } from "@/lib/supabase/server";
import type { StoreStats } from "@/lib/types";

export const metadata: Metadata = { title: "Mağaza statistikası" };

export default async function Page({ searchParams }: { searchParams: Promise<{ p?: string }> }) {
  const store = await getMyStore((await requireUser("/shop/stats")).id);
  if (!store) redirect("/shop");
  const period = toPeriod((await searchParams).p);
  const { data, error } = await (await db()).rpc("store_stats", { p_store: store.id, p_period: period });
  if (error) throw new Error(error.message);
  const s = data as StoreStats;
  return (
    <section className="band"><div className="wrap">
      <p className="crumbs"><Link href="/shop">{store.name}</Link> / <b>Statistika</b></p>
      <h1>Statistika</h1>
      <PeriodTabs path="/shop/stats" value={period} />
      <Tiles items={[[money(s.gross), "Satış"], [money(s.gross - s.commission), `Sənin payın, komissiya ${money(s.commission)}`], [s.sold_qty, `Satılan mal, ${s.orders} sifarişdə`], [`${s.returned_qty} (${percent(s.returned_qty, s.returned_qty + s.sold_qty)})`, `Qaytarılan mal, ${money(s.returned_gross)}`], [s.unavailable, "\u201cMal yoxdur\u201d cavabı"], [money(s.balance), "Sedmark-dan alacağın, indi"]]} />
      <SalesChart s={s} period={period} />
      <h2>Dövrlər üzrə satış</h2><PeriodSums s={s} />
      <ProductTable s={s} />
      <p className="mut">Satış mal müştəriyə təhvil veriləndə sayılır. Sənə indiyədək ödənilib: {money(s.paid_out)}.</p>
    </div></section>
  );
}
