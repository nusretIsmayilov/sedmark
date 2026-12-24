import type { Metadata } from "next";
import Link from "next/link";
import { permanentRedirect } from "next/navigation";
import { FilterBar, Grid, Pager, Sets } from "@/components/Listing";
import { loadBundles } from "@/lib/bundles";
import { listProducts } from "@/lib/catalog";
import { getCategories } from "@/lib/categories";
import { categoryHref, storeHref } from "@/lib/links";
import { bySize, SIZES } from "@/lib/sizes";
import { storeCards } from "@/lib/stores";

type Search = { cat?: string; q?: string; size?: string; sort?: string; page?: string; sale?: string; max?: string; store?: string };
type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };
/** Axtarış və filtrlər: hər istəkdə serverdə (SSR). Saysız variant Google-da təkrar səhifə yaratmasın deyə noindex. */
export const metadata: Metadata = { title: "Axtarış", robots: { index: false, follow: true } };

export default async function Page({ searchParams }: Props) {
  const raw = await searchParams, s = Object.fromEntries(Object.entries(raw).map(([k, v]) => [k, Array.isArray(v) ? v[0] : v])) as Search;
  const q = s.q?.trim().slice(0, 100) || undefined, page = Math.min(500, Math.max(1, Math.trunc(Number(s.page)) || 1)), max = Number(s.max) > 0 ? Number(s.max) : undefined;
  const cats = await getCategories(), current = cats.find((c) => String(c.id) === s.cat);
  const scope = !current ? [] : current.parent_id ? [current] : [current, ...cats.filter((c) => c.parent_id === current.id)];
  const sizes = [...new Set(scope.flatMap((c) => SIZES[c.size_type]))].sort(bySize), size = s.size && sizes.includes(s.size) ? s.size : undefined;
  const sort = s.sort === "lo" || s.sort === "hi" ? s.sort : undefined, storeId = s.store && /^[0-9a-f-]{36}$/i.test(s.store) ? s.store : undefined;
  const store = storeId ? (await storeCards([storeId])).get(storeId) : undefined;
  // Filtr yoxdursa, statik səhifənin özünə göndər
  if (!q && !size && !sort && !max && page === 1) {
    if (current && !store && !s.sale) permanentRedirect(categoryHref(current, cats));
    if (store && !current && !s.sale) permanentRedirect(storeHref(store));
    if (!current && !store) permanentRedirect(s.sale ? "/endirim" : "/");
  }
  const [{ products, stores, more }, sets] = await Promise.all([
    listProducts({ scope, store: store?.id, sale: !!s.sale, max, q, size, sort, page }, true),
    q && page === 1 && !current && !store && !s.sale && !max ? loadBundles({ q, live: true }) : [],
  ]);
  const setStores = await storeCards(sets.map((b) => b.store_id));
  const keep = { cat: current?.id, q, sale: s.sale && 1, max, store: store?.id };
  const href = (n: number) => `/axtar?${new URLSearchParams(Object.entries({ ...keep, size, sort, page: n > 1 ? n : undefined }).flatMap(([k, v]) => (v ? [[k, String(v)]] : [])))}`;
  const title = q ? `“${q}”` : current?.name ?? store?.name ?? (s.sale ? "Endirimdə" : max ? `${max} ₼-dək` : "Bütün mallar");
  return (
    <div className="wrap page">
      <nav className="crumbs"><Link href="/">Ana səhifə</Link> / {current ? <Link href={categoryHref(current, cats)}>{current.name}</Link> : store ? <Link href={storeHref(store)}>{store.name}</Link> : <b>Axtarış</b>}</nav>
      {sets.length > 0 && <><div className="sech"><h2>Dəstlər</h2></div><Sets list={sets} stores={setStores} /></>}
      <div className="sech"><h1>{title}</h1><FilterBar key={JSON.stringify(s)} hidden={keep} scope={scope} size={size} sort={sort} /></div>
      {products.length ? <Grid products={products} stores={stores} /> : !sets.length && <div className="empty"><p>Məhsul tapılmadı.</p><Link className="btn ghost" href="/">Ana səhifəyə qayıt</Link></div>}
      <Pager prev={page > 1 ? href(page - 1) : undefined} next={more ? href(page + 1) : undefined} />
    </div>
  );
}
