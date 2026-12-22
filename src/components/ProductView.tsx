"use client";
/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { useState } from "react";
import { addToCart } from "@/lib/cart";
import { bySize } from "@/lib/sizes";
import { imageUrl, money, STANDARD } from "@/lib/format";
import type { Product } from "@/lib/types";

export function ProductView({ p }: { p: Product }) {
  const colors = [...new Map(p.product_variants.map((v) => [v.color, v.color_hex]))];
  const [color, setColor] = useState(colors[0]?.[0] ?? "");
  const sizesOf = (c: string) => p.product_variants.filter((v) => v.color === c).sort((a, b) => bySize(a.size, b.size));
  // Yeganə ölçü varsa (ölçüsüz mal), seçdirmirik
  const only = (c: string) => { const l = sizesOf(c); return l.length === 1 ? l[0].size : ""; };
  const [size, setSize] = useState(only(colors[0]?.[0] ?? ""));
  const [msg, setMsg] = useState<"" | "size" | "added">("");
  const variants = sizesOf(color);
  const chosen = variants.find((v) => v.size === size);
  const images = [...p.product_images].sort((a, b) => Number(b.color === color) - Number(a.color === color) || a.sort - b.sort);
  const [shown, setShown] = useState<string | null>(null);
  const main = images.find((i) => i.id === shown) ?? images[0];
  const measured = variants.filter((v) => v.measurements?.width || v.measurements?.length);
  const soldOut = p.status !== "active" || !p.product_variants.some((v) => v.stock > 0);
  return (
    <div className="pv">
      <div>
        <div className="ph big">{main ? <img src={imageUrl(main.path)} alt={p.name} /> : <span className="mut">Şəkil yoxdur</span>}</div>
        {images.length > 1 && <div className="thumbs">{images.map((i) => <button key={i.id} aria-label="Şəkli göstər" aria-pressed={i.id === main?.id} onClick={() => setShown(i.id)}><img src={imageUrl(i.path)} alt="" /></button>)}</div>}
      </div>
      <div className="pd">
        <h1>{p.name}</h1>
        <p className="price">{money(p.price)} {p.old_price && <s className="mut">{money(p.old_price)}</s>}</p>
        {!(colors.length === 1 && color === STANDARD) && <div><span className="lb">Rəng: {color}</span><div className="opts">{colors.map(([name, hex]) =>
          <button key={name} className="sw" style={{ background: hex }} aria-label={name} aria-pressed={name === color} onClick={() => { setColor(name); setSize(only(name)); setShown(null); setMsg(""); }} />)}</div></div>}
        {!(variants.length === 1 && variants[0].size === STANDARD) && <div><span className="lb">Ölçü</span><div className="opts">{variants.map((v) =>
          <button key={v.id} className="opt" disabled={v.stock < 1} aria-pressed={v.size === size} onClick={() => { setSize(v.size); setMsg(""); }}>{v.size}</button>)}</div></div>}
        {chosen && chosen.stock > 0 && chosen.stock <= 3 && <p className="mut">Son {chosen.stock} ədəd</p>}
        <button className="btn" disabled={soldOut} onClick={() => { if (!chosen) return setMsg("size"); addToCart(chosen.id); setMsg("added"); }}>{soldOut ? "Stokda yoxdur" : "Səbətə at"}</button>
        {msg === "size" && <p className="err" role="alert">Əvvəlcə ölçü seç.</p>}
        {msg === "added" && <p className="okmsg" role="status">Səbətə əlavə olundu. <Link href="/cart">Səbətə keç</Link></p>}
        {p.description && <p className="desc">{p.description}</p>}
        {measured.length > 0 && <table><thead><tr><th>Ölçü</th><th className="n">En, sm</th><th className="n">Uzunluq, sm</th></tr></thead><tbody>{measured.map((v) => <tr key={v.id}><td>{v.size}</td><td className="n">{v.measurements.width ?? ""}</td><td className="n">{v.measurements.length ?? ""}</td></tr>)}</tbody></table>}
        <p className="mut">Kuryer qapıda 10 dəqiqə gözləyir: mala bax, geyimi geyinib yoxla. Uyğun deyilsə, qaytar və yalnız çatdırılma haqqını ödə.</p>
      </div>
    </div>
  );
}
