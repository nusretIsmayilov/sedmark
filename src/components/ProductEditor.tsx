"use client";
/* eslint-disable @next/next/no-img-element */
import { Camera, ImagePlus, Sparkles, Star, Trash2, Undo2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { saveProduct } from "@/app/(app)/shop/actions";
import { imageUrl, PRODUCT_STATUS, STANDARD, thumbPath } from "@/lib/format";
import { HEX } from "@/lib/colors";
import { cleanFacts, factFields, type Facts } from "@/lib/facts";
import { bySize, SIZES } from "@/lib/sizes";
import { cutout } from "@/lib/cutout";
import { shrink } from "@/lib/image";
import { browserDb } from "@/lib/supabase/client";
import type { Category, Product, ProductStatus } from "@/lib/types";

type Row = { id: string | null; size: string; stock: string; base: number; width: string; length: string };
type Color = { key: string; name: string; hex: string; rows: Row[] };
type Img = { path: string; color: string | null; orig?: string };
const AUTO = "auto_cutout";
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
  const [facts, setFacts] = useState<Facts>(() => cleanFacts(product?.facts));
  const [colors, setColors] = useState(() => group(product));
  const [images, setImages] = useState(() => [...(product?.product_images ?? [])].sort((a, b) => a.sort - b.sort).map((i): Img => ({ path: i.path, color: i.color })));
  const [fresh, setFresh] = useState<string[]>([]), [note, setNote] = useState(""), [auto, setAuto] = useState(true);
  useEffect(() => { try { if (localStorage.getItem(AUTO) === "0") queueMicrotask(() => setAuto(false)); } catch {} }, []);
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

  const storage = () => browserDb().storage.from("product-images");
  /** Şəkli və kiçik nüsxəsini yükləyir, yolunu qaytarır. */
  async function put(photo: Blob): Promise<string> {
    const [blob, small] = await Promise.all([shrink(photo), shrink(photo, 520)]);
    const path = `${storeId}/${crypto.randomUUID()}-t.jpg`, opts = { contentType: "image/jpeg", cacheControl: "31536000" };
    const { error } = (await storage().upload(thumbPath(path), small, opts)).error ? { error: new Error("thumb") } : await storage().upload(path, blob, opts);
    if (error) { console.error(error.message); throw new Error("upload"); }
    setFresh((x) => [...x, path]);
    return path;
  }
  async function upload(files: FileList | null) {
    if (!files?.length) return;
    setError(""); setNote("");
    const list = [...files].slice(0, 10 - images.length);
    let kept = 0;
    for (const [n, file] of list.entries()) {
      const at = list.length > 1 ? `: ${n + 1}/${list.length}` : "";
      setBusy(`Şəkil yüklənir${at}`);
      let photo: Blob;
      try { photo = await shrink(file); } catch { setError(`${file.name}: bu şəkil açılmadı. JPG və ya PNG seç.`); continue; }
      try {
        const orig = await put(photo);
        setImages((x) => [...x, { path: orig, color: null }]);
        if (!auto) continue;
        setBusy(`Fon silinir${at}`);
        const clean = await cutout(photo).catch((e) => { console.error(e); return null; });
        if (!clean) { kept++; continue; }
        const path = await put(clean);
        setImages((x) => x.map((i) => (i.path === orig ? { ...i, path, orig } : i)));
      } catch { setError(`${file.name}: yüklənmədi. Yenidən yoxla.`); }
    }
    if (kept) setNote(`${kept} şəkildə mal fondan aydın ayrılmadı, orijinal qaldı. Malı düz, birrəngli fonda (ağ divar, masa) yaxşı işıqda çək.`);
    setBusy("");
  }
  async function clean(img: Img) {
    setError(""); setNote(""); setBusy("Fon silinir…");
    try {
      const res = await fetch(imageUrl(img.path));
      if (!res.ok) throw new Error("fetch");
      const out = await cutout(await res.blob());
      if (!out) setNote("Bu şəkildə mal fondan aydın ayrılmır. Malı düz, birrəngli fonda yaxşı işıqda çək.");
      else { const path = await put(out); setImages((x) => x.map((i) => (i.path === img.path ? { ...i, path, orig: img.path } : i))); }
    } catch (e) { console.error(e); setError("Fon silinmədi. İnterneti yoxla və yenidən cəhd et."); }
    setBusy("");
  }
  async function save(e: React.FormEvent) {
    e.preventDefault();
    setError(""); setBusy("Yadda saxlanılır…");
    const num = (s: string) => (s.trim() ? Number(s.replace(",", ".")) : null);
    try {
      const res = await saveProduct({
        id: product?.id ?? null, name: f.name, description: f.description, category_id: Number(f.category), price: num(f.price) ?? 0, old_price: num(f.old), status: f.status,
        facts: Object.fromEntries(factFields(type).map(({ key }) => [key, facts[key] ?? ""])),
        images: images.map((i) => ({ path: i.path, color: colors.some((c) => c.name.trim() === i.color) ? i.color : null })),
        variants: colors.flatMap((c) => c.rows.map((r) => ({ id: r.id, color: c.name, color_hex: c.hex, size: r.size, stock: r.stock.trim() ? Number(r.stock) : NaN, base_stock: r.base, width: num(r.width), length: num(r.length) }))),
      });
      if ("error" in res) setError(res.error);
      else {
        // Bu səfər yüklənib, amma seçilməyən nüsxələr yaddaşda qalmasın
        const unused = fresh.filter((p) => !images.some((i) => i.path === p));
        if (unused.length) await storage().remove(unused.flatMap((p) => [p, thumbPath(p)])).catch(() => {});
        router.push("/shop"); router.refresh(); return; }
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
        <button type="button" className="swrow auto" role="switch" aria-checked={auto} onClick={() => { setAuto(!auto); try { localStorage.setItem(AUTO, auto ? "0" : "1"); } catch {} }}><Sparkles /><span>Fonu avtomatik ağ et<small className="mut">Mal ortaya qoyulur, arxa fon silinir. Bəyənməsən, geri qaytar.</small></span><i /></button>
        <div className="shots">{images.map((img, ix) => (
          <div key={img.path} className="shot"><img src={imageUrl(img.path)} alt={`Şəkil ${ix + 1}`} />
            {ix === 0 ? <b className="badge">Əsas</b> : <button type="button" className="sb l" aria-label="Əsas şəkil et" onClick={() => setImages([img, ...images.filter((x) => x !== img)])}><Star /></button>}
            <button type="button" className="sb" aria-label="Şəkli sil" onClick={() => setImages(images.filter((x) => x !== img))}><Trash2 /></button>
            <button type="button" className="fon" disabled={!!busy} onClick={() => (img.orig ? setImages(images.map((x) => (x === img ? { path: img.orig!, color: img.color } : x))) : clean(img))}>{img.orig ? <><Undo2 />Orijinal</> : <><Sparkles />Fonu sil</>}</button>
            {colors.filter((c) => c.name.trim()).length > 1 && <select aria-label="Şəklin rəngi" value={img.color ?? ""} onChange={(e) => setImages(images.map((x) => (x === img ? { ...x, color: e.target.value || null } : x)))}><option value="">Bütün rənglər</option>{colors.filter((c) => c.name.trim()).map((c) => <option key={c.key}>{c.name.trim()}</option>)}</select>}
          </div>))}
          {images.length < 10 && <><label className="shot add"><ImagePlus /><span>Qalereya</span><input type="file" accept="image/*" multiple disabled={!!busy} onChange={(e) => { const t = e.target; upload(t.files).finally(() => { t.value = ""; }); }} /></label>
          <label className="shot add cam"><Camera /><span>Kamera</span><input type="file" accept="image/*" capture="environment" disabled={!!busy} onChange={(e) => { const t = e.target; upload(t.files).finally(() => { t.value = ""; }); }} /></label></>}
        </div>
        {busy && <p className="mut" role="status">{busy}</p>}{note && <p className="note" role="status">{note}</p>}
      </fieldset>
      <div className="two"><label>Qiymət, ₼<input value={f.price} onChange={set("price")} inputMode="decimal" required disabled={fixedPrice} /></label><label>Köhnə qiymət (istəyə görə)<input value={f.old} onChange={set("old")} inputMode="decimal" disabled={fixedPrice} /></label></div>
      {fixedPrice && <p className="mut">Qiyməti yalnız mağaza sahibi dəyişə bilər.</p>}
      <fieldset><legend>Qısa məlumat (istəyə görə)</legend>
        <div className="two">{factFields(type).map(({ key, label, example }) => <label key={key}>{label}<input value={facts[key] ?? ""} onChange={(e) => setFacts({ ...facts, [key]: e.target.value })} maxLength={40} placeholder={`Məs. ${example}`} /></label>)}</div>
        <small className="mut">Bildiyini yaz, qalanını boş saxla. Boş qalan müştəriyə görünmür.</small></fieldset>
      <label>Təsvir (istəyə görə)<textarea value={f.description} onChange={set("description")} rows={3} maxLength={2000} placeholder="Material, ölçü, istehsalçı ölkə, qulluq" /></label>
      <label>Vəziyyət<select value={f.status} onChange={set("status")}>{Object.entries(PRODUCT_STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
      {error && <p className="err" role="alert">{error}</p>}
      <button className="btn" disabled={!!busy}>{busy || "Yadda saxla"}</button>
    </form>
  );
}
