"use server";
import { revalidatePath } from "next/cache";
import { getMyStore, requireSeller } from "@/lib/auth";
import { cleanFacts, type Facts } from "@/lib/facts";
import { errorText, STANDARD, thumbPath } from "@/lib/format";
import { readReason, SOLD_OUT } from "@/lib/reason";
import { refreshCatalog } from "@/lib/refresh";
import { db } from "@/lib/supabase/server";
import type { ProductStatus, State } from "@/lib/types";

const text = (f: FormData, k: string, max = 200) => String(f.get(k) ?? "").trim().slice(0, max);

export async function openStore(_: State, f: FormData): Promise<State> {
  const user = await requireSeller("/shop");
  if (await getMyStore(user.id)) return { error: "Sənin artıq mağazan var." };
  const name = text(f, "name", 80), spot = text(f, "spot", 80), phone = text(f, "phone", 30);
  if (name.length < 2 || !spot || phone.replace(/\D/g, "").length < 9) return { error: "Ad, yer və telefonu tam yaz." };
  const { error } = await (await db()).from("stores").insert({ owner_id: user.id, name, spot, phone });
  if (error) return { error: errorText(error.message) };
  revalidatePath("/shop");
  refreshCatalog();
  return { ok: "Mağaza yaradıldı." };
}

export type ProductInput = {
  id: string | null; name: string; description: string; category_id: number; price: number; old_price: number | null; status: ProductStatus; facts: Facts;
  variants: { id: string | null; color: string; color_hex: string; size: string; stock: number; base_stock: number; width: number | null; length: number | null }[];
  images: { path: string; color: string | null }[];
};

export async function saveProduct(input: ProductInput): Promise<{ error: string } | { id: string }> {
  const user = await requireSeller("/shop");
  const store = await getMyStore(user.id);
  if (!store) return { error: "Əvvəlcə mağaza aç." };
  input = { ...input, variants: input.variants.map((v) => ({ ...v, color: v.color.trim() || STANDARD })) };
  const name = input.name.trim();
  if (name.length < 2 || !(input.price > 0) || !input.category_id) return { error: "Ad, kateqoriya və qiyməti yaz." };
  if (input.old_price !== null && !(input.old_price > input.price)) return { error: "Köhnə qiymət yeni qiymətdən böyük olmalıdır." };
  if (!input.variants.length || input.variants.length > 200) return { error: "Ən azı bir ölçü seç. Malın ölçüsü yoxdursa, Standart seç." };
  if (input.variants.some((v) => !v.color.trim() || !v.size.trim() || !Number.isInteger(v.stock) || v.stock < 0)) return { error: "Hər sətirdə rəng, ölçü və stok olmalıdır." };
  const keys = input.variants.map((v) => `${v.color.trim()}|${v.size.trim()}`);
  if (new Set(keys).size !== keys.length) return { error: "Eyni rəng və ölçü iki dəfə yazılıb." };
  if (input.status === "active" && !input.images.length) return { error: "Satışa çıxarmaq üçün ən azı bir şəkil əlavə et." };
  if (input.images.length > 10 || input.images.some((i) => !i.path.startsWith(`${store.id}/`))) return { error: "Şəkillər düzgün deyil (ən çoxu 10)." };

  const supabase = await db();
  const info = { name, description: input.description.trim().slice(0, 2000), category_id: input.category_id, facts: cleanFacts(input.facts) };
  // Satıcı mövcud malın qiymətini dəyişə bilməz (bazada da yoxlanır)
  const fields = { ...info, price: input.price, old_price: input.old_price };
  let id = input.id;
  if (id) {
    const { data, error } = await supabase.from("products").update(store.staff ? info : fields).eq("id", id).eq("store_id", store.id).select("id");
    if (error) return { error: errorText(error.message) };
    if (!data.length) return { error: "Məhsul tapılmadı." };
  } else {
    // Əvvəl qaralama: yarımçıq qalsa, müştəri görməsin
    const { data, error } = await supabase.from("products").insert({ ...fields, store_id: store.id, status: "draft" }).select("id").single();
    if (error) return { error: errorText(error.message) };
    id = data.id as string;
  }
  const fail = async (message: string, custom = false) => {
    // Yeni məhsul alınmadısa, sil ki, təkrar cəhddə ikinci nüsxə yaranmasın
    if (!input.id) await supabase.from("products").delete().eq("id", id!);
    return { error: custom ? message : errorText(message) };
  };

  const keep = input.variants.flatMap((v) => (v.id ? [v.id] : []));
  if (input.id) {
    let del = supabase.from("product_variants").delete().eq("product_id", id);
    if (keep.length) del = del.not("id", "in", `(${keep.join(",")})`);
    const { error } = await del;
    if (error) return fail(error.message);
  }
  for (const v of input.variants.filter((x) => x.id)) {
    const row = { color: v.color.trim(), color_hex: v.color_hex, size: v.size.trim(), measurements: measurements(v) };
    // Stok yalnız satıcı dəyişəndə yazılır, və yalnız bu arada sifariş gəlməyibsə
    const changed = v.stock !== v.base_stock;
    let q = supabase.from("product_variants").update(changed ? { ...row, stock: v.stock } : row).eq("id", v.id!).eq("product_id", id);
    if (changed) q = q.eq("stock", v.base_stock);
    const { data, error } = await q.select("id");
    if (error) return fail(error.message);
    if (!data.length) return fail(`${v.color}, ${v.size}: stok bu arada dəyişib. Səhifəni yenilə.`, true);
  }
  const fresh = input.variants.filter((v) => !v.id).map((v) => ({ product_id: id, color: v.color.trim(), color_hex: v.color_hex, size: v.size.trim(), stock: v.stock, measurements: measurements(v) }));
  if (fresh.length) {
    const { error } = await supabase.from("product_variants").insert(fresh);
    if (error) return fail(error.message);
  }

  const { data: old, error: readError } = await supabase.from("product_images").select("id, path").eq("product_id", id);
  if (readError) return fail(readError.message);
  if (input.images.length) {
    const { error } = await supabase.from("product_images").insert(input.images.map((i, sort) => ({ product_id: id, path: i.path, color: i.color, sort })));
    if (error) return fail(error.message);
  }
  if (old.length) {
    const { error } = await supabase.from("product_images").delete().in("id", old.map((o) => o.id));
    if (error) return fail(error.message);
    const gone = old.map((o) => o.path as string).filter((p) => !input.images.some((i) => i.path === p));
    // Sifarişlərdə göstərilən şəkil saxlanılır
    const { data: used } = gone.length ? await supabase.from("order_items").select("image_path").in("image_path", gone) : { data: [] };
    const free = gone.filter((p) => !used?.some((u) => u.image_path === p));
    if (free.length) await supabase.storage.from("product-images").remove([...new Set(free.flatMap((p) => [p, thumbPath(p)]))]);
  }
  const { error } = await supabase.from("products").update({ status: input.status }).eq("id", id);
  if (error) return fail(error.message);
  revalidatePath("/shop");
  refreshCatalog();
  return { id };
}
const measurements = (v: { width: number | null; length: number | null }) => ({ ...(v.width ? { width: v.width } : {}), ...(v.length ? { length: v.length } : {}) });

function refresh() {
  revalidatePath("/shop", "layout");
  refreshCatalog();
  revalidatePath("/admin", "layout");
}
export async function confirmItem(id: string, _: State): Promise<State> {
  const { error } = await (await db()).rpc("confirm_item", { p_item: id, p_available: true });
  if (error) return { error: errorText(error.message) };
  refresh();
  return null;
}
export async function cancelItem(id: string, _: State, f: FormData): Promise<State> {
  const { error } = await (await db()).rpc("store_cancel_item", { p_item: id, p_reason: readReason(f), p_sold_out: f.get("reason") === SOLD_OUT });
  if (error) return { error: errorText(error.message) };
  refresh();
  return null;
}
/** Siyahıdan bir kliklə satışa çıxarmaq və ya arxivə atmaq. */
export async function setProductStatus(id: string, status: ProductStatus, _: State): Promise<State> {
  const store = await getMyStore((await requireSeller("/shop")).id), supabase = await db();
  if (!store) return { error: "Əvvəlcə mağaza aç." };
  if (status === "active") {
    const { count } = await supabase.from("product_images").select("id", { count: "exact", head: true }).eq("product_id", id);
    if (!count) return { error: "Əvvəlcə şəkil əlavə et." };
  }
  const { error } = await supabase.from("products").update({ status }).eq("id", id).eq("store_id", store.id);
  if (error) return { error: errorText(error.message) };
  refresh();
  return null;
}
export async function saveStore(_: State, f: FormData): Promise<State> {
  const store = await getMyStore((await requireSeller("/profile")).id);
  if (store?.staff) return { error: errorText("OWNER_ONLY") };
  if (!store) return { error: "Əvvəlcə mağaza aç." };
  const name = text(f, "name", 80), spot = text(f, "spot", 80), phone = text(f, "phone", 30), logo_path = text(f, "logo_path") || null;
  if (name.length < 2 || !spot || phone.replace(/\D/g, "").length < 9) return { error: "Ad, yer və telefonu tam yaz." };
  if (logo_path && !logo_path.startsWith(`${store.id}/`)) return { error: "Şəkil düzgün deyil." };
  const supabase = await db();
  const { error } = await supabase.from("stores").update({ name, spot, phone, logo_path }).eq("id", store.id);
  if (error) return { error: errorText(error.message) };
  if (store.logo_path && store.logo_path !== logo_path) await supabase.storage.from("product-images").remove([store.logo_path]);
  refresh();
  return { ok: "Yadda saxlanıldı." };
}
