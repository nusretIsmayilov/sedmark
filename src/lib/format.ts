import type { CancelBy, ItemStatus, OrderStatus, Outcome, ProductStatus, StoreStatus } from "./types";

export const money = (n: number) => `${Number.isInteger(+n) ? +n : (+n).toFixed(2)} ₼`;
/** Rəngi və ya ölçüsü olmayan mal bazada bu adla saxlanır və müştəriyə göstərilmir. */
export const STANDARD = "Standart";
export const itemLabel = (i: { product_name: string; color: string; size: string }) =>
  [i.product_name, i.color, i.size].filter((x) => x !== STANDARD).join(", ");
/** Adı "-t.jpg" ilə bitən şəklin yanında kiçik nüsxəsi də var: siyahılar tez açılsın. */
export const thumbPath = (path: string) => path.replace(/-t\.jpg$/, "-t-s.jpg");
export const imageUrl = (path: string, bucket = "product-images") =>
  `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/${bucket}/${path}`;
export const dateTime = (iso: string) =>
  new Intl.DateTimeFormat("ru-RU", { dateStyle: "short", timeStyle: "short", timeZone: "Asia/Baku" }).format(new Date(iso));

export const ORDER_STATUS: Record<OrderStatus, string> = {
  new: "Qəbul edildi", confirmed: "Mağaza təsdiqlədi", on_the_way: "Yolda",
  delivered: "Çatdırıldı", returned: "Qaytarıldı", cancelled: "Ləğv edildi",
};
export const ITEM_STATUS: Record<ItemStatus, string> = { pending: "Təsdiq gözləyir", confirmed: "Var", unavailable: "Mağaza ləğv etdi" };
export const STORE_STATUS: Record<StoreStatus, string> = { pending: "Təsdiq gözləyir", approved: "Təsdiqlənib", suspended: "Dayandırılıb" };
export const PRODUCT_STATUS: Record<ProductStatus, string> = { draft: "Qaralama", active: "Satışda", archived: "Arxiv" };
export const CANCEL_BY: Record<CancelBy, string> = { customer: "Müştəri", store: "Mağaza", admin: "Sedmark" };
export const PAYMENT = { cash: "nağd", card: "kartla" } as const;
/** Mağazanın payı: qiymət minus komissiya (bazadakı private.net ilə eyni yuvarlaqlaşdırma). */
export const net = (price: number, qty: number, pct: number) => {
  const gross = Math.round(price * 100) * qty;
  return (gross - Math.round((gross * Math.round(pct * 100)) / 10000)) / 100;
};
/** Pul kimdən kimə keçib: mağaza və admin üçün bir cümlə. */
export function itemMoney(i: { status: ItemStatus; outcome: Outcome; unit_price: number; qty: number; commission_pct?: number; store_paid?: number | null; store_refund?: number | null; picked_up_at?: string | null; returned_to_store_at?: string | null }) {
  if (i.status !== "confirmed") return "";
  if (!i.picked_up_at) return i.outcome ? "" : `Kuryer götürəndə mağazaya ${money(net(i.unit_price, i.qty, i.commission_pct ?? 0))} ödəyəcək`;
  if (i.store_paid == null) return "";
  if (!i.outcome || i.outcome === "sold") return `Mağazaya ${money(i.store_paid)} ödənilib`;
  if (i.returned_to_store_at) return (i.store_refund ?? 0) < 0 ? `Hesab bağlandı, mağazaya ${money(-i.store_refund!)} əlavə verildi` : `Hesab bağlandı, mağaza ${money(i.store_refund ?? 0)} geri verdi`;
  return i.store_paid < 0 ? `Kuryer malı gətirəndə mağazaya ${money(-i.store_paid)} əlavə verəcək` : `Kuryer malı gətirəndə mağaza ${money(i.store_paid)} geri verəcək`;
}
/** Mağazanın gördüyü vəziyyət: malın harada olduğu. */
export function itemState(i: { status: ItemStatus; outcome: Outcome; picked_up_at?: string | null; returned_to_store_at?: string | null }) {
  if (i.outcome === "sold") return "Satıldı";
  const back = i.picked_up_at && !i.returned_to_store_at ? ", kuryer mağazaya geri gətirir" : "";
  if (i.outcome === "returned") return `Müştəri qapıda qaytardı${back || ", mağazadadır"}`;
  if (i.outcome === "cancelled") return `Ləğv edildi${back}`;
  if (i.status !== "confirmed") return ITEM_STATUS[i.status];
  return i.picked_up_at ? "Kuryerdə" : "Kuryeri gözləyir";
}

const ERRORS: [string, string][] = [
  ["OUT_OF_STOCK", "Məhsullardan biri artıq bu sayda qalmayıb. Səbəti yoxla."],
  ["NOT_AVAILABLE", "Məhsullardan biri artıq satışda deyil. Səbətdən sil."],
  ["INVALID_CONTACT", "Ad, telefon və ünvanı tam yaz."],
  ["INVALID_ZONE", "Çatdırılma zonasını seç."],
  ["EMPTY_CART", "Səbət boşdur."],
  ["ALREADY_HANDLED", "Bu mal artıq cavablandırılıb."],
  ["INVALID_TRANSITION", "Status artıq dəyişib. Səhifəni yenilə."],
  ["REASON_REQUIRED", "Ləğv etmə səbəbini seç və ya yaz."],
  ["IS_SELLER", "Bu hesab satıcıdır. Kuryer üçün ayrıca hesab lazımdır."],
  ["BUNDLE_ITEMS", "Dəstdə 2–5 mal olmalıdır."],
  ["BUNDLE_PRICE", "Dəstin qiyməti malların ayrı-ayrı cəmindən az olmalıdır."],
  ["BUNDLE_INACTIVE", "Dəst satışa çıxmır: bütün malları satışda olmalı və endirim qalmalıdır."],
  ["OWNER_ONLY", "Bunu yalnız mağaza sahibi dəyişə bilər."],
  ["STAFF_NOT_FOUND", "Belə hesab yoxdur. Satıcı əvvəlcə saytda qeydiyyatdan keçməlidir."],
  ["STAFF_EXISTS", "Bu hesab artıq siyahıdadır."],
  ["STAFF_BUSY", "Bu hesabın öz mağazası, başqa işi və ya admin hüququ var. Satıcı üçün ayrıca hesab lazımdır."],
  ["STAFF_LIMIT", "Ən çoxu 20 satıcı əlavə etmək olar."],
  ["row-level security", "Bu əməliyyat üçün icazən yoxdur."],
  ["ALREADY_PICKED", "Kuryer malı artıq götürüb, dəyişmək olmaz."],
  ["NOT_A_COURIER", "Bu istifadəçi kuryer deyil."],
  ["USER_NOT_FOUND", "Belə hesab yoxdur. Kuryer əvvəlcə saytda qeydiyyatdan keçməlidir."],
  ["IS_ADMIN", "Bu hesab admindir. Admin onsuz da çatdırılma edə bilər."],
  ["COURIER_BUSY", "Kuryerin açıq sifarişi və ya təhvil vermədiyi pul var."],
  ["NO_CASH", "Kuryerin hesabı onsuz da sıfırdır."],
  ["CASH_CHANGED", "Kuryerin pulu bu arada dəyişib. Səhifəni yenilə və yenidən bax."],
  ["stores_name_check", "Ad ən azı 2 hərf olmalıdır."],
  ["FORBIDDEN", "Bu əməliyyat üçün icazən yoxdur."],
  ["Invalid login credentials", "Nömrə, email və ya parol səhvdir."],
  ["Email not confirmed", "Əvvəlcə emailinə gələn linkdən hesabı təsdiqlə."],
  ["already", "Bu nömrə və ya email artıq qeydiyyatdan keçib."],
  ["Password should", "Parol zəifdir. Daha uzun parol seç."],
  ["rate limit", "Çox cəhd oldu. Bir az sonra yenidən yoxla."],
  ["product_variants_product_id_color_size_key", "Eyni rəng və ölçü iki dəfə yazılıb."],
];
export function errorText(message: string) {
  const known = ERRORS.find(([key]) => message.includes(key));
  if (!known) console.error(message);
  return known?.[1] ?? "Xəta baş verdi. Yenidən yoxla.";
}
