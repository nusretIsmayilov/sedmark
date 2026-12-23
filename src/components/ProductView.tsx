"use client";
/* eslint-disable @next/next/no-img-element */
import { Check, ChevronRight, Pencil, ShoppingCart, Undo2 } from "lucide-react";
import Link from "next/link";
import { useRef, useState } from "react";
import { addToCart } from "@/lib/cart";
import { imageUrl, money, STANDARD } from "@/lib/format";
import { bySize } from "@/lib/sizes";
import type { Product, StoreCard } from "@/lib/types";
import { Avatar } from "./Avatar";

export function ProductView({ p, store, own }: { p: Product; store?: StoreCard; own: boolean }) {
  const colors = [...new Map(p.product_variants.map((v) => [v.color, v.color_hex]))];
  const [color, setColor] = useState(colors[0]?.[0] ?? "");
  const sizesOf = (c: string) => p.product_variants.filter((v) => v.color === c).sort((a, b) => bySize(a.size, b.size));
  // Yeganə ölçü varsa (ölçüsüz mal), seçdirmirik
  const only = (c: string) => { const l = sizesOf(c); return l.length === 1 ? l[0].size : ""; };
  const [size, setSize] = useState(only(colors[0]?.[0] ?? ""));
  const [msg, setMsg] = useState<"" | "size" | "added">("");
  const [at, setAt] = useState(0);
  const strip = useRef<HTMLDivElement>(null);
  const variants = sizesOf(color), chosen = variants.find((v) => v.size === size);
  const images = [...p.product_images].sort((a, b) => Number(b.color === color) - Number(a.color === color) || a.sort - b.sort);
  const measured = variants.filter((v) => v.measurements?.width || v.measurements?.length);
  const soldOut = p.status !== "active" || !p.product_variants.some((v) => v.stock > 0);
  const go = (i: number) => strip.current?.scrollTo({ left: i * strip.current.clientWidth, behavior: "smooth" });
  return (
    <div className="pv">
      <div>
        <div className="gal" ref={strip} onScroll={(e) => setAt(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))}>
          {images.length ? images.map((i) => <div key={i.id} onPointerMove={(e) => { if (e.pointerType !== "mouse") return; const r = e.currentTarget.getBoundingClientRect(); e.currentTarget.style.setProperty("--o", `${((e.clientX - r.left) / r.width) * 100}% ${((e.clientY - r.top) / r.height) * 100}%`); }}><img src={imageUrl(i.path)} alt={p.name} /></div>) : <div><span className="mut">Şəkil yoxdur</span></div>}
        </div>
        {images.length > 1 && <div className="thumbs">{images.map((i, n) => <button key={i.id} aria-label={`${n + 1}-ci şəkil`} aria-pressed={n === at} onClick={() => go(n)}><img src={imageUrl(i.path)} alt="" /></button>)}</div>}
      </div>
      <div className="pd">
        <h1>{p.name}</h1>
        <p className="price">{money(p.price)} {p.old_price && <s>{money(p.old_price)}</s>}</p>
        {store && !own && <Link className="stbox" href={`/?store=${store.id}`}><Avatar name={store.name} path={store.logo_path} size={44} /><span><b>{store.name}</b><small className="mut">Mağazanın bütün malları</small></span><ChevronRight /></Link>}
        {!(colors.length === 1 && color === STANDARD) && <div><span className="lb">Rəng: {color}</span><div className="opts">{colors.map(([name, hex]) =>
          <button key={name} className="sw" style={{ background: hex }} aria-label={name} aria-pressed={name === color} onClick={() => { setColor(name); setSize(only(name)); go(0); setMsg(""); }} />)}</div></div>}
        {!(variants.length === 1 && variants[0].size === STANDARD) && <div><span className="lb">Ölçü</span><div className="opts">{variants.map((v) =>
          <button key={v.id} className="opt" disabled={v.stock < 1} aria-pressed={v.size === size} onClick={() => { setSize(v.size); setMsg(""); }}>{v.size}</button>)}</div></div>}
        {chosen && chosen.stock > 0 && chosen.stock <= 3 && <p className="low">Son {chosen.stock} ədəd</p>}
        {own ? <Link className="btn" href={`/shop/products/${p.id}`}><Pencil />Məhsulu dəyiş</Link>
          : <button className="btn yel" disabled={soldOut} onClick={() => { if (!chosen) return setMsg("size"); addToCart(chosen.id); setMsg("added"); }}><ShoppingCart />{soldOut ? "Stokda yoxdur" : "Səbətə at"}</button>}
        {msg === "size" && <p className="err" role="alert">Əvvəlcə ölçü seç.</p>}
        {msg === "added" && <p className="okmsg" role="status"><Check />Səbətə əlavə olundu. <Link href="/cart">Səbətə keç</Link></p>}
        {!own && <p className="hintb"><Undo2 />Kuryer qapıda 10 dəqiqə gözləyir. Uyğun deyilsə qaytar, yalnız çatdırılma haqqını ödə.</p>}
        {p.description && <div><span className="lb">Təsvir</span><p className="desc">{p.description}</p></div>}
        {measured.length > 0 && <table><thead><tr><th>Ölçü</th><th className="n">En, sm</th><th className="n">Uzunluq, sm</th></tr></thead><tbody>{measured.map((v) => <tr key={v.id}><td>{v.size}</td><td className="n">{v.measurements.width ?? ""}</td><td className="n">{v.measurements.length ?? ""}</td></tr>)}</tbody></table>}
      </div>
    </div>
  );
}
