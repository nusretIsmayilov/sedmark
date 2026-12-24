import type { Metadata } from "next";
import Link from "next/link";
import { BundleEditor } from "@/components/BundleEditor";
import { requireOwner } from "@/lib/auth";
import { storeGoods } from "../goods";

export const metadata: Metadata = { title: "Yeni dəst" };

export default async function Page() {
  const store = await requireOwner("/shop/sets/new"), goods = await storeGoods(store.id);
  return <section className="wrap page"><h1>Yeni dəst</h1><p className="mut">Bir-birinə uyğun 2–5 malı birlikdə, daha ucuz qiymətə sat.</p>
    {goods.length < 2 ? <div className="empty"><p>Dəst üçün satışda ən azı 2 malın olmalıdır.</p><Link className="btn" href="/shop/products/new">Məhsul əlavə et</Link></div> : <BundleEditor storeId={store.id} goods={goods} />}</section>;
}
