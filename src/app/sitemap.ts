import type { MetadataRoute } from "next";
import { mainImage } from "@/components/BundleCard";
import { loadBundles } from "@/lib/bundles";
import { getCategories } from "@/lib/categories";
import { imageUrl } from "@/lib/format";
import { bundleHref, categoryHref, productHref, storeHref } from "@/lib/links";
import { SITE } from "@/lib/site";
import { publicDb } from "@/lib/supabase/public";
import type { StoreCard } from "@/lib/types";

type Row = { id: string; name: string; store_id: string; category_id: number; old_price: number | null; product_images: { path: string; sort: number }[] };
const STEP = 1000;

/** Yalnız içində mal olan səhifələr. Mal dəyişəndə özü təzələnir. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const rows: Row[] = [];
  for (let from = 0; from < 40_000; from += STEP) {
    const { data, error } = await publicDb().from("products").select("id, name, store_id, category_id, old_price, product_images(path, sort)").eq("status", "active").order("id").range(from, from + STEP - 1);
    if (error) throw new Error(error.message);
    rows.push(...(data as unknown as Row[]));
    if (data.length < STEP) break;
  }
  const [cats, sets, cards] = await Promise.all([getCategories(), loadBundles({ limit: 1000 }), publicDb().from("store_cards").select("id, name, logo_path")]);
  if (cards.error) throw new Error(cards.error.message);
  const used = new Set(rows.map((r) => r.category_id)), open = new Set(rows.map((r) => r.store_id));
  cats.forEach((c) => { if (used.has(c.id) && c.parent_id) used.add(c.parent_id); });
  const url = (path: string, images?: string[]) => ({ url: SITE + path, ...(images?.length ? { images } : {}) });
  return [
    url("/"), ...(rows.some((r) => r.old_price) ? [url("/endirim")] : []), ...(sets.length ? [url("/destler")] : []),
    ...cats.filter((c) => used.has(c.id)).map((c) => url(categoryHref(c, cats))),
    ...(cards.data as StoreCard[]).filter((s) => open.has(s.id)).map((s) => url(storeHref(s))),
    ...sets.map((b) => url(bundleHref(b))),
    ...rows.map((p) => url(productHref(p), [mainImage(p)].flatMap((x) => (x ? [imageUrl(x)] : [])))),
  ];
}
