"use client";
import { Check, ChevronRight, ShoppingCart, Undo2 } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { addSetToCart } from "@/lib/cart";
import { productHref, storeHref } from "@/lib/links";
import { money } from "@/lib/format";
import type { Bundle, StoreCard } from "@/lib/types";
import { Avatar } from "./Avatar";
import { Collage, mainImage } from "./BundleCard";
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
  return (
    <div className="pv">
      <div className="gal"><div className="setpic"><Collage cover={b.image_path} images={b.products.map((_, i) => image(i))} /></div></div>
      <div className="pd">
        <h1>{b.name}</h1>
        <div><p className="price">{money(b.price)} <s>{money(full)}</s></p><p className="state">Birlikdə {money(full - b.price)} qənaət</p></div>
        {b.products.map((p, i) => (
          <section className="setit" key={p.id}><div className="who"><Thumb path={image(i)} size={56} /><Link href={productHref(p)}><b>{p.name}</b><small className="mut">Ayrıca {money(p.price)}</small></Link></div>
            <Options variants={p.product_variants} value={picks[i]} onChange={(v) => { setPicks(picks.map((x, n) => (n === i ? v : x))); setMsg(""); }} /></section>))}
        {b.description && <Description text={b.description} />}
        <p className="hintb"><Undo2 />Kuryer qapıda 10 dəqiqə gözləyir. Dəstdən bir malı qaytarsan, qalanları ayrıca qiymətinə olur.</p>
        <button className="btn yel" disabled={soldOut} onClick={add}><ShoppingCart />{soldOut ? "Stokda yoxdur" : "Dəsti səbətə at"}</button>
        {msg === "added" ? <p className="okmsg" role="status"><Check />Səbətə əlavə olundu. <Link href="/cart">Səbətə keç</Link></p> : msg && <p className="err" role="alert">{msg}</p>}
        {store && <Link className="stbox" href={storeHref(store)}><Avatar name={store.name} path={store.logo_path} size={44} /><span><b>{store.name}</b><small className="mut">Mağazanın bütün malları</small></span><ChevronRight /></Link>}
      </div>
    </div>
  );
}
