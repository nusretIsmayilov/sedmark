import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import { Avatar } from "@/components/Avatar";
import { Crumbs, FilterBar, Grid, Pager, Sets } from "@/components/Listing";
import { loadBundles } from "@/lib/bundles";
import { findStore, listProducts } from "@/lib/catalog";
import { imageUrl } from "@/lib/format";
import { storeHref } from "@/lib/links";
import { AREA } from "@/lib/site";

type Props = { params: Promise<{ slug: string }> };
export const generateStaticParams = async () => [];

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const s = await findStore((await params).slug);
  if (!s) return {};
  const url = storeHref(s), { products } = await listProducts({ store: s.id });
  return { title: `${s.name}: Sədərək mağazası, bütün mallar`, description: `${s.name} mağazasının malları onlayn. Qapıda yoxla, bəyənsən ödə. ${AREA}a çatdırılma.`, alternates: { canonical: url }, openGraph: { url, images: [s.logo_path ? imageUrl(s.logo_path) : "/og.png"] }, robots: products.length ? undefined : { index: false, follow: true } };
}
export default async function Page({ params }: Props) {
  const { slug } = await params, s = await findStore(slug);
  if (!s) notFound();
  const url = storeHref(s);
  if (url !== `/magaza/${slug}`) permanentRedirect(url);
  const [{ products, stores, more }, sets] = await Promise.all([listProducts({ store: s.id }), loadBundles({ store: s.id })]);
  return (
    <div className="wrap page"><Crumbs list={[[s.name, url]]} />
      <div className="sech"><h1><Avatar name={s.name} path={s.logo_path} size={44} />{s.name}</h1><FilterBar hidden={{ store: s.id }} /></div>
      {sets.length > 0 && <div className="setrow"><Sets list={sets} /></div>}
      {products.length ? <Grid products={products} stores={stores} /> : <div className="empty"><p>Bu mağazada hazırda mal yoxdur.</p></div>}
      <Pager next={more ? `/axtar?store=${s.id}&page=2` : undefined} /></div>
  );
}
