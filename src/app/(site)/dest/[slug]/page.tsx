import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import { cache } from "react";
import { mainImage } from "@/components/BundleCard";
import { BundleView } from "@/components/BundleView";
import { JsonLd } from "@/components/JsonLd";
import { Crumbs } from "@/components/Listing";
import { loadBundles } from "@/lib/bundles";
import { idRange } from "@/lib/catalog";
import { imageUrl, money } from "@/lib/format";
import { bundleHref } from "@/lib/links";
import { AREA, SITE } from "@/lib/site";
import { storeCards } from "@/lib/stores";
import type { Bundle } from "@/lib/types";

type Props = { params: Promise<{ slug: string }> };
export const generateStaticParams = async () => [];
const load = cache(async (slug: string) => { const range = idRange(slug); return range ? (await loadBundles({ range }))[0] : undefined; });
const pics = (b: Bundle) => [b.image_path, ...b.products.map(mainImage)].flatMap((x) => (x ? [imageUrl(x)] : []));
const list = (b: Bundle) => b.products.map((p) => p.name).join(" + ");

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const b = await load((await params).slug);
  if (!b) return {};
  const title = `${b.name}: dəst, ${money(b.price)}`, url = bundleHref(b);
  return { title, description: `${list(b)} birlikdə daha ucuz. Qapıda yoxla, bəyənsən ödə. ${AREA}a çatdırılma.`, alternates: { canonical: url }, openGraph: { url, title, images: pics(b).slice(0, 1) } };
}
export default async function Page({ params }: Props) {
  const { slug } = await params, b = await load(slug);
  if (!b) notFound();
  const url = bundleHref(b);
  if (url !== `/dest/${slug}`) permanentRedirect(url);
  return (
    <div className="wrap page">
      <JsonLd data={{ "@type": "Product", name: b.name, sku: b.id.slice(0, 8), image: pics(b), description: b.description || list(b),
        offers: { "@type": "Offer", url: SITE + url, price: b.price, priceCurrency: "AZN", availability: `https://schema.org/${b.products.every((p) => p.product_variants.some((v) => v.stock > 0)) ? "InStock" : "OutOfStock"}` } }} />
      <Crumbs list={[["Dəstlər", "/destler"], [b.name, url]]} /><BundleView b={b} store={(await storeCards([b.store_id])).get(b.store_id)} />
    </div>
  );
}
