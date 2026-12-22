/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { imageUrl, money } from "@/lib/format";
import { db } from "@/lib/supabase/server";
import type { Category, Product } from "@/lib/types";

const PAGE = 24;
const SIZES = ["S", "M", "L", "XL", "XXL", "30", "32", "34", "36"];
type Search = { cat?: string; q?: string; size?: string; sort?: string; page?: string };

export default async function Home({ searchParams }: { searchParams: Promise<Search> }) {
  const s = await searchParams;
  const page = Math.max(1, Math.trunc(Number(s.page)) || 1);
  const supabase = await db();
  let query = supabase
    .from("products")
    .select(`id, name, price, old_price, product_images(path, sort), product_variants(color, color_hex, size, stock)${s.size ? ", match:product_variants!inner(size)" : ""}`)
    .eq("status", "active");
  if (Number(s.cat)) query = query.eq("category_id", Number(s.cat));
  if (s.q) query = query.ilike("name", `%${s.q.replace(/[\\%_]/g, "\\$&")}%`);
  if (s.size) query = query.eq("match.size", s.size).gt("match.stock", 0);
  query = s.sort === "lo" || s.sort === "hi"
    ? query.order("price", { ascending: s.sort === "lo" })
    : query.order("created_at", { ascending: false });
  const [{ data, error }, { data: cats }] = await Promise.all([
    query.order("id").range((page - 1) * PAGE, page * PAGE),
    supabase.from("categories").select("id, name").order("sort"),
  ]);
  if (error) throw new Error(error.message);
  const rows = (data ?? []) as unknown as Product[];
  const products = rows.slice(0, PAGE);
  const href = (patch: Search) => {
    const p = new URLSearchParams(Object.entries({ ...s, page: undefined, ...patch }).filter(([, v]) => v) as [string, string][]);
    return `/?${p}`;
  };
  return (
    <>
      <section className="band hero"><div className="wrap">
        <div><h1>Sədərək qiyməti, qapında</h1><p>Sədərəkdəki kişi geyimi mağazalarından seç, sifariş et. Bakı, Xırdalan, Masazır və Sumqayıta çatdırırıq.</p></div>
        <ul className="facts"><li><b>Stok təsdiqi</b><span>Mağaza malı yoxlayır, sonra yola çıxır</span></li><li><b>Qapıda yoxla</b><span>Geyin, uyğun deyilsə qaytar</span></li><li><b>Ödəniş qapıda</b><span>Nağd və ya kartla</span></li></ul>
      </div></section>
      <section className="band"><div className="wrap">
        <div className="chips">
          <Link className="chip" aria-current={!s.cat} href={href({ cat: undefined })}>Hamısı</Link>
          {(cats as Category[] | null)?.map((c) => <Link key={c.id} className="chip" aria-current={s.cat === String(c.id)} href={href({ cat: String(c.id) })}>{c.name}</Link>)}
        </div>
        <form className="bar">
          {s.cat && <input type="hidden" name="cat" value={s.cat} />}
          <input name="q" type="search" placeholder="Axtar: köynək, cins, sviter…" aria-label="Axtar" defaultValue={s.q} />
          <select name="size" aria-label="Ölçü" defaultValue={s.size ?? ""}><option value="">Bütün ölçülər</option>{SIZES.map((x) => <option key={x}>{x}</option>)}</select>
          <select name="sort" aria-label="Sırala" defaultValue={s.sort ?? ""}><option value="">Ən yeni</option><option value="lo">Əvvəl ucuz</option><option value="hi">Əvvəl baha</option></select>
          <button className="btn">Göstər</button>
        </form>
        {products.length === 0 ? <div className="empty"><p>Məhsul tapılmadı.</p><Link className="btn ghost" href="/">Hamısına bax</Link></div> : (
          <div className="grid">{products.map((p) => {
            const img = [...p.product_images].sort((a, b) => a.sort - b.sort)[0];
            const stock = p.product_variants.some((v) => v.stock > 0);
            const colors = [...new Map(p.product_variants.map((v) => [v.color, v.color_hex]))];
            return (
              <Link className="card" key={p.id} href={`/product/${p.id}`}>
                <span className="ph">{img ? <img src={imageUrl(img.path)} alt={p.name} loading="lazy" /> : <span className="mut">Şəkil yoxdur</span>}
                  {stock ? <span className="pt">{money(p.price)}{p.old_price && <s>{money(p.old_price)}</s>}</span> : <span className="oos">Stokda yoxdur</span>}</span>
                <span className="nm">{p.name}</span>
                <span className="dots">{colors.map(([name, hex]) => <i key={name} title={name} style={{ background: hex }} />)}</span>
                <small>{[...new Set(p.product_variants.map((v) => v.size))].join(" · ")}</small>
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
