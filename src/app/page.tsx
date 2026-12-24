import { BadgeCheck, HandCoins, Search, Shirt } from "lucide-react";
import Link from "next/link";
import { Avatar } from "@/components/Avatar";
import { CategoryArt, Stall } from "@/components/CategoryArt";
import { BundleCard } from "@/components/BundleCard";
import { ProductCard } from "@/components/ProductCard";
import { shopperOnly } from "@/lib/auth";
import { loadBundles } from "@/lib/bundles";
import { getCategories } from "@/lib/categories";
import { bySize, SIZES } from "@/lib/sizes";
import { storeCards } from "@/lib/stores";
import { db } from "@/lib/supabase/server";
import type { Product } from "@/lib/types";

const PAGE = 24;
type Search_ = { cat?: string; q?: string; size?: string; sort?: string; page?: string; sale?: string; max?: string; store?: string; sets?: string };

export default async function Home({ searchParams }: { searchParams: Promise<Search_> }) {
  await shopperOnly();
  const s = await searchParams, page = Math.max(1, Math.trunc(Number(s.page)) || 1), max = Number(s.max) > 0 ? Number(s.max) : 0;
  const supabase = await db(), cats = await getCategories();
  const current = cats.find((c) => String(c.id) === s.cat);
  const parent = current?.parent_id ? cats.find((c) => c.id === current.parent_id) : current;
  const children = parent ? cats.filter((c) => c.parent_id === parent.id) : [];
  const scope = !current ? [] : current.parent_id ? [current] : [current, ...children];
  const sizes = [...new Set(scope.flatMap((c) => SIZES[c.size_type]))].sort(bySize);
  const size = s.size && sizes.includes(s.size) ? s.size : undefined;
  const storeId = s.store && /^[0-9a-f-]{36}$/i.test(s.store) ? s.store : undefined;
  const plain = !current && !s.sale && !max && !size && page === 1;
  const sets = plain ? await loadBundles({ q: s.q, store: storeId, limit: s.sets || s.q || storeId ? 60 : 12 }) : [];
  if (s.sets) {
    const cards = await storeCards(sets.map((b) => b.store_id));
    return <div className="wrap page"><p className="crumbs"><Link href="/">Ana səhifə</Link> / <b>Dəstlər</b></p><div className="sech"><h2>Dəstlər</h2></div>
      {sets.length ? <div className="grid">{sets.map((b) => <BundleCard key={b.id} b={b} store={cards.get(b.store_id)} />)}</div> : <div className="empty"><p>Hələ dəst yoxdur.</p><Link className="btn ghost" href="/">Ana səhifəyə qayıt</Link></div>}</div>;
  }
  let query = supabase.from("products")
    .select(`id, store_id, name, price, old_price, product_images(path, sort), product_variants(color, color_hex, size, stock)${size ? ", match:product_variants!inner(size)" : ""}`)
    .eq("status", "active");
  if (scope.length) query = query.in("category_id", scope.map((c) => c.id));
  if (storeId) query = query.eq("store_id", storeId);
  if (s.sale) query = query.not("old_price", "is", null);
  if (max) query = query.lte("price", max);
  if (s.q) query = query.ilike("name", `%${s.q.replace(/[\\%_]/g, "\\$&")}%`);
  if (size) query = query.eq("match.size", size).gt("match.stock", 0);
  query = s.sort === "lo" || s.sort === "hi" ? query.order("price", { ascending: s.sort === "lo" }) : query.order("created_at", { ascending: false });
  const { data, error } = await query.order("id").range((page - 1) * PAGE, page * PAGE);
  if (error) throw new Error(error.message);
  const rows = (data ?? []) as unknown as Product[], products = rows.slice(0, PAGE);
  const stores = await storeCards([...sets.map((b) => b.store_id), ...products.map((p) => p.store_id), ...(storeId ? [storeId] : [])]);
  const store = storeId ? stores.get(storeId) : undefined;
  const front = !current && !s.q && !storeId && !s.sale && !max && page === 1;
  const href = (patch: Search_) => {
    const all = { cat: current && String(current.id), q: s.q, size, sort: s.sort, sale: s.sale, max: max ? String(max) : undefined, store: storeId, ...patch };
    return `/?${new URLSearchParams(Object.entries(all).filter(([, v]) => v) as [string, string][])}`;
  };
  const title = store ? store.name : s.q ? `“${s.q}”` : current ? current.name : s.sale ? "Endirimdə" : max ? `${max} ₼-dək` : "Yeni əlavə olunanlar";
  return (
    <div className="wrap page">
      {front && <>
        <section className="hero">
          <div><h1>Sədərək qiyməti, qapında</h1><p>Sədərəkdəki mağazalardan seç, evindən sifariş et. Qapıda yoxla, bəyənsən ödə.</p>
            <form className="find" action="/"><Search /><input name="q" type="search" placeholder="Nə axtarırsan?" aria-label="Məhsul axtar" /><button aria-label="Axtar"><Search /></button></form>
            <p className="quick"><Link href="/?sale=1">Endirimdə olanlar</Link><Link href="/?max=30">30 ₼-dək</Link></p></div>
          <Stall />
        </section>
        <nav className="tiles" aria-label="Kateqoriyalar">{cats.filter((c) => c.parent_id === null).map((c) => <Link key={c.id} href={`/?cat=${c.id}`}><CategoryArt name={c.name} /><span>{c.name}</span></Link>)}</nav>
      </>}
      {parent && <p className="crumbs"><Link href="/">Ana səhifə</Link> / {current === parent ? <b>{parent.name}</b> : <><Link href={`/?cat=${parent.id}`}>{parent.name}</Link> / <b>{current!.name}</b></>}</p>}
      {sets.length > 0 && !store && <><div className="sech"><h2>Dəstlər</h2>{front && <Link className="btn ghost" href="/?sets=1">Hamısı</Link>}</div><div className="grid">{(front ? sets.slice(0, 4) : sets).map((b) => <BundleCard key={b.id} b={b} store={stores.get(b.store_id)} />)}</div></>}
      <div className="sech"><h2>{store && <Avatar name={store.name} path={store.logo_path} size={44} />}{title}</h2>
        <form className="bar" key={JSON.stringify(s)}>
          {Object.entries({ cat: current?.id, q: s.q, sale: s.sale, max: max || undefined, store: storeId }).map(([k, v]) => v && <input key={k} type="hidden" name={k} value={v} />)}
          {sizes.length > 0 && <select name="size" aria-label="Ölçü" defaultValue={size ?? ""}><option value="">Bütün ölçülər</option>{sizes.map((x) => <option key={x}>{x}</option>)}</select>}
          <select name="sort" aria-label="Sırala" defaultValue={s.sort ?? ""}><option value="">Ən yeni</option><option value="lo">Əvvəl ucuz</option><option value="hi">Əvvəl baha</option></select>
          <button className="btn ghost">Göstər</button>
        </form></div>
      {children.length > 0 && <div className="subs">{children.map((c) => <Link key={c.id} className="chip" aria-current={current === c} href={href({ cat: String(current === c ? parent!.id : c.id), size: undefined })}>{c.name}</Link>)}</div>}
      {sets.length > 0 && store && <div className="grid setrow">{sets.map((b) => <BundleCard key={b.id} b={b} />)}</div>}
      {products.length === 0 && sets.length > 0 ? null : products.length === 0 ? <div className="empty">{parent && <CategoryArt name={parent.name} />}<p>{current && !s.q && !size && page === 1 ? `${current.name}: məhsullar tezliklə əlavə olunacaq.` : "Məhsul tapılmadı."}</p><Link className="btn ghost" href="/">Ana səhifəyə qayıt</Link></div>
        : <div className="grid">{products.filter((p) => stores.has(p.store_id)).map((p) => <ProductCard key={p.id} p={p} store={stores.get(p.store_id)} />)}</div>}
      <div className="pager">
        {page > 1 && <Link className="btn ghost" href={href({ page: String(page - 1) })}>Əvvəlki</Link>}
        {rows.length > PAGE && <Link className="btn ghost" href={href({ page: String(page + 1) })}>Növbəti</Link>}
      </div>
      {front && <section className="how"><div><BadgeCheck /><b>Mağaza təsdiqləyir</b><p>Malın olduğunu mağaza yoxlayır, sonra kuryer götürür.</p></div><div><Shirt /><b>Qapıda yoxlayırsan</b><p>Bax, geyin. Uyğun deyilsə, həmin an qaytar.</p></div><div><HandCoins /><b>Bəyənsən ödəyirsən</b><p>Nağd və ya kartla, malı alanda.</p></div></section>}
    </div>
  );
}
