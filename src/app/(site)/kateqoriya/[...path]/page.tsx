import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import { CategoryArt } from "@/components/CategoryArt";
import { Crumbs, FilterBar, Grid, Pager } from "@/components/Listing";
import type { Crumb } from "@/components/JsonLd";
import { listProducts } from "@/lib/catalog";
import { getCategories } from "@/lib/categories";
import { categoryHref, slugify } from "@/lib/links";
import { AREA } from "@/lib/site";

type Props = { params: Promise<{ path: string[] }> };

/** Bütün kateqoriyalar build zamanı hazırlanır (SSG), sonra dəyişəndə təzələnir (ISR). */
export async function generateStaticParams() {
  const cats = await getCategories();
  return cats.map((c) => ({ path: categoryHref(c, cats).split("/").slice(2) }));
}
const load = cache(async (key: string) => {
  const path = key.split("/"), cats = await getCategories(), page = /^\d+$/.test(path.at(-1)!) ? Number(path.pop()) : 1;
  const parent = cats.find((c) => c.parent_id === null && slugify(c.name) === path[0]);
  const child = parent && path[1] ? cats.find((c) => c.parent_id === parent.id && slugify(c.name) === path[1]) : undefined;
  if (!parent || path.length > 2 || (path[1] && !child) || page < 1 || page > 500 || (page === 1 && key.endsWith("/1"))) return null;
  const current = child ?? parent, children = cats.filter((c) => c.parent_id === parent.id);
  const scope = child ? [child] : [parent, ...children], list = await listProducts({ scope, page });
  if (page > 1 && !list.products.length) return null;
  return { cats, parent, child, current, children, scope, page, ...list };
});

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const d = await load((await params).path.join("/"));
  if (!d) return {};
  const name = d.child ? `${d.child.name} (${d.parent.name.toLocaleLowerCase("az")})` : d.parent.name, n = d.page > 1 ? `, səhifə ${d.page}` : "", url = categoryHref(d.current, d.cats, d.page);
  return {
    title: `${name}: Sədərək qiyməti, onlayn sifariş${n}`,
    description: `${name}: Sədərək mağazalarından onlayn al. Qapıda yoxla, bəyənməsən qaytar, nağd və ya kartla ödə. ${AREA}a çatdırılma${n}.`,
    alternates: { canonical: url }, openGraph: { url, images: ["/og.png"] },
    // Boş kateqoriya Google-a düşməsin, ilk mal gələndə özü açılır
    robots: d.products.length ? undefined : { index: false, follow: true },
  };
}
export default async function Page({ params }: Props) {
  const d = await load((await params).path.join("/"));
  if (!d) notFound();
  const { cats, parent, child, current, children, scope, page, products, stores, more } = d;
  const crumbs: Crumb[] = [[parent.name, categoryHref(parent, cats)], ...(child ? [[child.name, categoryHref(child, cats)] as Crumb] : [])];
  return (
    <div className="wrap page">
      <Crumbs list={crumbs} />
      <div className="sech"><h1>{current.name}</h1><FilterBar hidden={{ cat: current.id }} scope={scope} /></div>
      {children.length > 0 && <nav className="subs" aria-label="Alt kateqoriyalar">{children.map((c) => <Link key={c.id} className="chip" aria-current={c === child ? true : undefined} href={categoryHref(c === child ? parent : c, cats)}>{c.name}</Link>)}</nav>}
      {products.length ? <Grid products={products} stores={stores} /> : <div className="empty"><CategoryArt name={parent.name} /><p>{current.name}: məhsullar tezliklə əlavə olunacaq.</p><Link className="btn ghost" href="/">Ana səhifəyə qayıt</Link></div>}
      <Pager prev={page > 1 ? categoryHref(current, cats, page - 1) : undefined} next={more ? categoryHref(current, cats, page + 1) : undefined} />
      {products.length > 0 && <p className="about">{current.name} birbaşa Sədərək Ticarət Mərkəzinin mağazalarından gəlir. Kuryer qapıda 10 dəqiqə gözləyir: bax, yoxla, uyğun deyilsə qaytar. {AREA}a çatdırırıq.</p>}
    </div>
  );
}
