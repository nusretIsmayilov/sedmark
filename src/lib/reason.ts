/** Təsdiq pəncərəsindəki seçim + sərbəst mətn. */
export const readReason = (f: FormData) =>
  [f.get("reason"), f.get("reason_text")].map((x) => String(x ?? "").trim()).filter(Boolean).join(". ").slice(0, 300);

export const SOLD_OUT = "Mal qalmayıb";
export const REASONS = {
  customer: ["Fikrimi dəyişdim", "Səhv sifariş etdim", "Çatdırılma gecikir", "Başqa yerdən aldım"],
  store: [SOLD_OUT, "Mal qüsurludur", "Qiymət səhv yazılıb"],
  admin: ["Müştəri istədi", "Müştəriyə zəng çatmır", "Mağaza cavab vermir"],
};
