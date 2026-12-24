/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { bundleHref } from "@/lib/links";
import { imageUrl, money, thumbPath } from "@/lib/format";
import type { Bundle, StoreCard } from "@/lib/types";
import { Avatar } from "./Avatar";

export const mainImage = (p: { product_images: { path: string; sort: number }[] }) => [...p.product_images].sort((a, b) => a.sort - b.sort)[0]?.path ?? null;
/** Dəstin öz şəkli, yoxdursa mallarının kollajı. */
export function Collage({ cover, images }: { cover: string | null; images: (string | null)[] }) {
  if (cover) return <img src={imageUrl(cover)} alt="" loading="lazy" />;
  const list = images.slice(0, 4);
  return <span className={`coll n${list.length}`}>{list.map((x, i) => <span key={i}>{x && <img src={imageUrl(thumbPath(x))} alt="" loading="lazy" />}</span>)}</span>;
}
export function BundleCard({ b, store }: { b: Bundle; store?: StoreCard }) {
  const full = b.products.reduce((a, p) => a + p.price, 0), stock = b.products.every((p) => p.product_variants.some((v) => v.stock > 0));
  return (
    <Link className="card" href={bundleHref(b)}>
      <span className="ph" data-tilt><Collage cover={b.image_path} images={b.products.map(mainImage)} />
        <span className={stock ? "badge" : "badge off"}>{stock ? `Dəst −${Math.round((1 - b.price / full) * 100)}%` : "Stokda yoxdur"}</span></span>
      <span className="nm">{b.name}</span>
      <span className="pr">{money(b.price)}<s>{money(full)}</s></span>
      <small>{b.products.length} mal birlikdə</small>
      {store && <span className="st"><Avatar name={store.name} path={store.logo_path} size={22} />{store.name}</span>}
    </Link>
  );
}
