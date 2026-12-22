import { notFound, redirect } from "next/navigation";
import { ProductEditor } from "@/components/ProductEditor";
import { getMyStore, requireUser } from "@/lib/auth";
import { db } from "@/lib/supabase/server";
import type { Category, Product } from "@/lib/types";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const store = await getMyStore((await requireUser(`/shop/products/${id}`)).id);
  if (!store) redirect("/shop");
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const supabase = await db();
  const [{ data: p }, { data: cats }] = await Promise.all([
    supabase.from("products").select("*, product_variants(*), product_images(*)").eq("id", id).eq("store_id", store.id).maybeSingle(),
    supabase.from("categories").select("id, name, parent_id, size_type").order("sort"),
  ]);
  if (!p) notFound();
  return <section className="band narrow"><h1>Məhsulu dəyiş</h1><ProductEditor storeId={store.id} categories={(cats ?? []) as Category[]} product={p as Product} /></section>;
}
