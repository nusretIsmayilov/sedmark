"use server";
import { revalidatePath } from "next/cache";
import { requireOwner } from "@/lib/auth";
import { errorText } from "@/lib/format";
import { refreshCatalog } from "@/lib/refresh";
import { db } from "@/lib/supabase/server";
import type { ProductStatus, State } from "@/lib/types";

export type BundleInput = { id: string | null; name: string; description: string; price: number; status: ProductStatus; image_path: string | null; products: string[] };

// Mağaza sahibliyini, malların sayını və qiyməti baza da yoxlayır.
export async function saveBundle(b: BundleInput): Promise<{ error: string } | { id: string }> {
  await requireOwner("/shop");
  if (b.name.trim().length < 2) return { error: "Dəstin adını yaz." };
  const { data, error } = await (await db()).rpc("save_bundle", { p_id: b.id, p_name: b.name, p_description: b.description, p_price: b.price, p_status: b.status, p_image: b.image_path, p_products: b.products });
  if (error) return { error: errorText(error.message) };
  revalidatePath("/shop", "layout");
  refreshCatalog();
  return { id: data as string };
}
export async function setBundleStatus(id: string, status: ProductStatus, _: State): Promise<State> {
  await requireOwner("/shop");
  const { error } = await (await db()).rpc("set_bundle_status", { p_id: id, p_status: status });
  if (error) return { error: errorText(error.message) };
  revalidatePath("/shop", "layout");
  refreshCatalog();
  return null;
}
