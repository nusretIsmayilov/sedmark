"use server";
import { cookies } from "next/headers";
import { getUser } from "@/lib/auth";
import { refreshCatalog } from "@/lib/refresh";
import { errorText } from "@/lib/format";
import { serviceDb } from "@/lib/supabase/admin";
import { db } from "@/lib/supabase/server";
import type { CartItem } from "@/lib/cart";
import { loadBundles } from "@/lib/bundles";
import type { CartLine, CartSet, State } from "@/lib/types";

const UUID = /^[0-9a-f]{8}-([0-9a-f]{4}-){3}[0-9a-f]{12}$/i;

/** Səbətdəki malların bazadakı cari qiyməti və stoku. */
export async function getCartLines(ids: string[]): Promise<CartLine[]> {
  const valid = Array.isArray(ids) ? ids.filter((i) => UUID.test(i)).slice(0, 150) : [];
  if (!valid.length) return [];
  const { data, error } = await (await db()).from("product_variants")
    .select("id, color, size, stock, products!inner(id, name, price, status, product_images(path, color, sort))").in("id", valid).eq("products.status", "active");
  if (error) throw new Error(error.message);
  type Row = { id: string; color: string; size: string; stock: number; products: { id: string; name: string; price: number; product_images: { path: string; color: string | null; sort: number }[] } };
  return (data as unknown as Row[]).map((v) => ({
    variant_id: v.id, product_id: v.products.id, name: v.products.name, color: v.color, size: v.size, price: v.products.price, stock: v.stock,
    image: [...v.products.product_images].sort((a, b) => Number(b.color === v.color) - Number(a.color === v.color) || a.sort - b.sort)[0]?.path ?? null,
  }));
}

/** Səbətdəki dəstlərin cari qiyməti. Satışdan çıxan dəst siyahıda olmur. */
export async function getCartSets(ids: string[]): Promise<CartSet[]> {
  const list = await loadBundles({ ids: (Array.isArray(ids) ? ids : []).filter((i) => UUID.test(i)).slice(0, 50), live: true });
  return list.map((b) => ({ id: b.id, name: b.name, price: b.price, image: b.image_path, products: b.products.map((p) => p.id) }));
}
const validItem = (i: CartItem) => !!i && Number.isInteger(i.qty) && i.qty >= 1 && i.qty <= 20 && ("bundle_id" in i
  ? UUID.test(i.bundle_id) && Array.isArray(i.variants) && i.variants.length >= 2 && i.variants.length <= 5 && i.variants.every((v) => UUID.test(v)) : UUID.test(i.variant_id));

export async function placeOrder(_: State, f: FormData): Promise<State> {
  const text = (k: string, max: number) => String(f.get(k) ?? "").trim().slice(0, max);
  const coord = (k: string) => { const v = parseFloat(String(f.get(k) ?? "")); return Number.isFinite(v) ? v : null; };
  const key = text("key", 36), phone = text("phone", 30);
  let items: CartItem[];
  try { items = JSON.parse(String(f.get("items"))); } catch { return { error: "Səbət oxunmadı." }; }
  if (!UUID.test(key) || !Array.isArray(items) || items.length > 50 || !items.every(validItem)) return { error: "Səbət boşdur və ya səhvdir." };
  const service = serviceDb();
  // Saxta sifarişlərin stoku bağlamaması üçün sadə limit
  const { count } = await service.from("orders").select("id", { count: "exact", head: true })
    .eq("phone", phone).in("status", ["new", "confirmed"]).neq("idempotency_key", key);
  if ((count ?? 0) >= 5) return { error: "Bu nömrə ilə açıq sifariş çoxdur. Bizimlə əlaqə saxla." };
  const user = await getUser();
  const { data, error } = await service.rpc("place_order", {
    p_key: key, p_customer: user?.id ?? null, p_name: text("name", 100), p_phone: phone, p_address: text("address", 300),
    p_zone: Number(f.get("zone")), p_payment: f.get("payment") === "card" ? "card" : "cash", p_note: text("note", 300),
    p_items: items.map((i) => ("bundle_id" in i ? { bundle_id: i.bundle_id, variants: i.variants, qty: i.qty } : { variant_id: i.variant_id, qty: i.qty })), p_lat: coord("lat"), p_lng: coord("lng"),
  });
  if (error) return { error: errorText(error.message) };
  refreshCatalog();
  const order = (Array.isArray(data) ? data[0] : data) as { id: string; number: string };
  (await cookies()).set("last_order", order.id, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", maxAge: 60 * 60 * 24 * 30, path: "/" });
  return { ok: order.number };
}

/** Koordinatdan küçə və ev nömrəsi (OpenStreetMap). Alınmasa, koordinat yenə kuryerə gedir. */
export async function addressAt(lat: number, lng: number): Promise<string> {
  if (!(Math.abs(lat) <= 90 && Math.abs(lng) <= 180)) return "";
  try {
    const res = await fetch(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=18&accept-language=az&lat=${lat}&lon=${lng}`,
      { headers: { "User-Agent": "Sedmark/1.0 (https://sedmark.vercel.app)" }, signal: AbortSignal.timeout(6000) });
    if (!res.ok) return "";
    const a = ((await res.json()) as { address?: Record<string, string> }).address ?? {};
    return [a.city ?? a.town ?? a.village, a.city_district ?? a.suburb ?? a.neighbourhood, a.road, a.house_number].filter(Boolean).join(", ");
  } catch { return ""; }
}

export type Place = { name: string; lat: number; lng: number };
/** Xəritədə axtarış: yalnız istifadəçi "Axtar" basanda, Bakı ətrafında. */
export async function findPlaces(q: string): Promise<Place[]> {
  const text = String(q).trim().slice(0, 100);
  if (text.length < 3) return [];
  try {
    const res = await fetch(`https://nominatim.openstreetmap.org/search?format=jsonv2&limit=5&countrycodes=az&viewbox=49.2,40.75,50.4,40.1&bounded=1&accept-language=az&q=${encodeURIComponent(text)}`,
      { headers: { "User-Agent": "Sedmark/1.0 (https://sedmark.vercel.app)" }, signal: AbortSignal.timeout(6000), next: { revalidate: 86400 } });
    if (!res.ok) return [];
    return ((await res.json()) as { display_name: string; lat: string; lon: string }[]).map((x) => ({ name: x.display_name.split(", ").slice(0, 4).join(", "), lat: +x.lat, lng: +x.lon }));
  } catch { return []; }
}
