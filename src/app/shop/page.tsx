/* eslint-disable @next/next/no-img-element */
import { Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { ActionForm } from "@/components/ActionForm";
import { Invites } from "@/components/Invites";
import { Avatar } from "@/components/Avatar";
import { getMyStore, requireSeller } from "@/lib/auth";
import { imageUrl, money, PRODUCT_STATUS, STORE_STATUS } from "@/lib/format";
import { db } from "@/lib/supabase/server";
import type { Product, ProductStatus } from "@/lib/types";
import { openStore, setProductStatus } from "./actions";

export const metadata: Metadata = { title: "Mallarım" };

export default async function Page({ searchParams }: { searchParams: Promise<{ v?: string }> }) {
  const user = await requireSeller("/shop"), store = await getMyStore(user.id);
  if (!store) return (
    <section className="wrap page narrow">
      <Invites /><h1>Mağazanı aç</h1><p className="mut">Admin təsdiqləyəndən sonra malların saytda görünəcək. Məhsulları indidən əlavə edə bilərsən.</p>
      <ActionForm action={openStore} submit="Mağaza aç" className="form box">
        <label>Mağazanın adı<input name="name" minLength={2} maxLength={80} required /></label>
        <label>Sədərəkdə yeri<input name="spot" placeholder="A blok, 14" maxLength={80} required /></label>
        <label>Telefon<input name="phone" type="tel" defaultValue={user.phone ?? ""} required /></label>
      </ActionForm>
    </section>
  );
  const { data, error } = await (await db()).from("products").select("id, name, price, status, product_images(path, sort), product_variants(stock)").eq("store_id", store.id).order("created_at", { ascending: false });
  if (error) throw new Error(error.message);
  const all = data as unknown as Product[], v = (await searchParams).v;
  const tab = v && v in PRODUCT_STATUS ? (v as ProductStatus) : null, list = tab ? all.filter((p) => p.status === tab) : all;
  return (
    <section className="wrap page">
      <div className="ah"><div className="who"><Avatar name={store.name} path={store.logo_path} size={56} /><div><h1>{store.name}</h1><p className="mut">{store.spot}. {!store.staff && `Komissiya ${store.commission_pct}%. `}<b className={`tagst ${store.status}`}>{STORE_STATUS[store.status]}</b></p></div></div><Link className="btn yel" href="/shop/products/new"><Plus />Məhsul əlavə et</Link></div>
      {store.status === "pending" && <p className="note">Mağazan hələ təsdiqlənməyib. Məhsul əlavə edə bilərsən, amma müştərilər onları təsdiqdən sonra görəcək.</p>}
      {store.status === "suspended" && <p className="note">Mağazan dayandırılıb, məhsulların saytda görünmür. Sedmark ilə əlaqə saxla.</p>}
      <nav className="tabs" aria-label="Vəziyyət"><Link className="chip" aria-current={!tab} href="/shop">Hamısı {all.length}</Link>{(Object.keys(PRODUCT_STATUS) as ProductStatus[]).map((k) => <Link key={k} className="chip" aria-current={tab === k} href={`/shop?v=${k}`}><i className={`dot ${k}`} />{PRODUCT_STATUS[k]} {all.filter((p) => p.status === k).length}</Link>)}</nav>
      {!list.length && <div className="empty"><p>{all.length ? "Bu bölmədə məhsul yoxdur." : "Hələ məhsulun yoxdur."}</p><Link className="btn" href="/shop/products/new">Məhsul əlavə et</Link></div>}
      <div className="plist">{list.map((p) => {
        const img = [...p.product_images].sort((a, b) => a.sort - b.sort)[0], stock = p.product_variants.reduce((a, x) => a + x.stock, 0), on = p.status === "active";
        return (
          <div className="prow" key={p.id}>
            <Link href={`/shop/products/${p.id}`} className="th" style={{ width: 72, height: 72 }}>{img && <img src={imageUrl(img.path)} alt="" loading="lazy" />}</Link>
            <Link href={`/shop/products/${p.id}`} className="pi"><b>{p.name}</b><span>{money(p.price)}</span><small><i className={`dot ${p.status}`} />{PRODUCT_STATUS[p.status]}, {stock ? `stok ${stock}` : <span className="err">stok bitib</span>}</small></Link>
            <ActionForm className="inl" ghost action={setProductStatus.bind(null, p.id, on ? "archived" : "active")} submit={on ? "Arxivə at" : "Satışa çıxar"} />
          </div>);
      })}</div>
    </section>
  );
}
