import Link from "next/link";
import { getCategories } from "@/lib/categories";
import { CONTACT } from "@/lib/contact";
import { categoryHref } from "@/lib/links";
import { KindNav } from "./BottomNav";
import { CartLink } from "./CartLink";
import { CatalogMenu, OpenCatalog } from "./CatalogMenu";
import { HeaderSearch } from "./HeaderSearch";
import { type Me, OrdersLink, SellerLink, TopBar, UserIcons } from "./Me";

/** Müştəri başlığı və altlığı. me verilməsə, cookie oxunmur və səhifə statik qalır. */
export async function ShopperShell({ me, children }: { me?: Me; children: React.ReactNode }) {
  const categories = await getCategories(), mains = categories.filter((c) => c.parent_id === null);
  return (
    <div className="k-customer">
      <TopBar me={me} />
      <header className="hd">
        <div className="wrap">
          <Link className="logo" href="/"><i />sedmark</Link>
          <HeaderSearch />
          <div className="icos"><CartLink /><UserIcons me={me} /></div>
        </div>
        <nav className="cats wrap" aria-label="Kateqoriyalar"><OpenCatalog />{mains.slice(0, 8).map((c) => <Link key={c.id} href={categoryHref(c, categories)}>{c.name}</Link>)}<OrdersLink me={me} /></nav>
      </header>
      <main>{children}</main>
      <footer className="ft"><div className="wrap"><div><b className="logo"><i />sedmark</b><p>Sədərəkdə seç, evindən sifariş et, qapında təhvil al.</p><p className="contact"><a href={`mailto:${CONTACT.email}`}>{CONTACT.email}</a><a href={`tel:${CONTACT.tel}`}>{CONTACT.phone}</a></p></div>
        <nav><Link href="/destler">Dəstlər</Link><Link href="/endirim">Endirimlər</Link><Link href="/orders">Sifarişi izlə</Link><SellerLink me={me} /></nav></div></footer>
      <CatalogMenu categories={categories} />
      <KindNav kind="customer" place="bottom" />
    </div>
  );
}
