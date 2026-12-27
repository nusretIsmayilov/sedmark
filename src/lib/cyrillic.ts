import { cloneElement, isValidElement, type ReactNode } from "react";

// Azərbaycan kirili (1958–1991) latınla hərf-hərfə uyğundur, ona görə lüğət lazım deyil.
const LAT = "ABCÇDEƏFGĞHXIİJKQLMNOÖPRSŞTUÜVYZWabcçdeəfgğhxıijkqlmnoöprsştuüvyzw";
const CYR = "АБҸЧДЕӘФҜҒҺХЫИЖКГЛМНОӨПРСШТУҮВЈЗВабҹчдеәфҝғһхыижкглмноөпрсштуүвјзв";
const to = new Map([...LAT].map((c, i) => [c, CYR[i]])), from = new Map([...CYR].map((c, i) => [c, LAT[i]] as const).filter(([, l]) => l.toLowerCase() !== "w"));
const swap = (s: string, m: Map<string, string>) => Array.from(s, (c) => m.get(c) ?? c).join("");
const NAMES: Record<string, string> = { WhatsApp: "Ватсап", Waze: "Вејз", Google: "Гугл", Maps: "Мепс" };

/** Sifariş nömrəsi, email, tək hərf (blok) və ölçü (XL) olduğu kimi qalır: malın və mağazanın üstündə latınla yazılıb. */
export const toCyrillic = (s: string) =>
  s.replace(/\S+@\S+|SM-\d+|\p{L}+/gu, (w) => (/@|^SM-|^[A-Z]$|^X{1,4}[SL]$/.test(w) ? w : NAMES[w] ?? swap(w, to)));
export const toLatin = (s: string) => swap(s, from);

const TEXT = ["aria-label", "placeholder"];
/** Hazır JSX-in içindəki bütün mətnləri kirilə çevirir. Alt komponentlərin öz mətnini onlar özləri çevirir. */
export function cyrillic<T extends ReactNode>(n: T): T {
  if (typeof n === "string") return toCyrillic(n) as T;
  if (Array.isArray(n)) return n.map(cyrillic) as unknown as T;
  if (!isValidElement<Record<string, unknown> & { children?: ReactNode }>(n)) return n;
  const p = n.props, more = Object.fromEntries(TEXT.filter((k) => typeof p[k] === "string").map((k) => [k, toCyrillic(p[k] as string)]));
  const kids = Array.isArray(p.children) ? p.children.map(cyrillic) : p.children === undefined ? [] : [cyrillic(p.children)];
  return cloneElement(n, more, ...kids) as T;
}
export const asIs = <T extends ReactNode>(n: T): T => n;
