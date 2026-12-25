import { BadgeCheck, ChevronDown, HandCoins, LayoutGrid, Search, Shirt } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { CategoryArt, Stall } from "@/components/CategoryArt";
import { JsonLd } from "@/components/JsonLd";
import { FilterBar, Grid, Pager, Sets } from "@/components/Listing";
import { loadBundles } from "@/lib/bundles";
import { listProducts } from "@/lib/catalog";
import { getCategories } from "@/lib/categories";
import { CONTACT } from "@/lib/contact";
import { categoryHref } from "@/lib/links";
import { SITE } from "@/lib/site";
import { storeCards } from "@/lib/stores";

export const metadata: Metadata = { alternates: { canonical: "/" } };

export default async function Home() {
  const [cats, { products, more, stores }, sets] = await Promise.all([getCategories(), listProducts({}), loadBundles({ limit: 12 })]);
  const top = sets.slice(0, 4), setStores = await storeCards(top.map((b) => b.store_id));
  return (
    <div className="wrap page">
      <JsonLd data={{ "@graph": [
        { "@type": "Organization", "@id": `${SITE}/#org`, name: "Sedmark", url: SITE, logo: `${SITE}/icons/icon-512.png`, email: CONTACT.email, telephone: CONTACT.tel },
        { "@type": "WebSite", name: "Sedmark", url: SITE, inLanguage: "az", publisher: { "@id": `${SITE}/#org` } }] }} />
      <section className="hero">
        <div><h1>Sədərək qiyməti, qapında</h1><p>Sədərəkdəki mağazalardan seç, evindən sifariş et. Qapıda yoxla, bəyənsən ödə.</p>
          <form className="find" action="/axtar"><Search /><input name="q" type="search" placeholder="Nə axtarırsan?" aria-label="Məhsul axtar" /><button aria-label="Axtar"><Search /></button></form>
          <p className="quick"><Link href="/endirim">Endirimdə olanlar</Link><Link href="/axtar?max=30" rel="nofollow">30 ₼-dək</Link></p></div>
        <Stall />
      </section>
      <details className="catfold"><summary><LayoutGrid /><span>Kateqoriyalara bax</span><ChevronDown className="chev" /></summary><nav className="tiles" aria-label="Kateqoriyalar">{cats.filter((c) => c.parent_id === null).map((c) => <Link key={c.id} href={categoryHref(c, cats)}><CategoryArt name={c.name} /><span>{c.name}</span></Link>)}</nav></details>
      {top.length > 0 && <><div className="sech"><h2>Dəstlər</h2><Link className="btn ghost" href="/destler">Hamısı</Link></div><Sets list={top} stores={setStores} /></>}
      <div className="sech"><h2>Yeni əlavə olunanlar</h2><FilterBar /></div>
      <Grid products={products} stores={stores} />
      <Pager next={more ? "/axtar?page=2" : undefined} />
      <section className="how"><div><BadgeCheck /><b>Mağaza təsdiqləyir</b><p>Malın olduğunu mağaza yoxlayır, sonra kuryer götürür.</p></div><div><Shirt /><b>Qapıda yoxlayırsan</b><p>Bax, geyin. Uyğun deyilsə, həmin an qaytar.</p></div><div><HandCoins /><b>Bəyənsən ödəyirsən</b><p>Nağd və ya kartla, malı alanda.</p></div></section>
    </div>
  );
}
