import type { ItemStatus, OrderStatus, ProductStatus, StoreStatus } from "./types";

export const money = (n: number) => `${Number.isInteger(+n) ? +n : (+n).toFixed(2)} ₼`;
/** Rəngi və ya ölçüsü olmayan mal bazada bu adla saxlanır və müştəriyə göstərilmir. */
export const STANDARD = "Standart";
export const itemLabel = (i: { product_name: string; color: string; size: string }) =>
  [i.product_name, i.color, i.size].filter((x) => x !== STANDARD).join(", ");
export const imageUrl = (path: string) =>
  `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/product-images/${path}`;
export const dateTime = (iso: string) =>
  new Intl.DateTimeFormat("ru-RU", { dateStyle: "short", timeStyle: "short", timeZone: "Asia/Baku" }).format(new Date(iso));

export const ORDER_STATUS: Record<OrderStatus, string> = {
  new: "Qəbul edildi", confirmed: "Mağaza təsdiqlədi", on_the_way: "Yolda",
  delivered: "Çatdırıldı", returned: "Qaytarıldı", cancelled: "Ləğv edildi",
};
export const ITEM_STATUS: Record<ItemStatus, string> = { pending: "Təsdiq gözləyir", confirmed: "Var", unavailable: "Yoxdur" };
export const STORE_STATUS: Record<StoreStatus, string> = { pending: "Təsdiq gözləyir", approved: "Təsdiqlənib", suspended: "Dayandırılıb" };
export const PRODUCT_STATUS: Record<ProductStatus, string> = { draft: "Qaralama", active: "Satışda", archived: "Arxiv" };
/** Bazadakı set_order_status funksiyasının icazə verdiyi keçidlər. */
export const NEXT_STATUS: Record<OrderStatus, OrderStatus[]> = {
  new: ["cancelled"], confirmed: ["on_the_way", "cancelled"], on_the_way: ["delivered", "returned"],
  delivered: [], returned: [], cancelled: [],
};

const ERRORS: [string, string][] = [
  ["OUT_OF_STOCK", "Məhsullardan biri artıq bu sayda qalmayıb. Səbəti yoxla."],
  ["NOT_AVAILABLE", "Məhsullardan biri artıq satışda deyil. Səbətdən sil."],
  ["INVALID_CONTACT", "Ad, telefon və ünvanı tam yaz."],
  ["INVALID_ZONE", "Çatdırılma zonasını seç."],
  ["EMPTY_CART", "Səbət boşdur."],
  ["ALREADY_HANDLED", "Bu mal artıq cavablandırılıb."],
  ["INVALID_TRANSITION", "Status artıq dəyişib. Səhifəni yenilə."],
  ["NOTHING_TO_PAY", "Bu mağazaya ödəniləcək məbləğ yoxdur."],
  ["FORBIDDEN", "Bu əməliyyat üçün icazən yoxdur."],
  ["Invalid login credentials", "Email və ya parol səhvdir."],
  ["Email not confirmed", "Əvvəlcə emailinə gələn linkdən hesabı təsdiqlə."],
  ["already registered", "Bu email artıq qeydiyyatdan keçib."],
  ["Password should", "Parol zəifdir. Daha uzun parol seç."],
  ["rate limit", "Çox cəhd oldu. Bir az sonra yenidən yoxla."],
  ["product_variants_product_id_color_size_key", "Eyni rəng və ölçü iki dəfə yazılıb."],
];
export function errorText(message: string) {
  const known = ERRORS.find(([key]) => message.includes(key));
  if (!known) console.error(message);
  return known?.[1] ?? "Xəta baş verdi. Yenidən yoxla.";
}
