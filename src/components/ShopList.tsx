"use client";
/* eslint-disable @next/next/no-img-element */
import { Search } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { setProductStatus } from "@/app/(app)/shop/actions";
import { setBundleStatus } from "@/app/(app)/shop/sets/actions";
import { imageUrl, money, PRODUCT_STATUS } from "@/lib/format";
import type { ProductStatus } from "@/lib/types";
import { ActionForm } from "./ActionForm";
import { Collage } from "./BundleCard";

export type Entry = { id: string; set: boolean; name: string; price: number; status: ProductStatus; images: (string | null)[]; cover: string | null; stock: number; problem: string | null };
const low = (s: string) => s.toLocaleLowerCase("az");

/** Satıcının öz malları: yazdıqca süzülür, başqa mağazaların malı heç vaxt gəlmir. */
export function ShopList({ list, owner }: { list: Entry[]; owner: boolean }) {
  const [q, setQ] = useState(""), [tab, setTab] = useState<ProductStatus | "set" | null>(null);
  const found = list.filter((e) => low(e.name).includes(low(q.trim())));
  const inTab = (e: Entry, t: typeof tab) => !t || (t === "set" ? e.set : e.status === t);
  const chip = (t: typeof tab, label: React.ReactNode) => <button type="button" key={String(t)} className="chip" aria-current={tab === t} onClick={() => setTab(t)}>{label} {found.filter((e) => inTab(e, t)).length}</button>;
  const shown = found.filter((e) => inTab(e, tab));
  return (
    <>
      <form className="find shopfind" role="search" onSubmit={(e) => e.preventDefault()}><Search /><input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Öz mallarında axtar" aria-label="Öz mallarında axtar" /></form>
      <div className="tabs" role="group" aria-label="Vəziyyət">{chip(null, "Hamısı")}{(Object.keys(PRODUCT_STATUS) as ProductStatus[]).map((k) => chip(k, <><i className={`dot ${k}`} />{PRODUCT_STATUS[k]}</>))}{list.some((e) => e.set) && chip("set", "Dəstlər")}</div>
      {!shown.length && <div className="empty"><p>{!list.length ? "Hələ məhsulun yoxdur." : q ? `“${q}” adlı malın yoxdur.` : "Bu bölmədə məhsul yoxdur."}</p>{!list.length && <Link className="btn" href="/shop/products/new">Məhsul əlavə et</Link>}</div>}
      <div className="plist">{shown.map((e) => {
        const on = e.status === "active", edit = !e.set || owner, href = `/shop/${e.set ? "sets" : "products"}/${e.id}`;
        const pic = e.set ? <Collage cover={e.cover} images={e.images} /> : e.images[0] && <img src={imageUrl(e.images[0])} alt="" loading="lazy" />;
        const info = <><b>{e.name}</b><span>{money(e.price)}{e.set && <span className="settag">Dəst</span>}</span><small><i className={`dot ${e.status}`} />{PRODUCT_STATUS[e.status]}, {e.stock ? e.set ? "stokda var" : `stok ${e.stock}` : <span className="err">stok bitib</span>}</small>{on && e.problem && <small className="err">Görünmür: {e.problem}</small>}</>;
        return (
          <div className="prow" key={e.id}>
            {edit ? <><Link href={href} className="th" style={{ width: 72, height: 72 }} aria-label={e.name}>{pic}</Link><Link href={href} className="pi">{info}</Link></> : <><span className="th" style={{ width: 72, height: 72 }}>{pic}</span><span className="pi">{info}</span></>}
            {edit && <ActionForm className="inl" ghost action={(e.set ? setBundleStatus : setProductStatus).bind(null, e.id, on ? "archived" : "active")} submit={on ? "Arxivə at" : "Satışa çıxar"} />}
          </div>);
      })}</div>
    </>
  );
}
