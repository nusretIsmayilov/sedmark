import Link from "next/link";
import { bySize, SIZES } from "@/lib/sizes";
import type { Bundle, Category, Product, StoreCard } from "@/lib/types";
import { BundleCard } from "./BundleCard";
import { type Crumb, crumbsLd, JsonLd } from "./JsonLd";
import { ProductCard } from "./ProductCard";

export function Crumbs({ list }: { list: Crumb[] }) {
  const all: Crumb[] = [["Ana səhifə", "/"], ...list];
  return <><nav className="crumbs" aria-label="Yol">{all.map(([n, h], i) => <span key={h}>{i > 0 && " / "}{i === all.length - 1 ? <b>{n}</b> : <Link href={h}>{n}</Link>}</span>)}</nav><JsonLd data={crumbsLd(all)} /></>;
}
/** Sırala və ölçü: nəticə /axtar səhifəsində (SSR) açılır ki, əsas səhifələr statik qalsın. */
export function FilterBar({ hidden, scope = [], size, sort }: { hidden?: Record<string, string | number | undefined>; scope?: Category[]; size?: string; sort?: string }) {
  const sizes = [...new Set(scope.flatMap((c) => SIZES[c.size_type]))].sort(bySize);
  return (
    <form className="bar" action="/axtar">
      {Object.entries(hidden ?? {}).map(([k, v]) => v && <input key={k} type="hidden" name={k} value={v} />)}
      {sizes.length > 0 && <select name="size" aria-label="Ölçü" defaultValue={size ?? ""}><option value="">Bütün ölçülər</option>{sizes.map((x) => <option key={x}>{x}</option>)}</select>}
      <select name="sort" aria-label="Sırala" defaultValue={sort ?? ""}><option value="">Ən yeni</option><option value="lo">Əvvəl ucuz</option><option value="hi">Əvvəl baha</option></select>
      <button className="btn ghost">Göstər</button>
    </form>
  );
}
export function Grid({ products, stores, eager = 4 }: { products: Product[]; stores: Map<string, StoreCard>; eager?: number }) {
  return <div className="grid">{products.filter((p) => stores.has(p.store_id)).map((p, i) => <ProductCard key={p.id} p={p} store={stores.get(p.store_id)} eager={i < eager} />)}</div>;
}
export const Sets = ({ list, stores }: { list: Bundle[]; stores?: Map<string, StoreCard> }) => <div className="grid">{list.map((b) => <BundleCard key={b.id} b={b} store={stores?.get(b.store_id)} />)}</div>;
export const Pager = ({ prev, next }: { prev?: string; next?: string }) => (prev || next) ? <nav className="pager" aria-label="Səhifələr">{prev && <Link className="btn ghost" rel="prev" href={prev}>Əvvəlki</Link>}{next && <Link className="btn ghost" rel="next" href={next}>Növbəti</Link>}</nav> : null;
