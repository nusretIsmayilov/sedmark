/* eslint-disable @next/next/no-img-element */
import type { Metadata } from "next";
import Link from "next/link";
import { ActionForm } from "@/components/ActionForm";
import { getMyStore, requireUser } from "@/lib/auth";
import { dateTime, imageUrl, ITEM_STATUS, money, PRODUCT_STATUS, STORE_STATUS } from "@/lib/format";
import { db } from "@/lib/supabase/server";
import type { OrderItem, Product } from "@/lib/types";
import { confirmItem, openStore } from "./actions";

export const metadata: Metadata = { title: "Mağazam" };

export default async function Page() {
  const user = await requireUser("/shop");
  const store = await getMyStore(user.id);
  if (!store) return (
    <section className="band narrow">
      <h1>Mağaza aç</h1><p className="mut">Admin təsdiqləyəndən sonra malların saytda görünəcək. Məhsulları indidən əlavə edə bilərsən.</p>
      <ActionForm action={openStore} submit="Mağaza aç">
        <label>Mağazanın adı<input name="name" minLength={2} maxLength={80} required /></label>
        <label>Sədərəkdə yeri<input name="spot" placeholder="A blok, 14" maxLength={80} required /></label>
        <label>Telefon<input name="phone" type="tel" defaultValue={user.phone ?? ""} required /></label>
      </ActionForm>
    </section>
  );
  const supabase = await db();
  const [products, items] = await Promise.all([
    supabase.from("products").select("id, name, price, status, product_images(path, sort), product_variants(stock)").eq("store_id", store.id).order("created_at", { ascending: false }),
    supabase.from("order_items").select("id, product_name, color, size, unit_price, qty, status, created_at").eq("store_id", store.id).order("created_at", { ascending: false }).limit(50),
  ]);
  if (products.error || items.error) throw new Error((products.error ?? items.error)!.message);
  const orders = items.data as (OrderItem & { created_at: string })[];
  const waiting = orders.filter((i) => i.status === "pending"), done = orders.filter((i) => i.status !== "pending");
  const line = (i: OrderItem) => `${i.product_name}, ${i.color}, ${i.size} × ${i.qty}`;
  return (
    <section className="band"><div className="wrap">
      <div className="ah"><div><h1>{store.name}</h1><p className="mut">{store.spot}. Komissiya {store.commission_pct}%. <b className={`tagst ${store.status}`}>{STORE_STATUS[store.status]}</b></p></div><Link className="btn" href="/shop/products/new">Məhsul əlavə et</Link></div>
      {store.status === "pending" && <p className="note">Mağazan hələ təsdiqlənməyib. Məhsul əlavə edə bilərsən, amma müştərilər onları təsdiqdən sonra görəcək.</p>}
      {store.status === "suspended" && <p className="note">Mağazan dayandırılıb, məhsulların saytda görünmür. Sedmark ilə əlaqə saxla.</p>}
      <h2>Təsdiq gözləyən sifarişlər: {waiting.length}</h2>
      {waiting.map((i) => (
        <div className="ocard row" key={i.id}><div><b>{line(i)}</b><div className="mut">{dateTime(i.created_at)}, {money(i.unit_price * i.qty)}</div></div>
          <div className="acts"><ActionForm className="inl" action={confirmItem.bind(null, i.id, true)} submit="Mal var" /><ActionForm className="inl" ghost action={confirmItem.bind(null, i.id, false)} submit="Mal yoxdur" /></div></div>))}
      <h2>Məhsullar: {products.data.length}</h2>
      {(products.data as unknown as Product[]).map((p) => {
        const img = [...p.product_images].sort((a, b) => a.sort - b.sort)[0];
        return <Link className="prow" key={p.id} href={`/shop/products/${p.id}`}><span className="ph sq">{img && <img src={imageUrl(img.path)} alt="" loading="lazy" />}</span><span><b>{p.name}</b><br /><span className="mut">{PRODUCT_STATUS[p.status]}, stok {p.product_variants.reduce((a, v) => a + v.stock, 0)}</span></span><b className="nw">{money(p.price)}</b></Link>;
      })}
      {done.length > 0 && <><h2>Son sifarişlər</h2>{done.map((i) => <div className="ln" key={i.id}><span>{line(i)}</span><span className="mut nw">{ITEM_STATUS[i.status]}, {dateTime(i.created_at)}</span></div>)}</>}
    </div></section>
  );
}
