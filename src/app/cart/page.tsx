import type { Metadata } from "next";
import { CartView } from "@/components/CartView";
import { getUser } from "@/lib/auth";
import { db } from "@/lib/supabase/server";
import type { Zone } from "@/lib/types";

export const metadata: Metadata = { title: "Səbət" };

export default async function Page() {
  const [{ data }, user] = await Promise.all([
    (await db()).from("delivery_zones").select("id, name, fee").eq("active", true).order("id"), getUser(),
  ]);
  return <section className="band narrow"><h1>Səbət</h1><CartView zones={(data ?? []) as Zone[]} name={user?.full_name ?? ""} phone={user?.phone ?? ""} /></section>;
}
