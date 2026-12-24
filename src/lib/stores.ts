import "server-only";
import { publicDb } from "./supabase/public";
import type { StoreCard } from "./types";

export async function storeCards(ids: string[]): Promise<Map<string, StoreCard>> {
  if (!ids.length) return new Map();
  const { data, error } = await publicDb().from("store_cards").select("id, name, logo_path").in("id", [...new Set(ids)].sort());
  if (error) throw new Error(error.message);
  return new Map((data as StoreCard[]).map((s) => [s.id, s]));
}
