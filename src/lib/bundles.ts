import "server-only";
import { publicDb } from "./supabase/public";
import { db } from "./supabase/server";
import type { Bundle } from "./types";

const FIELDS = "id, store_id, name, description, price, status, image_path, bundle_items(sort, products(id, store_id, name, price, old_price, status, product_images(id, path, color, sort), product_variants(id, color, color_hex, size, stock, measurements)))";
type Row = Omit<Bundle, "products"> & { bundle_items: { sort: number; products: Bundle["products"][number] | null }[] };
type Filter = { id?: string; ids?: string[]; store?: string; q?: string; all?: boolean; live?: boolean; range?: [string, string]; limit?: number };

/** Dəstlər. live: saxlanılmış cavab yox, bazadakı an. all: satıcının öz siyahısı (qaralama və arxiv də). Qalan hallarda yalnız müştərinin ala biləcəyi dəstlər. */
export async function loadBundles({ id, ids, store, q, all, live, range, limit = 60 }: Filter): Promise<Bundle[]> {
  if (ids && !ids.length) return [];
  let query = (all ? await db() : publicDb(live)).from("bundles").select(FIELDS).order("created_at", { ascending: false }).limit(limit);
  if (id) query = query.eq("id", id);
  if (range) query = query.gte("id", range[0]).lte("id", range[1]);
  if (ids) query = query.in("id", ids);
  if (store) query = query.eq("store_id", store);
  if (q) query = query.ilike("name", `%${q.replace(/[\\%_]/g, "\\$&")}%`);
  if (!all) query = query.eq("status", "active");
  const { data, error } = await query;
  if (error) throw new Error(error.message);
  const list = (data as unknown as Row[]).map(({ bundle_items, ...b }) => ({ ...b, products: [...bundle_items].sort((x, y) => x.sort - y.sort).flatMap((i) => (i.products ? [i.products] : [])) }));
  return all ? list : list.filter((b) => !bundleProblem(b));
}
export const listPrice = (b: Bundle) => b.products.reduce((a, p) => a + p.price, 0);
/** Dəst niyə müştəriyə görünmür. */
export function bundleProblem(b: Bundle): string | null {
  if (b.products.length < 2) return "dəstdə 2 mal qalmayıb";
  const off = b.products.find((p) => p.status !== "active");
  if (off) return `“${off.name}” satışda deyil`;
  if (listPrice(b) <= b.price) return "malların qiyməti dəyişib, endirim qalmayıb";
  return null;
}
export async function bundlesWith(product: string) {
  const { data } = await publicDb().from("bundle_items").select("bundle_id").eq("product_id", product).limit(8);
  return loadBundles({ ids: (data ?? []).map((x) => x.bundle_id as string) });
}
