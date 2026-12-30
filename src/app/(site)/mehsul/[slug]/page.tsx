import type { Metadata } from "next";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import { JsonLd, type Crumb } from "@/components/JsonLd";
import { Crumbs, Grid, Sets } from "@/components/Listing";
import { ProductView } from "@/components/ProductView";
import { bundlesWith } from "@/lib/bundles";
import { findProduct, similarProducts } from "@/lib/catalog";
import { getCategories } from "@/lib/categories";
import { imageUrl, money, STANDARD } from "@/lib/format";
import { categoryHref, productHref } from "@/lib/links";
import { AREA, SITE } from "@/lib/site";
import { storeCards } from "@/lib/stores";
import type { Product } from "@/lib/types";

type Props = { params: Promise<{ slug: string }> };
/** Mal səhifəsi ilk açılışda qurulub saxlanılır (ISR). Qiymət və ya stok dəyişəndə təzələnir. */
export const generateStaticParams = async () => [];
const about = (p: Product) => {
  const text = p.description.replace(/\s+/g, " ").trim();
  if (!text) return `${p.name}: Sədərək mağazasından, ${money(p.price)}.`;
  return text.length > 100 ? `${text.slice(0, 100).replace(/\s\S*$/, "")}…` : /[.!?…]$/.test(text) ? text : `${text}.`;
};
const pics = (p: Product) => [...p.product_images].sort((a, b) => a.sort - b.sort).map((i) => imageUrl(i.path));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = await findProduct((await params).slug);
  if (!p) return {};
  const url = productHref(p), images = pics(p).slice(0, 1);
  return {
    title: `${p.name}, ${money(p.price)}`, description: `${about(p)} Qapıda yoxla, bəyənsən ödə. ${AREA}a çatdırılma.`,
    alternates: { canonical: url }, openGraph: { url, title: `${p.name}, ${money(p.price)}`, images: images.length ? images : ["/og.png"] },
  };
}
export default async function Page({ params }: Props) {
  const { slug } = await params, p = await findProduct(slug);
  if (!p) notFound();
  const url = productHref(p);
  if (url !== `/mehsul/${slug}`) permanentRedirect(url);
  const [cards, cats, sets] = await Promise.all([storeCards([p.store_id]), getCategories(), bundlesWith(p.id)]);
  const store = cards.get(p.store_id), cat = cats.find((c) => c.id === p.category_id), top = cats.find((c) => c.id === cat?.parent_id);
  if (!store) notFound();
  const similar = await similarProducts(p, cats);
  const colors = [...new Set(p.product_variants.map((v) => v.color))].filter((c) => c !== STANDARD);
  const crumbs: Crumb[] = [...[top, cat].flatMap((c) => (c ? [[c.name, categoryHref(c, cats)] as Crumb] : [])), [p.name, url]];
  return (
    <div className="wrap page">
      <JsonLd data={{ "@type": "Product", name: p.name, sku: p.id.slice(0, 8), image: pics(p), description: p.description || `${p.name}, Sədərək Ticarət Mərkəzindən.`, ...(cat ? { category: cat.name } : {}), ...(colors.length ? { color: colors.join(", ") } : {}),
        offers: { "@type": "Offer", url: SITE + url, price: p.price, priceCurrency: "AZN", availability: `https://schema.org/${p.product_variants.some((v) => v.stock > 0) ? "InStock" : "OutOfStock"}`, seller: { "@type": "Organization", name: store.name } } }} />
      <Crumbs list={crumbs} />
      <ProductView p={p} store={store} />
      {sets.length > 0 && <><div className="sech"><h2>Dəstdə daha ucuz</h2></div><Sets list={sets} /></>}
      {similar.products.length > 0 && <section className="alike"><div className="sech"><h2>Oxşar mallar</h2>{cat && <Link href={categoryHref(cat, cats)}>Hamısı</Link>}</div><Grid products={similar.products} stores={similar.stores} eager={0} /></section>}
    </div>
  );
}
