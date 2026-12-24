import "server-only";
import { cache } from "react";
import { publicDb } from "./supabase/public";
import type { Category } from "./types";

export const getCategories = cache(async () => {
  const { data, error } = await publicDb().from("categories").select("id, name, parent_id, size_type").order("sort");
  if (error) throw new Error(error.message);
  return data as Category[];
});
