import type { Metadata } from "next";
import Link from "next/link";
import { Crumbs, FilterBar, Grid, Pager } from "@/components/Listing";
import { listProducts } from "@/lib/catalog";
import { AREA } from "@/lib/site";

export async function generateMetadata(): Promise<Metadata> {
  return { title: "Endirimlər: Sədərək mağazalarından ucuz mallar", description: `Sədərək mağazalarında bu günün endirimləri. Qapıda yoxla, bəyənsən ödə. ${AREA}a çatdırılma.`, alternates: { canonical: "/endirim" }, robots: (await listProducts({ sale: true })).products.length ? undefined : { index: false, follow: true } };
}
export default async function Page() {
  const { products, stores, more } = await listProducts({ sale: true });
  return <div className="wrap page"><Crumbs list={[["Endirimlər", "/endirim"]]} /><div className="sech"><h1>Endirimdə</h1><FilterBar hidden={{ sale: 1 }} /></div>
    {products.length ? <Grid products={products} stores={stores} /> : <div className="empty"><p>Hazırda endirim yoxdur.</p><Link className="btn ghost" href="/">Ana səhifəyə qayıt</Link></div>}
    <Pager next={more ? "/axtar?sale=1&page=2" : undefined} /></div>;
}
