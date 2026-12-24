import type { Metadata } from "next";
import Link from "next/link";
import { Crumbs, Sets } from "@/components/Listing";
import { loadBundles } from "@/lib/bundles";
import { AREA } from "@/lib/site";
import { storeCards } from "@/lib/stores";

export async function generateMetadata(): Promise<Metadata> {
  return { title: "Geyim dəstləri və kombinlər: birlikdə daha ucuz", description: `Sədərək mağazalarından hazır dəstlər. Birlikdə al, daha az ödə, qapıda yoxla. ${AREA}a çatdırılma.`, alternates: { canonical: "/destler" }, robots: (await loadBundles({})).length ? undefined : { index: false, follow: true } };
}
export default async function Page() {
  const sets = await loadBundles({}), stores = await storeCards(sets.map((b) => b.store_id));
  return <div className="wrap page"><Crumbs list={[["Dəstlər", "/destler"]]} /><div className="sech"><h1>Dəstlər</h1></div>
    {sets.length ? <Sets list={sets} stores={stores} /> : <div className="empty"><p>Hələ dəst yoxdur.</p><Link className="btn ghost" href="/">Ana səhifəyə qayıt</Link></div>}</div>;
}
