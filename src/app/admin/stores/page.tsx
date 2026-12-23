import type { Metadata } from "next";
import { ActionForm } from "@/components/ActionForm";
import { AdminNav } from "@/components/AdminNav";
import { Avatar } from "@/components/Avatar";
import { requireAdmin } from "@/lib/auth";
import { money, STORE_STATUS } from "@/lib/format";
import { db } from "@/lib/supabase/server";
import type { AdminStats, Store } from "@/lib/types";
import { payStore, updateStore } from "../actions";

export const metadata: Metadata = { title: "Mağazalar" };

export default async function Page() {
  await requireAdmin();
  const supabase = await db();
  const [s, st] = await Promise.all([supabase.from("stores").select("*").order("created_at", { ascending: false }), supabase.rpc("admin_stats", { p_period: "all" })]);
  if (s.error || st.error) throw new Error((s.error ?? st.error)!.message);
  const stats = new Map((st.data as AdminStats).stores.map((x) => [x.id, x]));
  const rank = { pending: 0, approved: 1, suspended: 2 };
  const stores = (s.data as Store[]).sort((a, b) => rank[a.status] - rank[b.status]);
  return (
    <section className="wrap page">
      <AdminNav at="/admin/stores" />
      {!stores.length && <p className="mut">Hələ mağaza yoxdur.</p>}
      {stores.map((x) => {
        const m = stats.get(x.id);
        return (
          <div className="ocard" key={x.id}>
            <h3><Avatar name={x.name} path={x.logo_path} size={32} />{x.name} <span className={`tagst ${x.status}`}>{STORE_STATUS[x.status]}</span></h3>
            <p className="mut">{x.spot}, <a href={`tel:${x.phone}`}>{x.phone}</a>. Cəmi satış {money(m?.gross ?? 0)}, qaytarma {m?.returned ?? 0} mal.</p>
            <ActionForm key={`${x.status}${x.commission_pct}`} className="inl wrapf" action={updateStore.bind(null, x.id)} submit="Yadda saxla">
              <label>Status<select name="status" defaultValue={x.status}>{Object.entries(STORE_STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
              <label>Komissiya, %<input name="commission" inputMode="decimal" defaultValue={x.commission_pct} /></label>
            </ActionForm>
            {m && m.balance > 0 ? <><p>Mağazaya borcumuz: <b>{money(m.balance)}</b></p><ActionForm className="inl" ghost action={payStore.bind(null, x.id)} submit="Ödənildi kimi yaz" confirm={{ title: "Mağazaya pul verildi?", text: `${x.name}: ${money(m.balance)}. Bu, hesablaşmanı bağlayır və geri qaytarılmır.`, yes: "Bəli, ödənildi" }} /></> : <p className="mut">Mağazaya borc yoxdur.</p>}
          </div>);
      })}
    </section>
  );
}
