import "server-only";
import { updateTag } from "next/cache";
import { CATALOG } from "./supabase/public";

/** Kataloqun statik səhifələrini təzələ. Server action-larda: mal, dəst, mağaza və ya stok dəyişəndə. */
export const refreshCatalog = () => updateTag(CATALOG);
