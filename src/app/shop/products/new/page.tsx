import { redirect } from "next/navigation";
import { ProductEditor } from "@/components/ProductEditor";
import { getMyStore, requireUser } from "@/lib/auth";
import { db } from "@/lib/supabase/server";
import type { Category } from "@/lib/types";

export default async function Page() {
  const store = await getMyStore((await requireUser("/shop/products/new")).id);
  if (!store) redirect("/shop");
  const { data } = await (await db()).from("categories").select("id, name, parent_id, size_type").order("sort");
  return <section className="band narrow"><h1>Yeni məhsul</h1><ProductEditor storeId={store.id} categories={(data ?? []) as Category[]} /></section>;
}
