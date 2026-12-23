/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { OpenCatalog } from "@/components/CatalogMenu";
import { getCategories } from "@/lib/categories";
import { imageUrl, money, STANDARD } from "@/lib/format";
import { bySize, SIZES } from "@/lib/sizes";
import { db } from "@/lib/supabase/server";
import type { Product } from "@/lib/types";

const PAGE = 24;
type Search = { cat?: string; q?: string; size?: string; sort?: string; page?: string };

export default async function Home({ searchParams }: { searchParams: Promise<Search> }) {
  const s = await searchParams;
  const page = Math.max(1, Math.trunc(Number(s.page)) || 1);
  const supabase = await db();
  const cats = await getCategories();
  const current = cats.find((c) => String(c.id) === s.cat);
  const parent = current?.parent_id ? cats.find((c) => c.id === current.parent_id) : current;
  const children = parent ? cats.filter((c) => c.parent_id === parent.id) : [];
  const scope = !current ? [] : current.parent_id ? [current] : [current, ...children];
  const sizes = [...new Set(scope.flatMap((c) => SIZES[c.size_type]))].sort(bySize);
  const size = s.size && sizes.includes(s.size) ? s.size : undefined;
  let query = supabase
    .from("products")
    .select(`id, name, price, old_price, product_images(path, sort), product_variants(color, color_hex, size, stock)${size ? ", match:product_variants!inner(size)" : ""}`)
    .eq("status", "active");
  if (scope.length) query = query.in("category_id", scope.map((c) => c.id));
  if (s.q) query = query.ilike("name", `%${s.q.replace(/[\\%_]/g, "\\$&")}%`);
  if (size) query = query.eq("match.size", size).gt("match.stock", 0);
  query = s.sort === "lo" || s.sort === "hi"
    ? query.order("price", { ascending: s.sort === "lo" })
    : query.order("created_at", { ascending: false });
  const { data, error } = await query.order("id").range((page - 1) * PAGE, page * PAGE);
  if (error) throw new Error(error.message);
  const rows = (data ?? []) as unknown as Product[];
  const products = rows.slice(0, PAGE);
  const href = (patch: Search) => {
    const p = new URLSearchParams(Object.entries({ cat: current && String(current.id), q: s.q, size, sort: s.sort, ...patch }).filter(([, v]) => v) as [string, string][]);
    return `/?${p}`;
  };
  return (
    <>
      <section className="band hero"><div className="wrap">
        <div><h1>Sədərək qiyməti, qapında</h1><p>Geyim, ayaqqabı, ev, texnika və daha çoxu: Sədərəkdəki mağazalardan seç, sifariş et. Bakı, Xırdalan, Masazır və Sumqayıta çatdırırıq.</p></div>
        <ul className="facts"><li><b>Stok təsdiqi</b><span>Mağaza malı yoxlayır, sonra yola çıxır</span></li><li><b>Qapıda yoxla</b><span>Bax, geyin, uyğun deyilsə qaytar</span></li><li><b>Ödəniş qapıda</b><span>Nağd və ya kartla</span></li></ul>
      </div></section>
      <section className="band"><div className="wrap">
        {!current && !s.q && <nav className="tiles" aria-label="Kateqoriyalar">
          {cats.filter((c) => c.parent_id === null).map((c) => <Link key={c.id} href={`/?cat=${c.id}`}>{c.name}</Link>)}
          <OpenCatalog />
        </nav>}
        {parent && <>
          <p className="crumbs"><Link href="/">Bütün məhsullar</Link> / {current === parent ? <b>{parent.name}</b> : <><Link href={`/?cat=${parent.id}`}>{parent.name}</Link> / <b>{current!.name}</b></>}</p>
          {children.length > 0 && <div className="subs">{children.map((c) => <Link key={c.id} className="chip" aria-current={current === c} href={href({ cat: String(current === c ? parent.id : c.id), size: undefined })}>{c.name}</Link>)}</div>}
        </>}
        <form className="bar" key={`${s.cat}-${size}-${s.q}-${s.sort}`}>
          {current && <input type="hidden" name="cat" value={current.id} />}
          <input name="q" type="search" placeholder="Məhsul axtar" aria-label="Axtar" defaultValue={s.q} />
          {sizes.length > 0 && <select name="size" aria-label="Ölçü" defaultValue={size ?? ""}><option value="">Bütün ölçülər</option>{sizes.map((x) => <option key={x}>{x}</option>)}</select>}
          <select name="sort" aria-label="Sırala" defaultValue={s.sort ?? ""}><option value="">Ən yeni</option><option value="lo">Əvvəl ucuz</option><option value="hi">Əvvəl baha</option></select>
          <button className="btn">Göstər</button>
        </form>
        {products.length === 0 ? <div className="empty"><p>{current && !s.q && !size && page === 1 ? `${current.name}: məhsullar tezliklə əlavə olunacaq.` : "Məhsul tapılmadı."}</p><Link className="btn ghost" href="/">Hamısına bax</Link></div> : (
          <div className="grid">{products.map((p) => {
            const img = [...p.product_images].sort((a, b) => a.sort - b.sort)[0];
            const stock = p.product_variants.some((v) => v.stock > 0);
            const colors = [...new Map(p.product_variants.filter((v) => v.color !== STANDARD).map((v) => [v.color, v.color_hex]))];
            return (
              <Link className="card" key={p.id} href={`/product/${p.id}`}>
                <span className="ph">{img ? <img src={imageUrl(img.path)} alt={p.name} loading="lazy" /> : <span className="mut">Şəkil yoxdur</span>}
                  {stock ? <span className="pt">{money(p.price)}{p.old_price && <s>{money(p.old_price)}</s>}</span> : <span className="oos">Stokda yoxdur</span>}</span>
                <span className="nm">{p.name}</span>
                <span className="dots">{colors.map(([name, hex]) => <i key={name} title={name} style={{ background: hex }} />)}</span>
                <small>{[...new Set(p.product_variants.map((v) => v.size))].filter((x) => x !== STANDARD).sort(bySize).join(" · ")}</small>
              </Link>);
          })}</div>)}
        <div className="pager">
          {page > 1 && <Link className="btn ghost" href={href({ page: String(page - 1) })}>Əvvəlki</Link>}
          {rows.length > PAGE && <Link className="btn ghost" href={href({ page: String(page + 1) })}>Növbəti</Link>}
        </div>
      </div></section>
    </>
  );
}
