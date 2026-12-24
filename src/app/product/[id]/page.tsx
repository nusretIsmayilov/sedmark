import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { cache } from "react";
import { ProductView } from "@/components/ProductView";
import { BundleCard } from "@/components/BundleCard";
import { bundlesWith } from "@/lib/bundles";
import { getMyStore, getUser, HOME } from "@/lib/auth";
import { getCategories } from "@/lib/categories";
import { storeCards } from "@/lib/stores";
import { db } from "@/lib/supabase/server";
import type { Product } from "@/lib/types";

type Props = { params: Promise<{ id: string }> };
const load = cache(async (id: string) => {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const { data } = await (await db()).from("products").select("*, product_variants(*), product_images(*)").eq("id", id).maybeSingle();
  return data as Product | null;
});

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = await load((await params).id);
  return { title: p?.name, description: p?.description || undefined };
}

export default async function Page({ params }: Props) {
  const p = await load((await params).id), user = await getUser();
  if (!p) notFound();
  // Satıcı yalnız öz malını görür
  if (user?.kind === "courier" || (user?.kind === "seller" && (await getMyStore(user.id))?.id !== p.store_id)) redirect(HOME[user.kind]);
  const [cards, cats, sets] = await Promise.all([storeCards([p.store_id]), getCategories(), user?.kind === "seller" ? [] : bundlesWith(p.id)]);
  const cat = cats.find((c) => c.id === p.category_id), top = cats.find((c) => c.id === cat?.parent_id);
  const own = user?.kind === "seller";
  return (
    <div className="wrap page">
      <p className="crumbs">{own ? <Link href="/shop">Mallarım</Link> : <Link href="/">Ana səhifə</Link>}{!own && top && <> / <Link href={`/?cat=${top.id}`}>{top.name}</Link></>}{!own && cat && <> / <Link href={`/?cat=${cat.id}`}>{cat.name}</Link></>}</p>
      <ProductView p={p} store={cards.get(p.store_id)} own={own} />
      {sets.length > 0 && <><div className="sech"><h2>Dəstdə daha ucuz</h2></div><div className="grid">{sets.map((b) => <BundleCard key={b.id} b={b} />)}</div></>}
    </div>
  );
}
