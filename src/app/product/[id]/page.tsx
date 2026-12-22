import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import { ProductView } from "@/components/ProductView";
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
  const p = await load((await params).id);
  if (!p) notFound();
  return <section className="band"><div className="wrap"><ProductView p={p} /></div></section>;
}
