import { SlidersHorizontal } from "lucide-react";
import Link from "next/link";
import { colorLabel, COLORS, HEX } from "@/lib/colors";
import { bySize, SIZES } from "@/lib/sizes";
import type { Bundle, Category, Product, StoreCard } from "@/lib/types";
import { BundleCard } from "./BundleCard";
import { type Crumb, crumbsLd, JsonLd } from "./JsonLd";
import { ProductCard } from "./ProductCard";

export function Crumbs({ list }: { list: Crumb[] }) {
  const all: Crumb[] = [["Ana səhifə", "/"], ...list];
  return <><nav className="crumbs" aria-label="Yol">{all.map(([n, h], i) => <span key={h}>{i > 0 && " / "}{i === all.length - 1 ? <b>{n}</b> : <Link href={h}>{n}</Link>}</span>)}</nav><JsonLd data={crumbsLd(all)} /></>;
}
export type Filters = { sizes?: string[]; colors?: string[]; min?: number; max?: number; sort?: string };
/** Filtr və sıralama: nəticə /axtar səhifəsində (SSR) açılır ki, əsas səhifələr statik qalsın. JavaScript tələb etmir. */
export function FilterBar({ hidden, scope = [], on = {}, reset }: { hidden?: Record<string, string | number | undefined>; scope?: Category[]; on?: Filters; reset?: string }) {
  const sizes = [...new Set(scope.flatMap((c) => SIZES[c.size_type]))].sort(bySize);
  const n = (on.sizes?.length ?? 0) + (on.colors?.length ?? 0) + (on.min || on.max ? 1 : 0);
  return (
    <details className="filt">
      <summary><SlidersHorizontal />Filtr və sıralama{n > 0 && <b>{n}</b>}</summary>
      <form action="/axtar">
        {Object.entries(hidden ?? {}).map(([k, v]) => v && <input key={k} type="hidden" name={k} value={v} />)}
        <fieldset className="fcol"><legend>Rəng</legend><div className="opts">{COLORS.map((c) => <label key={c} className="tick"><input type="checkbox" name="color" value={c} defaultChecked={on.colors?.includes(c)} /><i style={{ background: HEX[c] }} />{colorLabel(c)}</label>)}</div></fieldset>
        {sizes.length > 0 && <fieldset><legend>Ölçü</legend><div className="opts fsize">{sizes.map((x) => <label key={x} className="tick"><input type="checkbox" name="size" value={x} defaultChecked={on.sizes?.includes(x)} />{x}</label>)}</div></fieldset>}
        <fieldset><legend>Qiymət, ₼</legend><div className="two"><input type="number" name="min" min={0} step="any" inputMode="decimal" placeholder="Ən az" aria-label="Ən az qiymət" defaultValue={on.min} /><input type="number" name="max" min={0} step="any" inputMode="decimal" placeholder="Ən çox" aria-label="Ən çox qiymət" defaultValue={on.max} /></div></fieldset>
        <label>Sırala<select name="sort" defaultValue={on.sort ?? ""}><option value="">Ən yeni</option><option value="lo">Əvvəl ucuz</option><option value="hi">Əvvəl baha</option></select></label>
        <div className="fend">{reset && (n > 0 || on.sort) && <Link className="btn ghost" href={reset}>Təmizlə</Link>}<button className="btn yel">Malları göstər</button></div>
      </form>
    </details>
  );
}
export function Grid({ products, stores, eager = 4 }: { products: Product[]; stores: Map<string, StoreCard>; eager?: number }) {
  return <div className="grid">{products.filter((p) => stores.has(p.store_id)).map((p, i) => <ProductCard key={p.id} p={p} store={stores.get(p.store_id)} eager={i < eager} />)}</div>;
}
export const Sets = ({ list, stores }: { list: Bundle[]; stores?: Map<string, StoreCard> }) => <div className="grid">{list.map((b) => <BundleCard key={b.id} b={b} store={stores?.get(b.store_id)} />)}</div>;
export const Pager = ({ prev, next }: { prev?: string; next?: string }) => (prev || next) ? <nav className="pager" aria-label="Səhifələr">{prev && <Link className="btn ghost" rel="prev" href={prev}>Əvvəlki</Link>}{next && <Link className="btn ghost" rel="next" href={next}>Növbəti</Link>}</nav> : null;
