"use client";
/* eslint-disable @next/next/no-img-element */
import { Check, ImagePlus, Search, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { saveBundle } from "@/app/(app)/shop/sets/actions";
import { imageUrl, money, PRODUCT_STATUS } from "@/lib/format";
import { shrink } from "@/lib/image";
import { browserDb } from "@/lib/supabase/client";
import type { Bundle, ProductStatus } from "@/lib/types";
import { Collage } from "./BundleCard";

export type Good = { id: string; name: string; price: number; image: string | null; active: boolean };
const MAX = 5, CUTS = [5, 10, 15, 20];
const num = (s: string) => Number(s.replace(",", "."));

export function BundleEditor({ storeId, goods, bundle }: { storeId: string; goods: Good[]; bundle?: Bundle }) {
  const router = useRouter();
  const [ids, setIds] = useState<string[]>(bundle?.products.map((p) => p.id) ?? []);
  const [q, setQ] = useState("");
  const [f, setF] = useState({ name: bundle?.name ?? "", description: bundle?.description ?? "", price: String(bundle?.price ?? ""), status: (bundle?.status ?? "active") as ProductStatus });
  const [cover, setCover] = useState(bundle?.image_path ?? null);
  const [busy, setBusy] = useState(""), [error, setError] = useState("");
  const chosen = ids.flatMap((id) => goods.find((g) => g.id === id) ?? []), full = chosen.reduce((a, g) => a + g.price, 0), price = num(f.price);
  const good = price > 0 && price < full, list = goods.filter((g) => g.name.toLocaleLowerCase("az").includes(q.trim().toLocaleLowerCase("az")));
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => { setError(""); setF({ ...f, [k]: e.target.value }); };
  // Faiz bütöv manata yuvarlanır; ucuz mallarda qəpiklə
  const cut = (p: number) => { const x = full * (1 - p / 100); return full >= 20 ? Math.round(x) : Math.round(x * 10) / 10; };
  async function pick(file?: File) {
    if (!file) return;
    setError(""); setBusy("Şəkil yüklənir…");
    try {
      const path = `${storeId}/set-${crypto.randomUUID()}.jpg`;
      const { error } = await browserDb().storage.from("product-images").upload(path, await shrink(file), { contentType: "image/jpeg", cacheControl: "31536000" });
      if (error) throw error;
      setCover(path);
    } catch { setError("Şəkil yüklənmədi. Başqa şəkil seç."); }
    setBusy("");
  }
  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (ids.length < 2) return setError("Ən azı 2 mal seç.");
    if (!good) return setError(`Dəstin qiyməti ${money(full)}-dan az olmalıdır.`);
    setError(""); setBusy("Yadda saxlanılır…");
    try {
      const res = await saveBundle({ id: bundle?.id ?? null, name: f.name, description: f.description, price, status: f.status, image_path: cover, products: ids });
      if ("error" in res) setError(res.error);
      else { router.push("/shop"); router.refresh(); return; }
    } catch { setError("Bağlantı kəsildi. Yenidən yoxla."); }
    setBusy("");
  }
  return (
    <form className="setf" onSubmit={save}>
      <div className="form">
        <fieldset><legend>1. Malları seç ({ids.length}/{MAX})</legend>
          {goods.length > 6 && <span className="find"><Search /><input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Mal axtar" aria-label="Mal axtar" /></span>}
          <div className="picks">{list.map((g) => { const n = ids.indexOf(g.id); return (
            <button type="button" key={g.id} aria-pressed={n >= 0} disabled={n < 0 && ids.length >= MAX} onClick={() => { setError(""); setIds(n >= 0 ? ids.filter((x) => x !== g.id) : [...ids, g.id]); }}>
              <span className="pickim">{g.image && <img src={imageUrl(g.image)} alt="" loading="lazy" />}{n >= 0 && <i><Check /></i>}</span><b>{g.name}</b><small>{money(g.price)}{!g.active && ", satışda deyil"}</small></button>); })}</div>
          {!list.length && <p className="mut">Belə mal yoxdur.</p>}
        </fieldset>
        <fieldset><legend>2. Ad və qiymət</legend>
          <label>Dəstin adı<input value={f.name} onChange={set("name")} minLength={2} maxLength={120} placeholder="Məs. Klassik kişi dəsti" required /></label>
          <div><label>Dəstin qiyməti, ₼<input value={f.price} onChange={set("price")} inputMode="decimal" required /></label>
            {full > 0 && ids.length > 1 && <div className="opts cuts">{CUTS.map((p) => <button type="button" className="chip" key={p} aria-current={price === cut(p)} onClick={() => { setError(""); setF({ ...f, price: String(cut(p)) }); }}>−{p}%: {money(cut(p))}</button>)}</div>}</div>
        </fieldset>
        <fieldset><legend>3. Əlavə (istəyə görə)</legend>
          <div className="shots">{cover ? <div className="shot"><img src={imageUrl(cover)} alt="Dəstin şəkli" /><button type="button" className="sb" aria-label="Şəkli sil" onClick={() => setCover(null)}><Trash2 /></button></div>
            : <label className="shot add"><ImagePlus /><span>Dəstin şəkli</span><input type="file" accept="image/*" disabled={!!busy} onChange={(e) => { const t = e.target; pick(t.files?.[0]).finally(() => { t.value = ""; }); }} /></label>}</div>
          <p className="mut">Şəkil qoymasan, malların şəkilləri birlikdə görünəcək.</p>
          <label>Təsvir<textarea value={f.description} onChange={set("description")} rows={3} maxLength={2000} /></label>
          <label>Vəziyyət<select value={f.status} onChange={set("status")}>{Object.entries(PRODUCT_STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
        </fieldset>
      </div>
      <aside className="box setprev"><span className="lb">Müştəri belə görəcək</span>
        <div className="card"><span className="ph">{chosen.length || cover ? <Collage cover={cover} images={chosen.map((g) => g.image)} /> : <span className="mut">Mal seç</span>}{good && <span className="badge">Dəst −{Math.round((1 - price / full) * 100)}%</span>}</span>
          <span className="nm">{f.name || "Dəstin adı"}</span><span className="pr">{good ? <>{money(price)}<s>{money(full)}</s></> : money(full)}</span></div>
        {chosen.length > 0 && <div className="tot">{chosen.map((g) => <div className="ln" key={g.id}><span>{g.name}</span><span className="nw">{money(g.price)}</span></div>)}{good && <div className="ln"><b className="state">Müştərinin qazancı</b><b className="state nw">{money(full - price)}</b></div>}</div>}
        {error && <p className="err" role="alert">{error}</p>}
        <button className="btn wide" disabled={!!busy}>{busy || "Dəsti yadda saxla"}</button>
      </aside>
    </form>
  );
}
