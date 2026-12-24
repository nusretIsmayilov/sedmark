"use client";
import { User } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { viewAsCustomer } from "@/app/(app)/admin/view";
import type { Kind } from "@/lib/types";
import { ActionForm } from "./ActionForm";
import { Bell } from "./Bell";

export type Me = { kind: Kind } | null;
let last: { key: string; me: Promise<Me> } | null = null;
/** Kataloq səhifələri statikdir, istifadəçini brauzer öyrənir. Daxil olmayan üçün sorğu getmir. */
function fetchMe(): Promise<Me> {
  const key = document.cookie.split("; ").filter((c) => c.startsWith("sb-")).sort().join();
  if (!key) { last = null; return Promise.resolve(null); }
  if (last?.key !== key) last = { key, me: fetch("/api/me").then((r) => (r.ok ? r.json() : null)).catch(() => null) };
  return last.me;
}
/** known: server artıq bilirsə (SSR səhifələr), sorğu etmirik. */
function useMe(known?: Me): Me {
  const [me, setMe] = useState<Me>(null), path = usePathname();
  useEffect(() => {
    if (known !== undefined) return;
    let live = true;
    fetchMe().then((m) => live && setMe(m));
    return () => { live = false; };
  }, [known, path]);
  return known !== undefined ? known : me;
}
export function UserIcons({ me: known }: { me?: Me }) {
  const me = useMe(known);
  return <>{me && <Bell />}<Link href={me ? "/profile" : "/login"} className={me ? "ico last" : "ico txt last"} aria-label={me ? "Profil" : "Daxil ol"}><User />{!me && <span>Daxil ol</span>}</Link></>;
}
export const OrdersLink = ({ me: known }: { me?: Me }) => <Link href="/orders" className="right">{useMe(known) ? "Sifarişlərim" : "Sifarişi izlə"}</Link>;
export const SellerLink = ({ me: known }: { me?: Me }) => (useMe(known) ? null : <Link href="/signup?tip=satici">Sədərəkdə mağazan var? Satıcı ol</Link>);
/** Admin saytı müştəri kimi görəndə yuxarıdakı zolaq, başqalarına adi elan. */
export function TopBar({ me: known }: { me?: Me }) {
  return useMe(known)?.kind === "admin"
    ? <div className="vbar"><span>Müştəri görünüşü</span><ActionForm className="inl" ghost action={viewAsCustomer.bind(null, false)} submit="Admin panelə qayıt" /></div>
    : <p className="strip">Qapıda yoxla, bəyənsən ödə.<span> Bakı, Xırdalan, Masazır, Sumqayıt.</span></p>;
}
