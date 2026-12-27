import type { Metadata } from "next";
import { PeriodTabs, Tiles, toPeriod } from "@/components/Stats";
import { getScript, requireCourier } from "@/lib/auth";
import { money } from "@/lib/format";
import { db } from "@/lib/supabase/server";
import type { CourierRow } from "@/lib/types";

export const metadata: Metadata = { title: "Statistikam" };
export default async function Page({ searchParams }: { searchParams: Promise<{ p?: string }> }) {
  await requireCourier();
  const t = await getScript();
  const period = toPeriod((await searchParams).p);
  const { data, error } = await (await db()).rpc("courier_stats", { p_period: period });
  if (error) throw new Error(error.message);
  const s = data as CourierRow | null;
  return t(
    <section className="wrap page narrow"><h1>Statistikam</h1>{PeriodTabs({ path: "/courier/stats", value: period })}
      {s ? Tiles({ items: [[money(s.on_hand), "Üzərindəki nağd pul, indi"], [s.delivered, "Çatdırıldı"], [s.returned, `Tam qaytarıldı, ${s.partial} hissəvi`], [s.cancelled, "Yolda ləğv edildi"], [money(s.cash), "Nağd yığılıb"], [money(s.card), "Kartla ödənilib"], [s.avg_minutes === null ? "yoxdur" : `${s.avg_minutes} dəq`, "Orta çatdırılma vaxtı"], [s.to_return, "Mağazaya qaytarmalı olduğun mal"]] }) : <p className="mut">Hələ çatdırılma yoxdur.</p>}
    </section>
  );
}
