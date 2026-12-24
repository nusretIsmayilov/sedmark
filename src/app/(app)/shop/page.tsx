import { Layers, Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { ActionForm } from "@/components/ActionForm";
import { Invites } from "@/components/Invites";
import { Avatar } from "@/components/Avatar";
import { mainImage } from "@/components/BundleCard";
import { type Entry, ShopList } from "@/components/ShopList";
import { bundleProblem, loadBundles } from "@/lib/bundles";
import { getMyStore, requireSeller } from "@/lib/auth";
import { STORE_STATUS } from "@/lib/format";
import { db } from "@/lib/supabase/server";
import type { Product } from "@/lib/types";
import { openStore } from "./actions";

export const metadata: Metadata = { title: "Mallarım" };

export default async function Page() {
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
  const [{ data, error }, sets] = await Promise.all([
    (await db()).from("products").select("id, name, price, status, product_images(path, sort), product_variants(stock)").eq("store_id", store.id).order("created_at", { ascending: false }),
    loadBundles({ store: store.id, all: true }),
  ]);
  if (error) throw new Error(error.message);
  const list: Entry[] = [
    ...sets.map((b) => ({ id: b.id, set: true, name: b.name, price: b.price, status: b.status, cover: b.image_path, images: b.products.map(mainImage), stock: b.products.every((p) => p.product_variants.some((v) => v.stock > 0)) ? 1 : 0, problem: bundleProblem(b) })),
    ...(data as unknown as Product[]).map((p) => ({ id: p.id, set: false, name: p.name, price: p.price, status: p.status, cover: null, images: [mainImage(p)], stock: p.product_variants.reduce((a, x) => a + x.stock, 0), problem: null })),
  ];
  return (
    <section className="wrap page">
      <div className="ah"><div className="who"><Avatar name={store.name} path={store.logo_path} size={56} /><div><h1>{store.name}</h1><p className="mut">{store.spot}. {!store.staff && `Komissiya ${store.commission_pct}%. `}<b className={`tagst ${store.status}`}>{STORE_STATUS[store.status]}</b></p></div></div><div className="acts"><Link className="btn yel" href="/shop/products/new"><Plus />Məhsul əlavə et</Link>{!store.staff && <Link className="btn ghost" href="/shop/sets/new"><Layers />Dəst yarat</Link>}</div></div>
      {store.status === "pending" && <p className="note">Mağazan hələ təsdiqlənməyib. Məhsul əlavə edə bilərsən, amma müştərilər onları təsdiqdən sonra görəcək.</p>}
      {store.status === "suspended" && <p className="note">Mağazan dayandırılıb, məhsulların saytda görünmür. Sedmark ilə əlaqə saxla.</p>}
      <ShopList list={list} owner={!store.staff} />
    </section>
  );
}
