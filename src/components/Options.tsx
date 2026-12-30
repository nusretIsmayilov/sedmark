"use client";
import { STANDARD } from "@/lib/format";
import { bySize } from "@/lib/sizes";
import type { Variant } from "@/lib/types";

export type Pick = { color: string; size: string };
export const sizesOf = (vs: Variant[], color: string) => vs.filter((v) => v.color === color).sort((a, b) => bySize(a.size, b.size));
/** Yeganə ölçü varsa (ölçüsüz mal), seçdirmirik. */
const only = (vs: Variant[], color: string) => { const l = sizesOf(vs, color); return l.length === 1 ? l[0].size : ""; };
export function firstPick(vs: Variant[]): Pick {
  const color = (vs.find((v) => v.stock > 0) ?? vs[0])?.color ?? "";
  return { color, size: only(vs, color) };
}
export const chosenOf = (vs: Variant[], p: Pick) => vs.find((v) => v.color === p.color && v.size === p.size);

/** Rəng və ölçü seçimi: məhsul və dəst səhifələrində eynidir. */
export function Options({ variants, value, onChange, children }: { variants: Variant[]; value: Pick; onChange: (p: Pick) => void; children?: React.ReactNode }) {
  const colors = [...new Map(variants.map((v) => [v.color, v.color_hex]))], sizes = sizesOf(variants, value.color), chosen = chosenOf(variants, value);
  return (
    <>
      {!(colors.length === 1 && value.color === STANDARD) && <div><span className="lb">Rəng: {value.color}</span><div className="opts">{colors.map(([name, hex]) =>
        <button type="button" key={name} className="sw" style={{ background: hex }} aria-label={name} aria-pressed={name === value.color} onClick={() => onChange({ color: name, size: only(variants, name) })} />)}</div></div>}
      {!(sizes.length === 1 && sizes[0].size === STANDARD) && <div><span className="lb">Ölçü{value.size && `: ${value.size}`}</span><div className="opts">{sizes.map((v) =>
        <button type="button" key={v.id} className="opt" disabled={v.stock < 1} aria-pressed={v.size === value.size} onClick={() => onChange({ ...value, size: v.size })}>{v.size}</button>)}</div></div>}
      {children}
      {chosen && chosen.stock > 0 && chosen.stock <= 3 && <p className="low">Son {chosen.stock} ədəd</p>}
    </>
  );
}
export function Description({ text }: { text: string }) {
  if (text.length <= 320 && text.split("\n").length <= 7) return <div><span className="lb">Təsvir</span><p className="desc">{text}</p></div>;
  // Uzun təsvir səbət düyməsini aşağı itələməsin
  return <details className="more"><summary><span className="lb">Təsvir</span><span className="desc cut">{text}</span><b>Davamını oxu</b></summary><p className="desc">{text}</p></details>;
}
