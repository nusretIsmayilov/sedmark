import type { SizeType } from "./types";

/** Malın qısa məlumatı: [açar, ad, nümunə]. Sıra səhifədəki sıradır. */
const ALL = {
  material: ["Material", "Pambıq"], fit: ["Biçim", "Düz"], collar: ["Yaxa", "Kapüşonlu"], lining: ["Astar", "Var"],
  sole: ["Altlıq", "Rezin"], closure: ["Bağlama", "Zəncirbənd"], season: ["Mövsüm", "Qış"], dims: ["Ölçüləri", "30 × 20 sm"], country: ["İstehsalçı ölkə", "Türkiyə"],
} as const;
export type FactKey = keyof typeof ALL;
export type Facts = Partial<Record<FactKey, string>>;
const WEAR: FactKey[] = ["material", "fit", "collar", "lining", "closure", "season", "country"], SHOE: FactKey[] = ["material", "sole", "closure", "season", "country"], OTHER: FactKey[] = ["material", "dims", "country"];

export const factFields = (type: SizeType) => (type === "none" ? OTHER : type.startsWith("shoe") ? SHOE : WEAR).map((key) => ({ key, label: ALL[key][0], example: ALL[key][1] }));
/** Yalnız tanınan açarlar və boş olmayan qısa mətnlər qalır. */
export function cleanFacts(input: unknown): Facts {
  const from = (input && typeof input === "object" ? input : {}) as Record<string, unknown>, out: Facts = {};
  for (const key of Object.keys(ALL) as FactKey[]) { const v = from[key]; if (typeof v === "string" && v.trim()) out[key] = v.trim().slice(0, 40); }
  return out;
}
export const factList = (facts: unknown) => Object.entries(cleanFacts(facts)).map(([key, value]) => ({ label: ALL[key as FactKey][0], value }));
