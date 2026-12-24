import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import { BundleView } from "@/components/BundleView";
import { shopperOnly } from "@/lib/auth";
import { loadBundles } from "@/lib/bundles";
import { storeCards } from "@/lib/stores";

type Props = { params: Promise<{ id: string }> };
const load = cache(async (id: string) => (/^[0-9a-f-]{36}$/i.test(id) ? (await loadBundles({ id }))[0] : undefined));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const b = await load((await params).id);
  return { title: b?.name, description: b?.description || undefined };
}
export default async function Page({ params }: Props) {
  await shopperOnly();
  const b = await load((await params).id);
  if (!b) notFound();
  return <div className="wrap page"><p className="crumbs"><Link href="/">Ana səhifə</Link> / <Link href="/?sets=1">Dəstlər</Link></p><BundleView b={b} store={(await storeCards([b.store_id])).get(b.store_id)} /></div>;
}
