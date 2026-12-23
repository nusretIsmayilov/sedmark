import { redirect } from "next/navigation";
import { ProductEditor } from "@/components/ProductEditor";
import { getMyStore, requireSeller } from "@/lib/auth";
import { db } from "@/lib/supabase/server";
import type { Category } from "@/lib/types";

export default async function Page() {
  const store = await getMyStore((await requireSeller("/shop/products/new")).id);
  if (!store) redirect("/shop");
  const { data } = await (await db()).from("categories").select("id, name, parent_id, size_type").order("sort");
  return <section className="wrap page narrow"><h1>Yeni məhsul</h1><ProductEditor storeId={store.id} categories={(data ?? []) as Category[]} /></section>;
}
