import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BundleEditor } from "@/components/BundleEditor";
import { requireOwner } from "@/lib/auth";
import { loadBundles } from "@/lib/bundles";
import { storeGoods } from "../goods";

export const metadata: Metadata = { title: "Dəsti dəyiş" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params, store = await requireOwner("/shop");
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const [b] = await loadBundles({ id, store: store.id, all: true });
  if (!b) notFound();
  return <section className="wrap page"><h1>Dəsti dəyiş</h1><BundleEditor storeId={store.id} bundle={b} goods={await storeGoods(store.id, b.products.map((p) => p.id))} /></section>;
}
