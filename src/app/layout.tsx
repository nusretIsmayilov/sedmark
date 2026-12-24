import { Eye, User } from "lucide-react";
import type { Metadata, Viewport } from "next";
import Link from "next/link";
import "@fontsource-variable/archivo/wdth.css";
import "./globals.css";
import { viewAsCustomer } from "@/app/admin/view";
import { ActionForm } from "@/components/ActionForm";
import { Bell } from "@/components/Bell";
import { KindNav } from "@/components/BottomNav";
import { CartLink } from "@/components/CartLink";
import { CatalogMenu, OpenCatalog } from "@/components/CatalogMenu";
import { HeaderSearch } from "@/components/HeaderSearch";
import { Tilt } from "@/components/Tilt";
import { getUser, HOME, isDark } from "@/lib/auth";
import { CONTACT } from "@/lib/contact";
import { getCategories } from "@/lib/categories";

export const metadata: Metadata = {
  title: { default: "Sedmark: Sədərək qiyməti, qapında", template: "%s | Sedmark" },
  applicationName: "Sedmark", appleWebApp: { capable: true, title: "Sedmark", statusBarStyle: "default" },
  description: "Sədərəkdəki mağazalardan onlayn sifariş: geyim, ayaqqabı, ev, texnika və daha çox. Bakı, Xırdalan, Masazır və Sumqayıta çatdırılma.",
};
export async function generateViewport(): Promise<Viewport> {
  const dark = await isDark();
  return { colorScheme: dark ? "dark" : "light", themeColor: dark ? "#20201c" : "#ffffff" };
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const user = await getUser(), kind = user && !user.asCustomer ? user.kind : "customer", shopper = kind === "customer";
  const categories = shopper || kind === "admin" ? await getCategories() : [];
  return (
    <html lang="az" data-theme={(await isDark()) ? "dark" : undefined}>
      <body className={`k-${kind}`}>
        {user?.asCustomer && <div className="vbar"><span>Müştəri görünüşü</span><ActionForm className="inl" ghost action={viewAsCustomer.bind(null, false)} submit="Admin panelə qayıt" /></div>}
        {shopper && !user?.asCustomer && <p className="strip">Qapıda yoxla, bəyənsən ödə.<span> Bakı, Xırdalan, Masazır, Sumqayıt.</span></p>}
        <header className="hd">
          <div className="wrap">
            <Link className="logo" href={HOME[kind]}><i />sedmark</Link>
            {shopper ? <HeaderSearch /> : <KindNav kind={kind} staff={user?.staff} place="top" />}
            <div className="icos">
              {kind === "admin" && <ActionForm className="inl vbtn" ghost icon={<Eye />} action={viewAsCustomer.bind(null, true)} submit="Mağazaya bax" />}
              {user && <Bell />}
              {shopper && <CartLink />}
              <Link href={user ? "/profile" : "/login"} className={user ? "ico" : "ico txt"} aria-label={user ? "Profil" : "Daxil ol"}><User />{!user && <span>Daxil ol</span>}</Link>
            </div>
          </div>
          {shopper && <nav className="cats wrap" aria-label="Kateqoriyalar"><OpenCatalog />{categories.filter((c) => c.parent_id === null).slice(0, 8).map((c) => <Link key={c.id} href={`/?cat=${c.id}`}>{c.name}</Link>)}<Link href="/orders" className="right">{user ? "Sifarişlərim" : "Sifarişi izlə"}</Link></nav>}
        </header>
        <main>{children}</main>
        {shopper && <footer className="ft"><div className="wrap"><div><b className="logo"><i />sedmark</b><p>Sədərəkdə seç, evindən sifariş et, qapında təhvil al.</p><p className="contact"><a href={`mailto:${CONTACT.email}`}>{CONTACT.email}</a><a href={`tel:${CONTACT.tel}`}>{CONTACT.phone}</a></p></div>
          <nav><Link href="/orders">Sifarişi izlə</Link>{!user && <Link href="/signup?tip=satici">Sədərəkdə mağazan var? Satıcı ol</Link>}</nav></div></footer>}
        {categories.length > 0 && <CatalogMenu categories={categories} />}
        <KindNav kind={kind} staff={user?.staff} place="bottom" />
        <Tilt />
      </body>
    </html>
  );
}
