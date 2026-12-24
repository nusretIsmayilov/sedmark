import type { Category } from "./types";

const MAP: Record<string, string> = { ə: "e", ı: "i", ö: "o", ü: "u", ğ: "g", ş: "s", ç: "c" };
export const slugify = (s: string) => s.toLocaleLowerCase("az").replace(/[əıöüğşç]/g, (c) => MAP[c]).normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 70) || "mal";

type Named = { id: string; name: string };
/** Oxunaqlı link: ad + id-nin ilk 8 simvolu. Ad dəyişsə, köhnə link yenisinə yönəlir. */
const tail = (x: Named) => `${slugify(x.name)}-${x.id.slice(0, 8)}`;
export const productHref = (p: Named) => `/mehsul/${tail(p)}`;
export const bundleHref = (b: Named) => `/dest/${tail(b)}`;
export const storeHref = (s: Named) => `/magaza/${tail(s)}`;
/** Linkin sonundakı id parçası, yoxdursa null. */
export const idPart = (slug: string) => /(?:^|-)([0-9a-f]{8})$/.exec(slug)?.[1] ?? null;

export function categoryHref(c: Category, all: Category[], page = 1) {
  const parent = c.parent_id ? all.find((x) => x.id === c.parent_id) : null;
  return `/kateqoriya/${parent ? `${slugify(parent.name)}/` : ""}${slugify(c.name)}${page > 1 ? `/${page}` : ""}`;
}
