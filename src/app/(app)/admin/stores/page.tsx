import type { Metadata } from "next";
import { AdminNav } from "@/components/AdminNav";
import { StoreList } from "@/components/StoreList";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/supabase/server";
import type { AdminStats, Store } from "@/lib/types";

export const metadata: Metadata = { title: "Mağazalar" };

export default async function Page() {
  await requireAdmin();
  const supabase = await db();
  const [s, st] = await Promise.all([supabase.from("stores").select("*, profiles!stores_owner_id_fkey(full_name)").order("name"), supabase.rpc("admin_stats", { p_period: "all" })]);
  if (s.error || st.error) throw new Error((s.error ?? st.error)!.message);
  const stats = new Map((st.data as AdminStats).stores.map((x) => [x.id, x]));
  const stores = (s.data as (Store & { profiles: { full_name: string | null } | null })[]).map(({ profiles, ...x }) => ({ ...x, owner: profiles?.full_name ?? "", gross: stats.get(x.id)?.gross ?? 0, returned: stats.get(x.id)?.returned ?? 0 }));
  return <section className="wrap page"><AdminNav at="/admin/stores" /><StoreList stores={stores} /></section>;
}
