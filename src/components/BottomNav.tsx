"use client";
import { Bike, ChartColumn, ClipboardList, Compass, LayoutGrid, Package, Plus, ShoppingCart, Store, User } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { Kind } from "@/lib/types";
import { CartCount } from "./CartLink";
import { openCatalog } from "./CatalogMenu";
import { useScript } from "./Script";

type Item = [href: string, label: string, icon: React.ReactNode];
const ITEMS: Record<Kind, Item[]> = {
  customer: [["/", "Kəşf et", <Compass key="i" />], ["#catalog", "Kataloq", <LayoutGrid key="i" />], ["/cart", "Səbət", <ShoppingCart key="i" />], ["/orders", "Sifarişlərim", <Package key="i" />], ["/profile", "Profil", <User key="i" />]],
  seller: [["/shop", "Mallarım", <Store key="i" />], ["/shop/orders", "Sifarişlər", <ClipboardList key="i" />], ["/shop/products/new", "Əlavə et", <Plus key="i" />], ["/shop/stats", "Statistika", <ChartColumn key="i" />], ["/profile", "Profil", <User key="i" />]],
  courier: [["/courier", "Çatdırılma", <Bike key="i" />], ["/courier/stats", "Statistika", <ChartColumn key="i" />], ["/profile", "Profil", <User key="i" />]],
  admin: [["/admin", "Sifarişlər", <ClipboardList key="i" />], ["/admin/stores", "Mağazalar", <Store key="i" />], ["/admin/couriers", "Kuryerlər", <Bike key="i" />], ["/admin/stats", "Statistika", <ChartColumn key="i" />], ["/profile", "Profil", <User key="i" />]],
};
/** Telefonda alt menyu, kompüterdə başlıqdakı menyu. Hər istifadəçi tipi yalnız öz bölmələrini görür. */
export function KindNav({ kind, staff, place }: { kind: Kind; staff?: boolean; place: "top" | "bottom" }) {
  const path = usePathname(), t = useScript();
  return t(
    <nav className={place === "top" ? "topnav" : "botnav"} aria-label={place === "top" ? "Bölmələr" : "Alt menyu"}>
      {ITEMS[kind].filter(([href]) => !(staff && href === "/shop/stats")).map(([href, label, icon]) => href === "#catalog"
        ? <button key={href} onClick={openCatalog}>{icon}<span>{label}</span></button>
        : <Link key={href} href={href} aria-current={path === href ? "page" : undefined}>{icon}{href === "/cart" && <CartCount />}<span>{label}</span></Link>)}
    </nav>
  );
}
