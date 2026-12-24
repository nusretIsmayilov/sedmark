"use client";
import { ImagePlus } from "lucide-react";
import { useState } from "react";
import { saveStore } from "@/app/(app)/shop/actions";
import { shrink } from "@/lib/image";
import { browserDb } from "@/lib/supabase/client";
import type { Store } from "@/lib/types";
import { ActionForm } from "./ActionForm";
import { Avatar } from "./Avatar";

export function StoreForm({ store }: { store: Store }) {
  const [logo, setLogo] = useState(store.logo_path), [busy, setBusy] = useState(false), [error, setError] = useState("");
  const [f, setF] = useState({ name: store.name, spot: store.spot, phone: store.phone });
  const bind = (k: keyof typeof f) => ({ name: k, value: f[k], onChange: (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value }) });
  async function pick(file?: File) {
    if (!file) return;
    setBusy(true); setError("");
    try {
      const path = `${store.id}/logo-${crypto.randomUUID()}.jpg`;
      const { error } = await browserDb().storage.from("product-images").upload(path, await shrink(file, 400, true), { contentType: "image/jpeg", cacheControl: "31536000" });
      if (error) throw error;
      setLogo(path);
    } catch { setError("Şəkil yüklənmədi. Başqa şəkil seç."); }
    setBusy(false);
  }
  return (
    <ActionForm action={saveStore} submit="Mağazanı yadda saxla" className="form box" disabled={busy}>
      <h2>Mağazam</h2><input type="hidden" name="logo_path" value={logo ?? ""} />
      <label className="logopick"><Avatar name={f.name || "?"} path={logo} size={88} /><span><b><ImagePlus />{busy ? "Yüklənir…" : "Profil şəklini seç"}</b><small className="mut">Müştəri malın yanında görür. Seçəndən sonra yadda saxla.</small></span><input type="file" accept="image/*" disabled={busy} onChange={(e) => pick(e.target.files?.[0])} /></label>
      {error && <p className="err" role="alert">{error}</p>}
      <label>Mağazanın adı<input {...bind("name")} minLength={2} maxLength={80} required /></label>
      <label>Sədərəkdə yeri (müştəri görmür)<input {...bind("spot")} maxLength={80} required /></label>
      <label>Telefon (müştəri görmür)<input {...bind("phone")} type="tel" required /></label>
    </ActionForm>
  );
}
