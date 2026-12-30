"use client";
/* eslint-disable @next/next/no-img-element */
import { Check, ChevronDown, ChevronRight, DoorOpen, Ruler, ShoppingCart } from "lucide-react";
import Link from "next/link";
import { useRef, useState } from "react";
import { addToCart } from "@/lib/cart";
import { storeHref } from "@/lib/links";
import { factList } from "@/lib/facts";
import { imageUrl, money, STANDARD, thumbPath } from "@/lib/format";
import type { Product, StoreCard } from "@/lib/types";
import { Avatar } from "./Avatar";
import { chosenOf, Description, firstPick, Options, type Pick, sizesOf } from "./Options";

export function ProductView({ p, store }: { p: Product; store: StoreCard }) {
  const [pick, setPick] = useState<Pick>(() => firstPick(p.product_variants));
  const [msg, setMsg] = useState<"" | "size" | "added">("");
  const [at, setAt] = useState(0);
  const strip = useRef<HTMLDivElement>(null);
  const { color } = pick, chosen = chosenOf(p.product_variants, pick);
  const images = [...p.product_images].sort((a, b) => Number(b.color === color) - Number(a.color === color) || a.sort - b.sort);
  const facts = factList(p.facts);
  const measured = sizesOf(p.product_variants, color).filter((v) => v.measurements?.width || v.measurements?.length);
  const soldOut = p.status !== "active" || !p.product_variants.some((v) => v.stock > 0);
  const go = (i: number) => strip.current?.scrollTo({ left: i * strip.current.clientWidth, behavior: "smooth" });
  return (
    <div className="pv">
      <div>
        <div className="gal" ref={strip} onScroll={(e) => setAt(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))}>
          {images.length ? images.map((i, n) => <div key={i.id} onPointerMove={(e) => { if (e.pointerType !== "mouse") return; const r = e.currentTarget.getBoundingClientRect(); e.currentTarget.style.setProperty("--o", `${((e.clientX - r.left) / r.width) * 100}% ${((e.clientY - r.top) / r.height) * 100}%`); }}><img src={imageUrl(i.path)} alt={n ? `${p.name}, şəkil ${n + 1}` : p.name} width={1200} height={1500} fetchPriority={n ? "auto" : "high"} loading={n ? "lazy" : "eager"} /></div>) : <div><span className="mut">Şəkil yoxdur</span></div>}
        </div>
        {images.length > 1 && <div className="thumbs">{images.map((i, n) => <button key={i.id} aria-label={`${n + 1}-ci şəkil`} aria-pressed={n === at} onClick={() => go(n)}><img src={imageUrl(thumbPath(i.path))} alt="" loading="lazy" /></button>)}</div>}
      </div>
      <div className="pd">
        <h1>{p.name}</h1>
        <p className="price">{money(p.price)} {p.old_price && <s>{money(p.old_price)}</s>}</p>
        <Options variants={p.product_variants} value={pick} onChange={(v) => { if (v.color !== color) go(0); setPick(v); setMsg(""); }}>
          {measured.length > 0 && <details className="sizet" open><summary><Ruler />Ölçü cədvəli<ChevronDown className="chev" /></summary>
            <table><thead><tr><th>Ölçü</th><th className="n">En, sm</th><th className="n">Uzunluq, sm</th></tr></thead><tbody>{measured.map((v) => <tr key={v.id} className={v.size === pick.size ? "on" : undefined}><td>{v.size === STANDARD ? "Bir ölçü" : v.size}</td><td className="n">{v.measurements.width ?? ""}</td><td className="n">{v.measurements.length ?? ""}</td></tr>)}</tbody></table>
            <p>Evdəki oxşar malını düz yerə qoy, enini və uzunluğunu ölç, cədvəllə tutuşdur.</p></details>}
        </Options>
        <div className="door"><DoorOpen /><div><b>Qapıda bax, bəyəndiyini ödə</b><p>Kuryer 10 dəqiqə gözləyir. Uyğun deyilsə qaytar, yalnız çatdırılma haqqını ödə.</p></div></div>
        <button className="btn yel" disabled={soldOut} onClick={() => { if (!chosen) return setMsg("size"); addToCart(chosen.id); setMsg("added"); }}><ShoppingCart />{soldOut ? "Stokda yoxdur" : "Səbətə at"}</button>
        {msg === "size" && <p className="err" role="alert">Əvvəlcə ölçü seç.</p>}
        {msg === "added" && <p className="okmsg" role="status"><Check />Səbətə əlavə olundu. <Link href="/cart">Səbətə keç</Link></p>}
        {facts.length > 0 && <div><span className="lb">Qısa məlumat</span><dl className="facts">{facts.map((x) => <div key={x.label}><dt>{x.label}</dt><dd>{x.value}</dd></div>)}</dl></div>}
        {p.description && <Description text={p.description} />}
        <Link className="stbox" href={storeHref(store)}><Avatar name={store.name} path={store.logo_path} size={44} /><span><b>{store.name}</b><small className="mut">Mağazanın bütün malları</small></span><ChevronRight /></Link>
      </div>
    </div>
  );
}
