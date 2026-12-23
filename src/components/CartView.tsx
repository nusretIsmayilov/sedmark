"use client";
/* eslint-disable @next/next/no-img-element */
import { Banknote, CreditCard, LocateFixed, MapPinCheck, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { addressAt, getCartLines, placeOrder } from "@/app/cart/actions";
import { clearCart, setQty, useCart } from "@/lib/cart";
import { imageUrl, money, STANDARD } from "@/lib/format";
import type { CartLine, State, Zone } from "@/lib/types";
import { ActionForm } from "./ActionForm";

export function CartView({ zones, name, phone }: { zones: Zone[]; name: string; phone: string }) {
  const router = useRouter();
  const cart = useCart();
  const ids = cart.items.map((i) => i.variant_id).sort().join(",");
  const [loaded, setLoaded] = useState<{ ids: string; lines: CartLine[]; failed?: boolean } | null>(null);
  const [zoneId, setZoneId] = useState(zones[0]?.id);
  const [form, setForm] = useState({ name, phone, address: "", note: "", payment: "cash" });
  const [geo, setGeo] = useState<{ lat: number; lng: number } | null>(null);
  const [geoMsg, setGeoMsg] = useState("");
  async function submit(s: State, f: FormData): Promise<State> {
    const result = await placeOrder(s, f);
    if (result?.ok) { clearCart(); router.push("/orders?yeni=1"); }
    else if (ids) getCartLines(ids.split(",")).then((lines) => setLoaded({ ids, lines })).catch(() => {});
    return result;
  }
  function locate() {
    if (!navigator.geolocation) return setGeoMsg("Bu cihaz yeri təyin edə bilmir. Ünvanı yaz.");
    setGeoMsg("Yerin təyin olunur…");
    navigator.geolocation.getCurrentPosition(async ({ coords }) => {
      const lat = coords.latitude, lng = coords.longitude;
      setGeo({ lat, lng });
      const found = await addressAt(lat, lng).catch(() => "");
      if (found) setForm((x) => ({ ...x, address: found }));
      setGeoMsg(`Yerin tapıldı (${Math.round(coords.accuracy)} m dəqiqlik). ${found ? "Blok, mərtəbə və mənzili əlavə et." : "Küçə, ev və mənzili yaz."}`);
    }, (e) => setGeoMsg(e.code === 1 ? "Yerə icazə verilmədi. Brauzerdə icazə ver və ya ünvanı yaz." : "Yer tapılmadı. Ünvanı yaz."), { enableHighAccuracy: true, timeout: 12000 });
  }
  useEffect(() => {
    if (!ids) return;
    let live = true;
    getCartLines(ids.split(",")).then((lines) => live && setLoaded({ ids, lines })).catch(() => live && setLoaded({ ids, lines: [], failed: true }));
    return () => { live = false; };
  }, [ids]);

  if (!cart.items.length) return <div className="empty"><p>Səbət boşdur.</p><Link className="btn" href="/">Məhsullara bax</Link></div>;
  if (!loaded) return <p className="mut">Yüklənir…</p>;
  if (loaded.failed) return <p className="err" role="alert">Səbət yüklənmədi. Səhifəni yenilə.</p>;
  const lines = cart.items.map((i) => ({ ...i, line: loaded.lines.find((l) => l.variant_id === i.variant_id) }));
  const bad = loaded.ids !== ids || lines.some((l) => !l.line || l.line.stock < l.qty);
  const subtotal = lines.reduce((a, l) => a + (l.line?.price ?? 0) * l.qty, 0);
  const zone = zones.find((z) => z.id === zoneId);
  const bind = (k: "name" | "phone" | "address" | "note") => ({ name: k, value: form[k], onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setForm({ ...form, [k]: e.target.value }) });
  return (
    <>
      {lines.map(({ variant_id, qty, line }) => (
        <div className="ci" key={variant_id}>
          <div className="ph sq">{line?.image && <img src={imageUrl(line.image)} alt="" />}</div>
          <div>
            {line ? <><Link href={`/product/${line.product_id}`}><b>{line.name}</b></Link><div className="mut">{[line.color, line.size].filter((x) => x !== STANDARD).join(", ")}</div></> : <b className="err">Bu mal artıq satışda deyil</b>}
            {line && line.stock < qty && <div className="err">{line.stock ? `Yalnız ${line.stock} ədəd qalıb` : "Stokda qalmayıb"}</div>}
            <div className="qty">
              {line && <><button aria-label="Azalt" onClick={() => setQty(variant_id, qty - 1)}>−</button><span>{qty}</span><button aria-label="Artır" disabled={qty >= line.stock || qty >= 20} onClick={() => setQty(variant_id, qty + 1)}>+</button></>}
              <button className="rm" onClick={() => setQty(variant_id, 0)}><Trash2 />Sil</button>
            </div>
          </div>
          <b className="nw">{line && money(line.price * qty)}</b>
        </div>
      ))}
      <ActionForm action={submit} className="form box" submit="Sifariş ver" disabled={bad} confirm={{ title: "Sifarişi təsdiq edirsən?", text: `${lines.length} mal, ${zone?.name}: ${form.address || "ünvan"}. Qapıda ödəniləcək: ${money(subtotal + (zone?.fee ?? 0))}, ${form.payment === "card" ? "kartla" : "nağd"}.`, yes: "Bəli, sifariş ver" }}>
        <h2>Çatdırılma</h2><input type="hidden" name="lat" value={geo?.lat ?? ""} /><input type="hidden" name="lng" value={geo?.lng ?? ""} />
        <input type="hidden" name="key" value={cart.key} /><input type="hidden" name="items" value={JSON.stringify(cart.items)} />
        <input type="hidden" name="zone" value={zoneId} /><input type="hidden" name="payment" value={form.payment} />
        <label>Ad, soyad<input {...bind("name")} autoComplete="name" minLength={2} required /></label>
        <label>Telefon<input {...bind("phone")} type="tel" autoComplete="tel" placeholder="050 555 12 34" required /></label>
        <label>Zona<select value={zoneId} onChange={(e) => setZoneId(+e.target.value)}>{zones.map((z) => <option key={z.id} value={z.id}>{z.name} ({money(z.fee)})</option>)}</select></label>
        <div className="addr"><label>Ünvan<textarea {...bind("address")} rows={2} minLength={6} placeholder="Rayon, küçə, ev, mənzil" required /></label>
          <button type="button" className="btn ghost" onClick={locate}>{geo ? <MapPinCheck /> : <LocateFixed />}{geo ? "Yerimi yenilə" : "Olduğum yeri götür"}</button>{geoMsg && <p className="mut" role="status">{geoMsg}</p>}</div>
        <div><span className="lb">Qapıda ödəniş</span><div className="seg" role="group" aria-label="Qapıda ödəniş">{([["cash", "Nağd", <Banknote key="c" />], ["card", "Kartla", <CreditCard key="k" />]] as const).map(([k, l, ic]) => <button type="button" key={k} aria-pressed={form.payment === k} onClick={() => setForm({ ...form, payment: k })}>{ic}{l}</button>)}</div></div>
        <label>Qeyd, istəyə görə<input {...bind("note")} /></label>
        <div className="tot"><div className="ln"><span>Məhsullar</span><span>{money(subtotal)}</span></div><div className="ln"><span>Çatdırılma, {zone?.name}</span><span>{money(zone?.fee ?? 0)}</span></div><div className="ln big"><span>Qapıda ödəniləcək</span><span>{money(subtotal + (zone?.fee ?? 0))}</span></div></div>
      </ActionForm>
    </>
  );
}
