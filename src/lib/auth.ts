import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { db } from "./supabase/server";
import type { Store } from "./types";

export const getUser = cache(async () => {
  const supabase = await db();
  const { data } = await supabase.auth.getUser();
  if (!data.user) return null;
  const { data: profile } = await supabase
    .from("profiles").select("full_name, phone, role").eq("id", data.user.id).single();
  return { id: data.user.id, email: data.user.email ?? "", ...(profile ?? { full_name: null, phone: null, role: "customer" }) };
});

export async function requireUser(next: string) {
  const user = await getUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(next)}`);
  return user;
}

export async function requireAdmin() {
  const user = await requireUser("/admin");
  if (user.role !== "admin") redirect("/");
  return user;
}

export async function requireCourier() {
  const user = await requireUser("/courier");
  if (user.role !== "courier" && user.role !== "admin") redirect("/");
  return user;
}

/** İstifadəçinin mağazası. Hələlik hər istifadəçiyə bir mağaza. */
export async function getMyStore(userId: string): Promise<Store | null> {
  const { data, error } = await (await db())
    .from("stores").select("*").eq("owner_id", userId).order("created_at").limit(1).maybeSingle();
  if (error) throw new Error(error.message);
  return data;
}
