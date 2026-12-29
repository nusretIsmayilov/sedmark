import { Languages } from "lucide-react";
import type { Metadata } from "next";
import { ActionForm } from "@/components/ActionForm";
import { AdminNav } from "@/components/AdminNav";
import { Avatar } from "@/components/Avatar";
import { requireAdmin } from "@/lib/auth";
import { money } from "@/lib/format";
import { db } from "@/lib/supabase/server";
import type { AdminStats } from "@/lib/types";
import { addCourier, giveCash, removeCourier, setCyrillic, settleCourier } from "../actions";

export const metadata: Metadata = { title: "Kuryerlər" };

export default async function Page() {
  await requireAdmin();
  const supabase = await db();
  const [{ data, error }, cyr] = await Promise.all([supabase.rpc("admin_stats", { p_period: "today" }), supabase.from("profiles").select("id, cyrillic, avatar_path").in("role", ["courier", "admin"])]);
  if (error || cyr.error) throw new Error((error ?? cyr.error)!.message);
  const reads = new Set(cyr.data.filter((x) => x.cyrillic).map((x) => x.id as string)), photos = new Map(cyr.data.map((x) => [x.id as string, x.avatar_path as string | null]));
  const couriers = (data as AdminStats).couriers;
  return (
    <section className="wrap page">
      <AdminNav at="/admin/couriers" />
      {!couriers.length && <p className="mut">Hələ kuryer yoxdur. Sifarişi özünə də təyin edə bilərsən.</p>}
      {couriers.map((c) => (
        <div className="ocard" key={c.id}>
          <div className="who"><Avatar name={c.name} path={photos.get(c.id)} bucket="avatars" size={48} /><h3>{c.name}{c.role === "admin" && " (admin)"}</h3></div>
          <p className="mut">{c.phone && <><a href={`tel:${c.phone}`}>{c.phone}</a>. </>}Açıq sifariş {c.active}. Bu gün çatdırdı {c.delivered}, qaytarıldı {c.returned}.{c.to_return > 0 && <b> Mağazaya qaytarmalı olduğu mal: {c.to_return}, geri alacağı pul: {money(c.refund_due)}.</b>}</p>
          <p>{c.on_hand < 0 ? <>Öz cibindən xərcləyib, ona borcumuz: <b>{money(-c.on_hand)}</b></> : <>Üzərindəki nağd pul: <b>{money(c.on_hand)}</b></>}{c.store_out > 0 && <span className="mut">. Bu gün mağazalara ödəyib: {money(c.store_out)}</span>}</p>
          {c.on_hand > 0 && <ActionForm className="inl" action={settleCourier.bind(null, c.id, c.on_hand)} submit="Nağd pulu təhvil aldım" confirm={{ title: "Pulu aldın?", text: `${c.name}: ${money(c.on_hand)} nağd.`, yes: "Bəli, aldım" }} />}
          {c.on_hand < 0 && <ActionForm className="inl" action={settleCourier.bind(null, c.id, c.on_hand)} submit="Borcu kuryerə ödədim" confirm={{ title: "Pulu verdin?", text: `${c.name}: ${money(-c.on_hand)} nağd.`, yes: "Bəli, verdim" }} />}
          <details><summary>Mağazalara ödəmək üçün nağd ver</summary><ActionForm className="inl wrapf" ghost action={giveCash.bind(null, c.id)} submit="Verdim"><label style={{ width: 160 }}>Məbləğ, ₼<input name="amount" inputMode="decimal" placeholder="200" required /></label></ActionForm></details>
          {c.role === "courier" && <><p>Səhifəsinin əlifbası: <b>{reads.has(c.id) ? "kiril" : "latın"}</b></p><ActionForm className="inl" ghost icon={<Languages />} action={setCyrillic.bind(null, c.id, !reads.has(c.id))} submit={reads.has(c.id) ? "Latına keçir" : "Kirilə keçir"} /></>}
        </div>))}
      <h2>Kuryer əlavə et</h2>
      <p className="mut">Kuryer əvvəlcə saytda qeydiyyatdan keçir, sonra onun qeydiyyat nömrəsini və ya emailini bura yaz.</p>
      <ActionForm className="inl wrapf" action={addCourier} submit="Əlavə et"><label style={{ width: 260 }}>Nömrə və ya email<input name="email" placeholder="050 555 12 34" required /></label></ActionForm>
      <details><summary>Kuryer hüququnu götür</summary><ActionForm className="inl wrapf" ghost action={removeCourier} submit="Götür"><label style={{ width: 260 }}>Nömrə və ya email<input name="email" placeholder="050 555 12 34" required /></label></ActionForm></details>
    </section>
  );
}
