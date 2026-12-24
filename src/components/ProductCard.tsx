/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { imageUrl, money, STANDARD, thumbPath } from "@/lib/format";
import { productHref } from "@/lib/links";
import { bySize } from "@/lib/sizes";
import type { Product, StoreCard } from "@/lib/types";
import { Avatar } from "./Avatar";

export function ProductCard({ p, store, eager }: { p: Product; store?: StoreCard; eager?: boolean }) {
  const img = [...p.product_images].sort((a, b) => a.sort - b.sort)[0];
  const stock = p.product_variants.some((v) => v.stock > 0);
  const colors = [...new Map(p.product_variants.filter((v) => v.color !== STANDARD).map((v) => [v.color, v.color_hex]))];
  const sizes = [...new Set(p.product_variants.filter((v) => v.stock > 0).map((v) => v.size))].filter((x) => x !== STANDARD).sort(bySize);
  return (
    <Link className="card" href={productHref(p)}>
      <span className="ph" data-tilt>{img ? <img src={imageUrl(thumbPath(img.path))} alt={p.name} width={400} height={500} loading={eager ? "eager" : "lazy"} decoding="async" /> : <span className="mut">Şəkil yoxdur</span>}
        {!stock ? <span className="badge off">Stokda yoxdur</span> : p.old_price && <span className="badge">−{Math.round((1 - p.price / p.old_price) * 100)}%</span>}</span>
      <span className="nm">{p.name}</span>
      <span className="pr">{money(p.price)}{p.old_price && <s>{money(p.old_price)}</s>}</span>
      <small>{sizes.length > 6 ? `${sizes[0]} – ${sizes.at(-1)}` : sizes.join(" · ")}{colors.length > 1 && <span className="dots">{colors.slice(0, 5).map(([n, hex]) => <i key={n} title={n} style={{ background: hex }} />)}</span>}</small>
      {store && <span className="st"><Avatar name={store.name} path={store.logo_path} size={22} />{store.name}</span>}
    </Link>
  );
}
