import "server-only";
import { mainImage } from "@/components/BundleCard";
import type { Good } from "@/components/BundleEditor";
import { db } from "@/lib/supabase/server";

/** Dəstə salına bilən mallar: satışda olanlar və artıq dəstdə olanlar. */
export async function storeGoods(store: string, inside: string[] = []): Promise<Good[]> {
  const { data, error } = await (await db()).from("products").select("id, name, price, status, product_images(path, sort)").eq("store_id", store).order("created_at", { ascending: false });
  if (error) throw new Error(error.message);
  return data.filter((p) => p.status === "active" || inside.includes(p.id)).map((p) => ({ id: p.id, name: p.name, price: p.price, active: p.status === "active", image: mainImage(p) }));
}
