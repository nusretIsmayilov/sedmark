"use client";
import { ImagePlus } from "lucide-react";
import { useState } from "react";
import { savePhoto } from "@/app/(app)/profile/actions";
import { shrink } from "@/lib/image";
import { browserDb } from "@/lib/supabase/client";
import { Avatar } from "./Avatar";
import { useScript } from "./Script";

/** Kuryerin şəkli: seçən kimi yadda qalır, ayrıca düymə yoxdur. */
export function PhotoForm({ userId, name, path }: { userId: string; name: string; path: string | null }) {
  const t = useScript(), [photo, setPhoto] = useState(path), [busy, setBusy] = useState(false), [msg, setMsg] = useState<{ error?: string; ok?: string }>({});
  async function save(next: string | null) {
    const res = await savePhoto(next);
    if (!res?.error) setPhoto(next);
    setMsg(res ?? {});
  }
  async function pick(file?: File) {
    if (!file) return;
    setBusy(true); setMsg({});
    try {
      const to = `${userId}/${crypto.randomUUID()}.jpg`;
      const { error } = await browserDb().storage.from("avatars").upload(to, await shrink(file, 400, true), { contentType: "image/jpeg", cacheControl: "31536000" });
      if (error) throw error;
      await save(to);
    } catch { setMsg({ error: "Şəkil yüklənmədi. Başqa şəkil seç." }); }
    setBusy(false);
  }
  async function clear() { setBusy(true); try { await save(null); } catch { setMsg({ error: "Şəkil silinmədi. Yenidən yoxla." }); } setBusy(false); }
  return t(
    <div className="form box photo">
      <label className="logopick">{Avatar({ name, path: photo, size: 88, bucket: "avatars" })}<span><b><ImagePlus />{busy ? "Yüklənir…" : photo ? "Şəkli dəyiş" : "Profil şəklini seç"}</b><small className="mut">Üzün aydın görünsün. Müştəri qapıda səni tanıyacaq.</small></span><input type="file" accept="image/*" aria-label="Profil şəkli" disabled={busy} onChange={(e) => { pick(e.target.files?.[0]); e.target.value = ""; }} /></label>
      {photo && <button type="button" className="btn ghost" disabled={busy} onClick={clear}>Şəkli sil</button>}
      {msg.error && <p className="err" role="alert">{msg.error}</p>}{msg.ok && <p className="okmsg" role="status">{msg.ok}</p>}
    </div>
  );
}
