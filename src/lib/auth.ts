import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { PHONE_DOMAIN } from "./phone";
import { db } from "./supabase/server";
import type { Kind, MyStore, Store } from "./types";

/** Hər istifadəçi tipinin öz ana səhifəsi. */
export const HOME: Record<Kind, string> = { admin: "/admin", courier: "/courier", seller: "/shop", customer: "/" };
/** Admin sayta müştəri kimi baxanda qoyulan cookie. */
export const VIEW = "view_as_customer";
/** Adminin tünd rejimi (yalnız admin görünüşündə). */
export const THEME = "theme";
export const PROFILE = "full_name, phone, role, is_seller, store_staff(accepted_at)";
type Role = { role: string; is_seller: boolean; store_staff: { accepted_at: string | null }[] };
const isStaff = (p: Role | null) => !!p?.store_staff.some((s) => s.accepted_at);
export const kindOf = (p: Role | null): Kind =>
  p?.role === "admin" ? "admin" : p?.role === "courier" ? "courier" : p?.is_seller || isStaff(p) ? "seller" : "customer";

export const getUser = cache(async () => {
  const supabase = await db();
  const { data } = await supabase.auth.getUser();
  if (!data.user) return null;
  const { data: p } = await supabase.from("profiles").select(PROFILE).eq("id", data.user.id).single();
  const email = data.user.email ?? "";
  return {
    id: data.user.id, email: email.endsWith(`@${PHONE_DOMAIN}`) ? "" : email,
    full_name: (p?.full_name ?? null) as string | null, phone: (p?.phone ?? null) as string | null, kind: kindOf(p), staff: isStaff(p),
    asCustomer: p?.role === "admin" && (await cookies()).has(VIEW),
  };
});

export async function requireUser(next: string) {
  const user = await getUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(next)}`);
  return user;
}
export const isDark = cache(async () => { const u = await getUser(); return u?.kind === "admin" && !u.asCustomer && (await cookies()).get(THEME)?.value === "dark"; });
/** Yalnız bu tiplər; başqası öz ana səhifəsinə qayıdır. */
export async function requireKind(next: string, ...kinds: Kind[]) {
  const user = await requireUser(next);
  if (!kinds.includes(user.kind)) redirect(HOME[user.kind]);
  return user;
}
export const requireAdmin = () => requireKind("/admin", "admin");
export const requireCourier = () => requireKind("/courier", "courier", "admin");
export const requireSeller = (next: string) => requireKind(next, "seller", "admin");
/** Mağaza vitrini: qonaq, müştəri və admin. Satıcı və kuryer öz bölməsinə qayıdır. */
export async function shopperOnly() {
  const user = await getUser();
  if (user?.kind === "seller" || user?.kind === "courier") redirect(HOME[user.kind]);
  return user;
}

/** İstifadəçinin mağazası: ya sahibidir, ya da satıcısı. Hər istifadəçiyə bir mağaza. */
export const getMyStore = cache(async (userId: string): Promise<MyStore | null> => {
  const supabase = await db();
  const { data, error } = await supabase.from("stores").select("*").eq("owner_id", userId).order("created_at").limit(1).maybeSingle();
  if (error) throw new Error(error.message);
  if (data) return { ...(data as Store), staff: false };
  const work = await supabase.from("store_staff").select("stores(*)").eq("user_id", userId).not("accepted_at", "is", null).maybeSingle();
  if (work.error) throw new Error(work.error.message);
  return work.data ? { ...(work.data.stores as unknown as Store), staff: true } : null;
});
/** Statistika, mağaza məlumatı və satıcılar: yalnız sahib. */
export async function requireOwner(next: string) {
  const store = await getMyStore((await requireSeller(next)).id);
  if (!store || store.staff) redirect("/shop");
  return store;
}
