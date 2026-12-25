"use client";
/* eslint-disable @next/next/no-img-element */
import { Check, ChevronRight, Maximize2, ShoppingCart, Undo2 } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { addSetToCart } from "@/lib/cart";
import { productHref, storeHref } from "@/lib/links";
import { imageUrl, money } from "@/lib/format";
import type { Bundle, StoreCard } from "@/lib/types";
import { Avatar } from "./Avatar";
import { mainImage } from "./BundleCard";
import { Lightbox, type Shot } from "./Lightbox";
import { chosenOf, Description, firstPick, Options, type Pick } from "./Options";
import { Thumb } from "./OrderCard";

export function BundleView({ b, store }: { b: Bundle; store?: StoreCard }) {
  const [picks, setPicks] = useState<Pick[]>(() => b.products.map((p) => firstPick(p.product_variants)));
  const [msg, setMsg] = useState("");
  const full = b.products.reduce((a, p) => a + p.price, 0), soldOut = b.products.some((p) => !p.product_variants.some((v) => v.stock > 0));
  function add() {
    const chosen = b.products.map((p, i) => chosenOf(p.product_variants, picks[i])), miss = chosen.findIndex((v) => !v || v.stock < 1);
    if (miss >= 0) return setMsg(`${b.products[miss].name}: ölçü seç.`);
    addSetToCart(b.id, chosen.map((v) => v!.id));
    setMsg("added");
  }
  // Seçilmiş rəngin şəkli
  const image = (i: number) => b.products[i].product_images.find((x) => x.color === picks[i].color)?.path ?? mainImage(b.products[i]);
  // Tam ekran üçün: dəstin öz şəkli, sonra hər malın bütün şəkilləri (seçilmiş rəng əvvəl)
  const [open, setOpen] = useState<number | null>(null);
  const shots: (Shot & { of: number })[] = [...(b.image_path ? [{ path: b.image_path, name: b.name, of: -1 }] : []), ...b.products.flatMap((p, i) => {
    const first = image(i);
    return [...p.product_images].sort((x, y) => Number(y.path === first) - Number(x.path === first) || x.sort - y.sort).map((x) => ({ path: x.path, name: p.name, of: i }));
  })];
  // of: malın sırası, -1 dəstin öz şəkli
  const show = (of: number) => { const n = shots.findIndex((s) => s.of === of); if (n >= 0) setOpen(n); };
  const tiles = b.products.slice(0, 4).map((p, i) => ({ path: image(i), name: p.name }));
  return (
    <div className="pv">
      <div className="gal"><div className="setpic">{b.image_path
        ? <button className="shotb" aria-label={`${b.name}: şəkli böyüt`} onClick={() => show(-1)}><img src={imageUrl(b.image_path)} alt={b.name} fetchPriority="high" /><i><Maximize2 /></i></button>
        : <span className={`coll n${tiles.length}`}>{tiles.map((t, i) => <button key={i} className="shotb" aria-label={`${t.name}: şəkli böyüt`} onClick={() => show(i)}>{t.path && <img src={imageUrl(t.path)} alt={t.name} />}<i><Maximize2 /></i></button>)}</span>}</div></div>
      <div className="pd">
        <h1>{b.name}</h1>
        <div><p className="price">{money(b.price)} <s>{money(full)}</s></p><p className="state">Birlikdə {money(full - b.price)} qənaət</p></div>
        {b.products.map((p, i) => (
          <section className="setit" key={p.id}><div className="who"><button className="shotb small" aria-label={`${p.name}: şəkli böyüt`} onClick={() => show(i)}><Thumb path={image(i)} size={72} /></button><Link href={productHref(p)}><b>{p.name}</b><small className="mut">Ayrıca {money(p.price)}</small></Link></div>
            <Options variants={p.product_variants} value={picks[i]} onChange={(v) => { setPicks(picks.map((x, n) => (n === i ? v : x))); setMsg(""); }} /></section>))}
        {b.description && <Description text={b.description} />}
        <p className="hintb"><Undo2 />Kuryer qapıda 10 dəqiqə gözləyir. Dəstdən bir malı qaytarsan, qalanları ayrıca qiymətinə olur.</p>
        <button className="btn yel" disabled={soldOut} onClick={add}><ShoppingCart />{soldOut ? "Stokda yoxdur" : "Dəsti səbətə at"}</button>
        {msg === "added" ? <p className="okmsg" role="status"><Check />Səbətə əlavə olundu. <Link href="/cart">Səbətə keç</Link></p> : msg && <p className="err" role="alert">{msg}</p>}
        {store && <Link className="stbox" href={storeHref(store)}><Avatar name={store.name} path={store.logo_path} size={44} /><span><b>{store.name}</b><small className="mut">Mağazanın bütün malları</small></span><ChevronRight /></Link>}
      </div>
      {open !== null && <Lightbox shots={shots} start={open} onClose={() => setOpen(null)} />}
    </div>
  );
}
