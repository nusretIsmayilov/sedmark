import "server-only";
import { cache } from "react";
import { idPart } from "./links";
import { storeCards } from "./stores";
import { publicDb } from "./supabase/public";
import type { Category, Product, StoreCard } from "./types";

export const PAGE = 24;
export type Query = { scope?: Category[]; store?: string; sale?: boolean; max?: number; q?: string; size?: string; sort?: string; page?: number };

/** Satışda olan mallar. live: axtarış nəticəsi saxlanılmır, birbaşa bazadan gəlir. */
export async function listProducts({ scope, store, sale, max, q, size, sort, page = 1 }: Query, live = false) {
  let query = publicDb(live).from("products")
    .select(`id, store_id, name, price, old_price, product_images(path, sort), product_variants(color, color_hex, size, stock)${size ? ", match:product_variants!inner(size)" : ""}`)
    .eq("status", "active");
  if (scope?.length) query = query.in("category_id", scope.map((c) => c.id));
  if (store) query = query.eq("store_id", store);
  if (sale) query = query.not("old_price", "is", null);
  if (max) query = query.lte("price", max);
  if (q) query = query.ilike("name", `%${q.replace(/[\\%_]/g, "\\$&")}%`);
  if (size) query = query.eq("match.size", size).gt("match.stock", 0);
  query = sort === "lo" || sort === "hi" ? query.order("price", { ascending: sort === "lo" }) : query.order("created_at", { ascending: false });
  const { data, error } = await query.order("id").range((page - 1) * PAGE, page * PAGE);
  if (error) throw new Error(error.message);
  const rows = (data ?? []) as unknown as Product[], products = rows.slice(0, PAGE);
  return { products, more: rows.length > PAGE, stores: await storeCards(products.map((p) => p.store_id)) };
}
/** Linkdəki 8 simvolluq id parçası ilə tapır (uuid aralığı, indeksdən istifadə edir). */
export function idRange(slug: string): [string, string] | null {
  const p = idPart(slug);
  return p ? [`${p}-0000-0000-0000-000000000000`, `${p}-ffff-ffff-ffff-ffffffffffff`] : null;
}
export const findProduct = cache(async (slug: string) => {
  const r = idRange(slug);
  if (!r) return null;
  const { data, error } = await publicDb().from("products").select("*, product_variants(*), product_images(*)").eq("status", "active").gte("id", r[0]).lte("id", r[1]).limit(1);
  if (error) throw new Error(error.message);
  return (data[0] ?? null) as Product | null;
});
export const findStore = cache(async (slug: string) => {
  const r = idRange(slug);
  if (!r) return null;
  const { data, error } = await publicDb().from("store_cards").select("id, name, logo_path").gte("id", r[0]).lte("id", r[1]).limit(1);
  if (error) throw new Error(error.message);
  return (data[0] ?? null) as StoreCard | null;
});
