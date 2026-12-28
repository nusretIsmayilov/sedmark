"use client";
/* eslint-disable @next/next/no-img-element */
import { Banknote, CreditCard, LocateFixed, Map as MapIcon, MapPinCheck, Trash2, Undo2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { addressAt, getCartLines, getCartSets, placeOrder } from "@/app/(app)/cart/actions";
import { type CartItem, clearCart, itemKey, itemVariants, setQty, useCart } from "@/lib/cart";
import { bundleHref, productHref } from "@/lib/links";
import { imageUrl, itemLabel, money, STANDARD } from "@/lib/format";
import type { CartLine, CartSet, State, Zone } from "@/lib/types";
import dynamic from "next/dynamic";
import { ActionForm } from "./ActionForm";
import { Collage } from "./BundleCard";

const MapPicker = dynamic(() => import("./MapPicker").then((m) => m.MapPicker), { ssr: false });
const load = async (items: CartItem[]) => {
  const [lines, sets] = await Promise.all([getCartLines([...new Set(items.flatMap(itemVariants))]), getCartSets([...new Set(items.flatMap((i) => ("bundle_id" in i ? [i.bundle_id] : [])))])]);
  return { lines, sets };
};

export function CartView({ zones, name, phone }: { zones: Zone[]; name: string; phone: string }) {
  const router = useRouter();
  const cart = useCart();
  const ids = cart.items.map(itemKey).sort().join("|");
  const [loaded, setLoaded] = useState<{ ids: string; lines: CartLine[]; sets: CartSet[]; failed?: boolean } | null>(null);
  const [zoneId, setZoneId] = useState(zones[0]?.id);
  const [form, setForm] = useState({ name, phone, address: "", note: "", payment: "cash" });
  const [geo, setGeo] = useState<{ lat: number; lng: number } | null>(null);
  const [geoMsg, setGeoMsg] = useState(""), [map, setMap] = useState(false);
  /** Nöqtə seçiləndə ünvan və (ünvanda adı varsa) zona özü dolur. */
  function point(p: { lat: number; lng: number }, found: string) {
    setGeo(p);
    if (!found) return;
    setForm((x) => ({ ...x, address: found }));
    const z = [...zones].reverse().find((z) => found.toLocaleLowerCase("az").includes(z.name.toLocaleLowerCase("az")));
    if (z) setZoneId(z.id);
  }
  async function submit(s: State, f: FormData): Promise<State> {
    const result = await placeOrder(s, f);
    if (result?.ok) { clearCart(); router.push("/orders?yeni=1"); }
    else if (ids) load(cart.items).then((d) => setLoaded({ ids, ...d })).catch(() => {});
    return result;
  }
  function locate() {
    if (!navigator.geolocation) return setGeoMsg("Bu cihaz yeri təyin edə bilmir. Ünvanı yaz.");
    setGeoMsg("Yerin təyin olunur…");
    navigator.geolocation.getCurrentPosition(async ({ coords }) => {
      const lat = coords.latitude, lng = coords.longitude;
      const found = await addressAt(lat, lng).catch(() => "");
      point({ lat, lng }, found);
      setGeoMsg(`Yerin tapıldı (${Math.round(coords.accuracy)} m dəqiqlik). ${found ? "Blok, mərtəbə və mənzili əlavə et." : "Küçə, ev və mənzili yaz."}`);
    }, (e) => setGeoMsg(e.code === 1 ? "Yerə icazə verilmədi. Brauzerdə icazə ver və ya ünvanı yaz." : "Yer tapılmadı. Ünvanı yaz."), { enableHighAccuracy: true, timeout: 12000 });
  }
  useEffect(() => {
    if (!ids) return;
    let live = true;
    load(cart.items).then((d) => live && setLoaded({ ids, ...d })).catch(() => live && setLoaded({ ids, lines: [], sets: [], failed: true }));
    return () => { live = false; };
    // Yalnız mallar dəyişəndə; say dəyişəndə yenidən yükləmirik
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ids]);

  if (!cart.items.length) return <div className="empty"><p>Səbət boşdur.</p><Link className="btn" href="/">Məhsullara bax</Link></div>;
  if (!loaded) return <p className="mut">Yüklənir…</p>;
  if (loaded.failed) return <p className="err" role="alert">Səbət yüklənmədi. Səhifəni yenilə.</p>;
  // Eyni mal həm tək, həm dəstdə ola bilər: stok birlikdə sayılır
  const need = new Map<string, number>();
  cart.items.forEach((i) => itemVariants(i).forEach((v) => need.set(v, (need.get(v) ?? 0) + i.qty)));
  const lines = cart.items.map((item) => {
    const parts = itemVariants(item).map((v) => loaded.lines.find((l) => l.variant_id === v)), set = "bundle_id" in item ? loaded.sets.find((b) => b.id === item.bundle_id) : null;
    // Mağaza dəstin mallarını dəyişibsə, köhnə seçim keçərli deyil
    const same = set === null || (!!set && set.products.length === parts.length && set.products.every((p) => parts.some((l) => l?.product_id === p)));
    const ok = same && parts.every(Boolean), all = parts.flatMap((l) => l ?? []);
    const left = ok ? Math.min(...all.map((l) => l.stock - need.get(l.variant_id)!)) : 0;
    return { key: itemKey(item), qty: item.qty, set, parts: all, ok, left, price: set ? set.price : all[0]?.price ?? 0 };
  });
  const bad = loaded.ids !== ids || lines.some((l) => !l.ok || l.left < 0);
  const subtotal = lines.reduce((a, l) => a + (l.ok ? l.price * l.qty : 0), 0);
  const zone = zones.find((z) => z.id === zoneId);
  const bind = (k: "name" | "phone" | "address" | "note") => ({ name: k, value: form[k], onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setForm({ ...form, [k]: e.target.value }) });
  return (
    <>
      {map && <MapPicker start={geo} onClose={() => setMap(false)} onPick={(p, a) => { point(p, a); setMap(false); setGeoMsg(`Nöqtə seçildi, kuryerə gedəcək. ${a ? "Blok, mərtəbə və mənzili əlavə et." : "Küçə, ev və mənzili yaz."}`); }} />}
      {lines.map(({ key, qty, set, parts, ok, left, price }) => { const line = parts[0]; return (
        <div className="ci" key={key}>
          <div className="ph sq">{set ? <Collage cover={set.image} images={parts.map((l) => l.image)} /> : line?.image && <img src={imageUrl(line.image)} alt="" />}</div>
          <div>
            {!ok ? <b className="err">Bu {set === null ? "mal" : "dəst"} artıq satışda deyil</b> : set ? <><Link href={bundleHref(set)}><b>{set.name}</b></Link> <span className="settag">Dəst</span>{parts.map((l) => <div className="mut" key={l.variant_id}>{itemLabel({ ...l, product_name: l.name })}</div>)}</>
              : <><Link href={productHref({ id: line.product_id, name: line.name })}><b>{line.name}</b></Link><div className="mut">{[line.color, line.size].filter((x) => x !== STANDARD).join(", ")}</div></>}
            {ok && left < 0 && <div className="err">{left + qty > 0 ? `Yalnız ${left + qty} ədəd qalıb` : "Stokda qalmayıb"}</div>}
            <div className="qty">
              {ok && <><button aria-label="Azalt" onClick={() => setQty(key, qty - 1)}>−</button><span>{qty}</span><button aria-label="Artır" disabled={left < 1 || qty >= 20} onClick={() => setQty(key, qty + 1)}>+</button></>}
              <button className="rm" onClick={() => setQty(key, 0)}><Trash2 />Sil</button>
            </div>
          </div>
          <b className="nw">{ok && money(price * qty)}</b>
        </div>); })}
      {lines.some((l) => l.ok && l.set) && <p className="hintb"><Undo2 />Dəstdən bir malı qapıda qaytarsan, qalanları ayrıca qiymətinə olur.</p>}
      <ActionForm action={submit} className="form box" submit="Sifariş ver" disabled={bad} confirm={{ title: "Sifarişi təsdiq edirsən?", text: `${cart.items.reduce((a, i) => a + itemVariants(i).length * i.qty, 0)} mal, ${zone?.name}: ${form.address || "ünvan"}. Qapıda ödəniləcək: ${money(subtotal + (zone?.fee ?? 0))}, ${form.payment === "card" ? "kartla" : "nağd"}.`, yes: "Bəli, sifariş ver" }}>
        <h2>Çatdırılma</h2><input type="hidden" name="lat" value={geo?.lat ?? ""} /><input type="hidden" name="lng" value={geo?.lng ?? ""} />
        <input type="hidden" name="key" value={cart.key} /><input type="hidden" name="items" value={JSON.stringify(cart.items)} />
        <input type="hidden" name="zone" value={zoneId} /><input type="hidden" name="payment" value={form.payment} />
        <label>Ad, soyad<input {...bind("name")} autoComplete="name" minLength={2} required /></label>
        <label>Telefon<input {...bind("phone")} type="tel" autoComplete="tel" placeholder="050 555 12 34" required /></label>
        <label>Zona<select value={zoneId} onChange={(e) => setZoneId(+e.target.value)}>{zones.map((z) => <option key={z.id} value={z.id}>{z.name} ({money(z.fee)})</option>)}</select></label>
        <div className="addr"><label>Ünvan<textarea {...bind("address")} rows={2} minLength={6} placeholder="Rayon, küçə, ev, mənzil" required /></label>
          <div className="geob"><button type="button" className="btn ghost" onClick={locate}><LocateFixed />Olduğum yeri götür</button><button type="button" className="btn ghost" onClick={() => setMap(true)}>{geo ? <MapPinCheck /> : <MapIcon />}{geo ? "Xəritədə düzəlt" : "Xəritədən seç"}</button></div>{geoMsg && <p className="mut" role="status">{geoMsg}</p>}</div>
        <div><span className="lb">Qapıda ödəniş</span><div className="seg" role="group" aria-label="Qapıda ödəniş">{([["cash", "Nağd", <Banknote key="c" />], ["card", "Kartla", <CreditCard key="k" />]] as const).map(([k, l, ic]) => <button type="button" key={k} aria-pressed={form.payment === k} onClick={() => setForm({ ...form, payment: k })}>{ic}{l}</button>)}</div></div>
        <label>Qeyd, istəyə görə<input {...bind("note")} /></label>
        <div className="tot"><div className="ln"><span>Məhsullar</span><span>{money(subtotal)}</span></div><div className="ln"><span>Çatdırılma, {zone?.name}</span><span>{money(zone?.fee ?? 0)}</span></div><div className="ln big"><span>Qapıda ödəniləcək</span><span>{money(subtotal + (zone?.fee ?? 0))}</span></div></div>
      </ActionForm>
    </>
  );
}
