"use client";
/* eslint-disable @next/next/no-img-element */
import { Camera, ImagePlus, Star, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { saveProduct } from "@/app/(app)/shop/actions";
import { imageUrl, PRODUCT_STATUS, STANDARD, thumbPath } from "@/lib/format";
import { bySize, SIZES } from "@/lib/sizes";
import { shrink } from "@/lib/image";
import { browserDb } from "@/lib/supabase/client";
import type { Category, Product, ProductStatus } from "@/lib/types";

type Row = { id: string | null; size: string; stock: string; base: number; width: string; length: string };
type Color = { key: string; name: string; hex: string; rows: Row[] };
/** Tanınan rəng adı yazılanda çalar özü seçilir. */
const HEX: Record<string, string> = { "qara": "#1d1d1d", "ağ": "#f4f4f0", "boz": "#8a8a8a", "göy": "#1f3a68", "mavi": "#4b6f9c", "bej": "#d9c7a5", "krem": "#e8dcc4", "qəhvəyi": "#6b4a33", "yaşıl": "#4c6b4f", "zeytun": "#7d8058", "bordo": "#6e1f2b", "qırmızı": "#c0272d", "sarı": "#e3b81c" };
const row = (size: string): Row => ({ id: null, size, stock: "1", base: 0, width: "", length: "" });

function group(p?: Product): Color[] {
  const out: Color[] = [];
  p?.product_variants.forEach((v) => {
    let c = out.find((x) => (x.name || STANDARD) === v.color);
    if (!c) out.push((c = { key: v.id, name: v.color === STANDARD ? "" : v.color, hex: v.color_hex, rows: [] }));
    c.rows.push({ id: v.id, size: v.size, stock: String(v.stock), base: v.stock, width: String(v.measurements?.width ?? ""), length: String(v.measurements?.length ?? "") });
  });
  return out.length ? out : [{ key: "first", name: "", hex: "#1d1d1d", rows: [] }];
}

export function ProductEditor({ storeId, categories, product, fixedPrice }: { fixedPrice?: boolean; storeId: string; categories: Category[]; product?: Product }) {
  const router = useRouter();
  const [f, setF] = useState({ name: product?.name ?? "", description: product?.description ?? "", category: String(product?.category_id ?? ""), price: String(product?.price ?? ""), old: String(product?.old_price ?? ""), status: (product?.status ?? "active") as ProductStatus });
  const [colors, setColors] = useState(() => group(product));
  const [images, setImages] = useState(() => [...(product?.product_images ?? [])].sort((a, b) => a.sort - b.sort).map((i) => ({ path: i.path, color: i.color })));
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const type = categories.find((c) => String(c.id) === f.category)?.size_type ?? "none";
  const parents = categories.filter((c) => c.parent_id === null);
  function pickCategory(value: string) {
    setF({ ...f, category: value });
    // Ölçüsüz mal üçün satıcı ölçü seçməsin
    if (categories.find((c) => String(c.id) === value)?.size_type === "none")
      setColors((cs) => cs.map((c) => (c.rows.length ? c : { ...c, rows: [row(STANDARD)] })));
    else setColors((cs) => cs.map((c) => (c.rows.length === 1 && c.rows[0].size === STANDARD && !c.rows[0].id ? { ...c, rows: [] } : c)));
  }
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  const patch = (key: string, p: Partial<Color>) => setColors((cs) => cs.map((c) => (c.key === key ? { ...c, ...p } : c)));
  const patchRow = (c: Color, size: string, p: Partial<Row>) => patch(c.key, { rows: c.rows.map((r) => (r.size === size ? { ...r, ...p } : r)) });
  const toggle = (c: Color, size: string) => patch(c.key, { rows: c.rows.some((r) => r.size === size) ? c.rows.filter((r) => r.size !== size) : [...c.rows, row(size)].sort((a, b) => bySize(a.size, b.size)) });

  async function upload(files: FileList | null) {
    if (!files?.length) return;
    setError("");
    const list = [...files].slice(0, 10 - images.length), storage = browserDb().storage.from("product-images");
    for (const [n, file] of list.entries()) {
      setBusy(`Şəkil yüklənir: ${n + 1}/${list.length}`);
      let blob: Blob, small: Blob;
      try { [blob, small] = await Promise.all([shrink(file), shrink(file, 520)]); } catch { setError(`${file.name}: bu şəkil açılmadı. JPG və ya PNG seç.`); continue; }
      const path = `${storeId}/${crypto.randomUUID()}-t.jpg`;
      const opts = { contentType: "image/jpeg", cacheControl: "31536000" };
      const { error } = (await storage.upload(thumbPath(path), small, opts)).error ? { error: new Error("thumb") } : await storage.upload(path, blob, opts);
      if (error) { console.error(error.message); setError(`${file.name}: yüklənmədi. Yenidən yoxla.`); continue; }
      setImages((x) => [...x, { path, color: null }]);
    }
    setBusy("");
  }
  async function save(e: React.FormEvent) {
    e.preventDefault();
    setError(""); setBusy("Yadda saxlanılır…");
    const num = (s: string) => (s.trim() ? Number(s.replace(",", ".")) : null);
    try {
      const res = await saveProduct({
        id: product?.id ?? null, name: f.name, description: f.description, category_id: Number(f.category), price: num(f.price) ?? 0, old_price: num(f.old), status: f.status,
        images: images.map((i) => ({ ...i, color: colors.some((c) => c.name.trim() === i.color) ? i.color : null })),
        variants: colors.flatMap((c) => c.rows.map((r) => ({ id: r.id, color: c.name, color_hex: c.hex, size: r.size, stock: r.stock.trim() ? Number(r.stock) : NaN, base_stock: r.base, width: num(r.width), length: num(r.length) }))),
      });
      if ("error" in res) setError(res.error);
      else { router.push("/shop"); router.refresh(); return; }
    } catch { setError("Bağlantı kəsildi. Yenidən yoxla."); }
    setBusy("");
  }
  const offered = (c: Color) => [...new Set([...SIZES[type], STANDARD, ...c.rows.map((r) => r.size)])].sort(bySize);
  return (
    <form className="form" onSubmit={save}>
      <label><span>Kateqoriya</span><select value={f.category} onChange={(e) => pickCategory(e.target.value)} required><option value="" disabled>Seç</option>{parents.map((p) => {
        const kids = categories.filter((c) => c.parent_id === p.id);
        return kids.length ? <optgroup key={p.id} label={p.name}>{kids.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</optgroup> : <option key={p.id} value={p.id}>{p.name}</option>;
      })}</select></label>
      <label><span>Malın adı</span><input value={f.name} onChange={set("name")} minLength={2} maxLength={120} placeholder="Məs. Pambıq yataq dəsti, 2 nəfərlik" required /></label>
      {colors.map((c, n) => (
        <fieldset key={c.key}><legend>{colors.length > 1 ? `Rəng və ölçü ${n + 1}` : "Rəng və ölçü"}</legend>
          <div className="clr"><label>{colors.length > 1 ? "Rəngin adı" : "Rəngin adı (istəyə görə)"}<input value={c.name} onChange={(e) => { const old = c.name.trim(), now = e.target.value.trim(); const hex = HEX[now.toLocaleLowerCase("az")]; patch(c.key, { name: e.target.value, ...(hex ? { hex } : {}) }); if (old) setImages((x) => x.map((i) => (i.color === old ? { ...i, color: now || null } : i))); }} placeholder="Qara" maxLength={40} required={colors.length > 1} /></label><label>Çalar<input type="color" value={c.hex} onChange={(e) => patch(c.key, { hex: e.target.value })} /></label>
            {colors.length > 1 && <button type="button" className="rm" onClick={() => setColors(colors.filter((x) => x !== c))}>Rəngi sil</button>}</div>
          <span className="lb">Ölçülər</span>
          <div className="opts">{offered(c).map((s) => <button type="button" className="opt" key={s} aria-pressed={c.rows.some((r) => r.size === s)} onClick={() => toggle(c, s)}>{s}</button>)}</div>
          {c.rows.length > 0 && <table className="vt"><thead><tr><th>Ölçü</th><th>Stok</th><th>En, sm*</th><th>Uzunluq, sm*</th></tr></thead><tbody>{c.rows.map((r) => (
            <tr key={r.size}><td><b>{r.size}</b></td>
              <td><input type="number" min={0} step={1} value={r.stock} aria-label={`${r.size} stok`} onChange={(e) => patchRow(c, r.size, { stock: e.target.value })} required /></td>
              <td><input type="number" min={0} step="0.5" value={r.width} aria-label={`${r.size} en`} onChange={(e) => patchRow(c, r.size, { width: e.target.value })} /></td>
              <td><input type="number" min={0} step="0.5" value={r.length} aria-label={`${r.size} uzunluq`} onChange={(e) => patchRow(c, r.size, { length: e.target.value })} /></td></tr>))}</tbody></table>}
          {c.rows.length > 0 && <small className="mut">* yazmaq məcburi deyil, amma müştəri ölçünü düzgün seçir.</small>}
        </fieldset>))}
      <button type="button" className="btn ghost" onClick={() => setColors([...colors, { key: crypto.randomUUID(), name: "", hex: "#888888", rows: (colors.at(-1)?.rows ?? []).map((r) => ({ ...r, id: null, base: 0 })) }])}>Başqa rəng əlavə et</button>
      <fieldset><legend>Şəkillər ({images.length}/10)</legend>
        <div className="shots">{images.map((img, ix) => (
          <div key={img.path} className="shot"><img src={imageUrl(img.path)} alt={`Şəkil ${ix + 1}`} />
            {ix === 0 ? <b className="badge">Əsas</b> : <button type="button" className="sb l" aria-label="Əsas şəkil et" onClick={() => setImages([img, ...images.filter((x) => x !== img)])}><Star /></button>}
            <button type="button" className="sb" aria-label="Şəkli sil" onClick={() => setImages(images.filter((x) => x !== img))}><Trash2 /></button>
            {colors.filter((c) => c.name.trim()).length > 1 && <select aria-label="Şəklin rəngi" value={img.color ?? ""} onChange={(e) => setImages(images.map((x) => (x === img ? { ...x, color: e.target.value || null } : x)))}><option value="">Bütün rənglər</option>{colors.filter((c) => c.name.trim()).map((c) => <option key={c.key}>{c.name.trim()}</option>)}</select>}
          </div>))}
          {images.length < 10 && <><label className="shot add"><ImagePlus /><span>Qalereya</span><input type="file" accept="image/*" multiple disabled={!!busy} onChange={(e) => { const t = e.target; upload(t.files).finally(() => { t.value = ""; }); }} /></label>
          <label className="shot add cam"><Camera /><span>Kamera</span><input type="file" accept="image/*" capture="environment" disabled={!!busy} onChange={(e) => { const t = e.target; upload(t.files).finally(() => { t.value = ""; }); }} /></label></>}
        </div>
      </fieldset>
      <div className="two"><label>Qiymət, ₼<input value={f.price} onChange={set("price")} inputMode="decimal" required disabled={fixedPrice} /></label><label>Köhnə qiymət (istəyə görə)<input value={f.old} onChange={set("old")} inputMode="decimal" disabled={fixedPrice} /></label></div>
      {fixedPrice && <p className="mut">Qiyməti yalnız mağaza sahibi dəyişə bilər.</p>}
      <label>Təsvir (istəyə görə)<textarea value={f.description} onChange={set("description")} rows={3} maxLength={2000} placeholder="Material, ölçü, istehsalçı ölkə, qulluq" /></label>
      <label>Vəziyyət<select value={f.status} onChange={set("status")}>{Object.entries(PRODUCT_STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
      {error && <p className="err" role="alert">{error}</p>}
      <button className="btn" disabled={!!busy}>{busy || "Yadda saxla"}</button>
    </form>
  );
}
