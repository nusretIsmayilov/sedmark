import { Eye, User } from "lucide-react";
import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { ActionForm } from "@/components/ActionForm";
import { Bell } from "@/components/Bell";
import { KindNav } from "@/components/BottomNav";
import { ScriptProvider } from "@/components/Script";
import { ShopperShell } from "@/components/ShopperShell";
import { getScript, getUser, HOME, isDark } from "@/lib/auth";
import { viewAsCustomer } from "./admin/view";

/** Şəxsi səhifələr: hər istəkdə serverdə qurulur (SSR), Google-a düşmür. */
export const metadata: Metadata = { robots: { index: false, follow: false } };
export async function generateViewport(): Promise<Viewport> {
  const dark = await isDark();
  return { colorScheme: dark ? "dark" : "light", themeColor: dark ? "#20201c" : "#ffffff" };
}
export default async function Layout({ children }: { children: React.ReactNode }) {
  const user = await getUser(), kind = user && !user.asCustomer ? user.kind : "customer";
  if (kind === "customer") return <ShopperShell me={user && { kind: user.kind }}>{children}</ShopperShell>;
  const t = await getScript();
  return (
    <ScriptProvider on={!!user?.cyrillic}><div lang={user?.cyrillic ? "az-Cyrl" : undefined} className={`k-${kind}`} data-theme={(await isDark()) ? "dark" : undefined}>
      <header className="hd"><div className="wrap">
        <Link className="logo" href={HOME[kind]}><i />sedmark</Link>
        <KindNav kind={kind} staff={user?.staff} place="top" />
        <div className="icos">
          {kind === "admin" && <ActionForm className="inl vbtn" ghost icon={<Eye />} action={viewAsCustomer.bind(null, true)} submit="Mağazaya bax" />}
          <Bell />{t(<Link href="/profile" className="ico" aria-label="Profil"><User /></Link>)}
        </div>
      </div></header>
      <main>{children}</main>
      <KindNav kind={kind} staff={user?.staff} place="bottom" />
    </div></ScriptProvider>
  );
}
