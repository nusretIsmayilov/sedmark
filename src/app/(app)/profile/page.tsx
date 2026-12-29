import { ChevronRight, Eye, LogOut, Moon } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { signOut } from "@/app/(app)/auth/actions";
import { ActionForm } from "@/components/ActionForm";
import { Avatar } from "@/components/Avatar";
import { Invites } from "@/components/Invites";
import { PhotoForm } from "@/components/PhotoForm";
import { StoreForm } from "@/components/StoreForm";
import { CONTACT } from "@/lib/contact";
import { getMyStore, getScript, HOME, isDark, requireUser } from "@/lib/auth";
import type { Kind } from "@/lib/types";
import { toggleTheme, viewAsCustomer } from "@/app/(app)/admin/view";
import { removeStaff } from "@/app/(app)/shop/staff/actions";
import { saveProfile } from "./actions";

export const metadata: Metadata = { title: "Profil" };
const KIND: Record<Kind, string> = { admin: "Admin", courier: "Kuryer", seller: "Satıcı", customer: "Müştəri" };

export default async function Page({ searchParams }: { searchParams: Promise<{ yeni?: string }> }) {
  const user = await requireUser("/profile"), { yeni } = await searchParams;
  const store = user.kind === "seller" || user.kind === "admin" ? await getMyStore(user.id) : null;
  const links: [string, string][] = user.kind === "admin" ? [["/admin", "Admin panel"], ["/courier", "Mənim çatdırılmalarım"], ...(store ? [["/shop", `Mağazam: ${store.name}`], ["/shop/orders", "Mağazamın sifarişləri"], ["/shop/stats", "Mağazamın statistikası"], ["/shop/staff", "Mağazamın satıcıları"]] as [string, string][] : [])]
    : user.kind === "seller" ? [["/shop", store ? "Mallarım" : "Mağazanı aç"], ["/shop/orders", "Sifarişlər"], ...(store && !store.staff ? [["/shop/staff", "Satıcılar"], ["/shop/stats", "Statistika"]] as [string, string][] : [])] : user.kind === "courier" ? [["/courier", "Çatdırılmalarım"]] : [["/orders", "Sifarişlərim"]];
  const t = await getScript(), name = t(user.full_name ?? "");
  return t(
    <section className="wrap page narrow">
      {yeni && <p className="note">Hesabın təsdiqləndi, xoş gəldin! <Link href={HOME[user.kind]}>Başla</Link></p>}
      <div className="who big">{user.kind === "courier" || (user.kind === "admin" && user.avatar) ? <Avatar name={name || "S"} path={user.avatar} bucket="avatars" size={72} /> : <Avatar name={(store?.staff ? null : store?.name) ?? (name || "S")} path={store?.staff ? null : store?.logo_path} size={72} />}<div><h1>{user.full_name ?? "Profil"}</h1><p className="mut">{store && user.kind === "seller" ? store.staff ? `Satıcı, ${store.name}` : "Mağaza sahibi" : KIND[user.kind]}{user.email && `, ${user.email}`}</p></div></div>
      {(user.kind === "customer" || (user.kind === "seller" && !store)) && <Invites />}
      <nav className="plinks" aria-label="Bölmələr">{links.map(([h, label]) => <Link key={h} href={h}>{label}<ChevronRight /></Link>)}</nav>
      {user.kind === "admin" && !user.asCustomer && <form action={toggleTheme} className="plinks"><button className="swrow" role="switch" aria-checked={await isDark()}><Moon />Tünd rejim<i /></button></form>}
      {user.kind === "admin" && !user.asCustomer && <ActionForm className="inl" ghost icon={<Eye />} action={viewAsCustomer.bind(null, true)} submit="Sayta müştəri kimi bax" />}
      {store && !store.staff && <StoreForm store={store} />}
      {(user.kind === "courier" || (user.kind === "admin" && !user.asCustomer)) && <PhotoForm userId={user.id} name={name || "S"} path={user.avatar} />}
      <ActionForm key={`${user.full_name}${user.phone}`} action={saveProfile} submit="Yadda saxla" className="form box">
        <h2>Məlumatlarım</h2>
        <label>Ad, soyad<input name="full_name" defaultValue={name} autoComplete="name" required /></label>
        <label>Əlaqə nömrəsi<input name="phone" type="tel" defaultValue={user.phone ?? ""} autoComplete="tel" required /></label>
      </ActionForm>
      {store?.staff && <ActionForm className="inl" ghost action={removeStaff.bind(null, store.id, user.id)} submit="Mağazadan ayrıl" confirm={{ title: "Mağazadan ayrılırsan?", text: `${store.name} mağazasını daha görməyəcəksən.`, yes: "Ayrıl", danger: true }} />}
      {(user.kind === "seller" || user.kind === "courier") && <p className="mut contact">Sedmark ilə əlaqə: <a href={`tel:${CONTACT.tel}`}>{CONTACT.phone}</a><a href={`mailto:${CONTACT.email}`}>{CONTACT.email}</a></p>}
      <ActionForm action={signOut} submit="Hesabdan çıx" ghost danger icon={<LogOut />} className="inl" confirm={{ title: "Hesabdan çıxırsan?", text: "Yenidən daxil olmaq üçün nömrən və parolun lazım olacaq.", yes: "Çıx", danger: true }} />
    </section>
  );
}
