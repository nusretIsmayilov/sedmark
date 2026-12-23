import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { PHONE_DOMAIN } from "./phone";
import { db } from "./supabase/server";
import type { Kind, Store } from "./types";

/** Hər istifadəçi tipinin öz ana səhifəsi. */
export const HOME: Record<Kind, string> = { admin: "/admin", courier: "/courier", seller: "/shop", customer: "/" };
export const kindOf = (p: { role: string; is_seller: boolean } | null): Kind =>
  p?.role === "admin" ? "admin" : p?.role === "courier" ? "courier" : p?.is_seller ? "seller" : "customer";

export const getUser = cache(async () => {
  const supabase = await db();
  const { data } = await supabase.auth.getUser();
  if (!data.user) return null;
  const { data: p } = await supabase.from("profiles").select("full_name, phone, role, is_seller").eq("id", data.user.id).single();
  const email = data.user.email ?? "";
  return {
    id: data.user.id, email: email.endsWith(`@${PHONE_DOMAIN}`) ? "" : email,
    full_name: (p?.full_name ?? null) as string | null, phone: (p?.phone ?? null) as string | null, kind: kindOf(p),
  };
});

export async function requireUser(next: string) {
  const user = await getUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(next)}`);
  return user;
}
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

/** İstifadəçinin mağazası. Hələlik hər istifadəçiyə bir mağaza. */
export const getMyStore = cache(async (userId: string): Promise<Store | null> => {
  const { data, error } = await (await db())
    .from("stores").select("*").eq("owner_id", userId).order("created_at").limit(1).maybeSingle();
  if (error) throw new Error(error.message);
  return data;
});
