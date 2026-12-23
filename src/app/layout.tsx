import type { Metadata } from "next";
import Link from "next/link";
import "@fontsource-variable/archivo/wdth.css";
import "./globals.css";
import { signOut } from "./auth/actions";
import { CatalogMenu } from "@/components/CatalogMenu";
import { CartLink } from "@/components/CartLink";
import { getUser } from "@/lib/auth";
import { getCategories } from "@/lib/categories";

export const metadata: Metadata = {
  title: { default: "Sedmark: Sədərək qiyməti, qapında", template: "%s | Sedmark" },
  description: "Sədərəkdəki mağazalardan onlayn sifariş: geyim, ayaqqabı, ev, texnika və daha çox. Bakı, Xırdalan, Masazır və Sumqayıta çatdırılma.",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const [user, categories] = await Promise.all([getUser(), getCategories()]);
  return (
    <html lang="az">
      <body>
        <header className="hd"><div className="wrap">
          <Link className="logo" href="/"><i />Sedmark</Link>
          <CatalogMenu categories={categories} />
          <nav>
            <Link href="/track">Sifarişi izlə</Link>
            <Link href="/shop">Mağazam</Link>
            {(user?.role === "courier" || user?.role === "admin") && <Link href="/courier">Kuryer</Link>}
            {user?.role === "admin" && <Link href="/admin">Admin</Link>}
            {user ? <form action={signOut}><button className="navb">Çıxış</button></form> : <Link href="/login">Daxil ol</Link>}
          </nav>
          <CartLink />
        </div></header>
        <main>{children}</main>
        <footer className="band ft"><div className="wrap">Sedmark. Sədərəkdə seç, evindən sifariş et, qapında təhvil al.</div></footer>
      </body>
    </html>
  );
}
