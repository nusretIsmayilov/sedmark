import "server-only";
import { cache } from "react";
import { idPart } from "./links";
import { storeCards } from "./stores";
import { publicDb } from "./supabase/public";
import type { Category, Product, StoreCard } from "./types";

export const PAGE = 24;
export type Query = { scope?: Category[]; store?: string; sale?: boolean; min?: number; max?: number; q?: string; sizes?: string[]; colors?: string[]; sort?: string; page?: number };

/** Satışda olan mallar. live: axtarış nəticəsi saxlanılmır, birbaşa bazadan gəlir. */
export async function listProducts({ scope, store, sale, min, max, q, sizes = [], colors = [], sort, page = 1 }: Query, live = false) {
  // Rəng, ölçü və stok eyni variantda uyğun gəlməlidir
  const match = sizes.length > 0 || colors.length > 0;
  let query = publicDb(live).from("products")
    .select(`id, store_id, name, price, old_price, product_images(path, sort), product_variants(color, color_hex, size, stock)${match ? ", match:product_variants!inner(size)" : ""}`)
    .eq("status", "active");
  if (scope?.length) query = query.in("category_id", scope.map((c) => c.id));
  if (store) query = query.eq("store_id", store);
  if (sale) query = query.not("old_price", "is", null);
  if (min) query = query.gte("price", min);
  if (max) query = query.lte("price", max);
  if (q) query = query.ilike("name", `%${q.replace(/[\\%_]/g, "\\$&")}%`);
  if (match) query = query.gt("match.stock", 0);
  if (sizes.length) query = query.in("match.size", sizes);
  // Rəngin adını satıcı yazır: "Qara", "qara", "Tünd göy". Sözün tamı axtarılır.
  if (colors.length) query = query.filter("match.color", "imatch", `\\m(${colors.join("|")})\\M`);
  query = sort === "lo" || sort === "hi" ? query.order("price", { ascending: sort === "lo" }) : query.order("created_at", { ascending: false });
  const { data, error } = await query.order("id").range((page - 1) * PAGE, page * PAGE);
  if (error) throw new Error(error.message);
  const rows = (data ?? []) as unknown as Product[], products = rows.slice(0, PAGE);
  return { products, more: rows.length > PAGE, stores: await storeCards(products.map((p) => p.store_id)) };
}
/** Eyni kateqoriyanın başqa malları, az olsa, üst kateqoriyadan tamamlanır. Stokda olmayan göstərilmir. */
export async function similarProducts(p: Product, cats: Category[], limit = 8) {
  const cat = cats.find((c) => c.id === p.category_id), found = new Map<string, Product>(), stores = new Map<string, StoreCard>();
  const add = async (scope: Category[]) => {
    const list = await listProducts({ scope });
    list.stores.forEach((s, id) => stores.set(id, s));
    for (const x of list.products) if (x.id !== p.id && stores.has(x.store_id) && found.size < limit && x.product_variants.some((v) => v.stock > 0)) found.set(x.id, x);
  };
  if (!cat) return { products: [], stores };
  await add([cat]);
  const top = cat.parent_id ?? cat.id, wide = cats.filter((c) => c.id !== cat.id && (c.id === top || c.parent_id === top));
  if (found.size < 4 && wide.length) await add(wide);
  return { products: [...found.values()], stores };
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
