import { redirect, permanentRedirect } from "next/navigation";
import { publicDb } from "@/lib/supabase/public";
import { bundleHref } from "@/lib/links";

/** Köhnə linklər (/set/uuid) yeni ünvana. */
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { data } = /^[0-9a-f-]{36}$/i.test(id) ? await publicDb().from("bundles").select("id, name").eq("id", id).maybeSingle() : { data: null };
  if (data) permanentRedirect(bundleHref(data));
  redirect("/");
}
