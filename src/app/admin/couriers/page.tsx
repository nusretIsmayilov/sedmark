import type { Metadata } from "next";
import { ActionForm } from "@/components/ActionForm";
import { AdminNav } from "@/components/AdminNav";
import { requireAdmin } from "@/lib/auth";
import { money } from "@/lib/format";
import { db } from "@/lib/supabase/server";
import type { AdminStats } from "@/lib/types";
import { addCourier, removeCourier, settleCourier } from "../actions";

export const metadata: Metadata = { title: "Kuryerlər" };

export default async function Page() {
  await requireAdmin();
  const { data, error } = await (await db()).rpc("admin_stats", { p_period: "today" });
  if (error) throw new Error(error.message);
  const couriers = (data as AdminStats).couriers;
  return (
    <section className="band"><div className="wrap">
      <AdminNav at="/admin/couriers" />
      {!couriers.length && <p className="mut">Hələ kuryer yoxdur. Sifarişi özünə də təyin edə bilərsən.</p>}
      {couriers.map((c) => (
        <div className="ocard" key={c.id}>
          <h3>{c.name}{c.role === "admin" && " (admin)"}</h3>
          <p className="mut">{c.phone && <><a href={`tel:${c.phone}`}>{c.phone}</a>. </>}Açıq sifariş {c.active}. Bu gün çatdırdı {c.delivered}, qaytarıldı {c.returned}.</p>
          <p>Üzərindəki nağd pul: <b>{money(c.on_hand)}</b></p>
          {c.on_hand > 0 && <ActionForm className="inl" action={settleCourier.bind(null, c.id)} submit="Nağd pulu təhvil aldım" />}
        </div>))}
      <h2>Kuryer əlavə et</h2>
      <p className="mut">Kuryer əvvəlcə saytda qeydiyyatdan keçir, sonra onun emailini bura yaz.</p>
      <ActionForm className="inl wrapf" action={addCourier} submit="Əlavə et"><label style={{ width: 260 }}>Email<input name="email" type="email" required /></label></ActionForm>
      <details><summary>Kuryer hüququnu götür</summary><ActionForm className="inl wrapf" ghost action={removeCourier} submit="Götür"><label style={{ width: 260 }}>Email<input name="email" type="email" required /></label></ActionForm></details>
    </div></section>
  );
}
