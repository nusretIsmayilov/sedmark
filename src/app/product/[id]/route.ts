import { redirect, permanentRedirect } from "next/navigation";
import { publicDb } from "@/lib/supabase/public";
import { productHref } from "@/lib/links";

/** Köhnə linklər (/product/uuid) yeni ünvana. */
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { data } = /^[0-9a-f-]{36}$/i.test(id) ? await publicDb().from("products").select("id, name").eq("id", id).maybeSingle() : { data: null };
  if (data) permanentRedirect(productHref(data));
  redirect("/");
}
