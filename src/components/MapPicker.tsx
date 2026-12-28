"use client";
import "leaflet/dist/leaflet.css";
import type { Map as LMap } from "leaflet";
import { LocateFixed, MapPin, Search } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { addressAt, findPlaces, type Place } from "@/app/(app)/cart/actions";

/** Xəritə pəncərəsi: sancaq ortada durur, müştəri xəritəni altında sürüşdürür. */
export function MapPicker({ start, onPick, onClose }: { start: { lat: number; lng: number } | null; onPick: (p: { lat: number; lng: number }, address: string) => void; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null), box = useRef<HTMLDivElement>(null), map = useRef<LMap>(null), asked = useRef(0);
  const [address, setAddress] = useState(""), [busy, setBusy] = useState(true), [msg, setMsg] = useState("");
  const [q, setQ] = useState(""), [found, setFound] = useState<Place[] | null>(null);
  const [first] = useState(start);
  const lookup = useCallback(async () => {
    const c = map.current?.getCenter(), n = ++asked.current;
    if (!c) return;
    setBusy(true);
    const a = await addressAt(c.lat, c.lng).catch(() => "");
    if (n === asked.current) { setAddress(a); setBusy(false); }
  }, []);
  useEffect(() => {
    dialog.current?.showModal();
    let m: LMap | null = null, gone = false, t: ReturnType<typeof setTimeout>;
    import("leaflet").then(({ default: L }) => {
      if (gone || !box.current) return;
      m = map.current = L.map(box.current, { zoomControl: false }).setView(first ? [first.lat, first.lng] : [40.4093, 49.8671], first ? 17 : 12);
      L.control.zoom({ position: "bottomright", zoomInTitle: "Yaxınlaşdır", zoomOutTitle: "Uzaqlaşdır" }).addTo(m);
      m.attributionControl.setPrefix(false);
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19, attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' }).addTo(m);
      const later = () => { clearTimeout(t); setBusy(true); t = setTimeout(lookup, 700); };
      m.on("moveend", later); later();
    }).catch(() => setMsg("Xəritə açılmadı. İnterneti yoxla və ya ünvanı yaz."));
    return () => { gone = true; clearTimeout(t); m?.remove(); map.current = null; };
  }, [first, lookup]);
  function mine() {
    if (!navigator.geolocation) return setMsg("Bu cihaz yeri təyin edə bilmir.");
    setMsg("Yerin təyin olunur…");
    navigator.geolocation.getCurrentPosition(({ coords }) => { setMsg(""); map.current?.setView([coords.latitude, coords.longitude], 17); },
      (e) => setMsg(e.code === 1 ? "Yerə icazə verilmədi. Xəritədə özün tap." : "Yer tapılmadı. Xəritədə özün tap."), { enableHighAccuracy: true, timeout: 12000 });
  }
  async function search() {
    if (q.trim().length < 3) return;
    setMsg("Axtarılır…");
    const list = await findPlaces(q).catch(() => []);
    setMsg(""); setFound(list);
  }
  const pick = () => { const c = map.current?.getCenter(); if (c) onPick({ lat: +c.lat.toFixed(6), lng: +c.lng.toFixed(6) }, busy ? "" : address); };
  return (
    <dialog ref={dialog} className="mapd" aria-label="Xəritədən seç" onClose={onClose}>
      <div className="maph"><h2>Xəritədən seç</h2><button type="button" className="x" aria-label="Bağla" onClick={() => dialog.current?.close()}>×</button></div>
      <div className="mapq" role="search"><input type="search" value={q} onChange={(e) => { setQ(e.target.value); setFound(null); }} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); search(); } }} placeholder="Küçə, metro, məhəllə" aria-label="Xəritədə axtar" /><button type="button" className="btn" onClick={search} aria-label="Axtar"><Search /></button>
        {found && <div className="mapr">{!found.length && <p className="mut">Tapılmadı. Xəritəni əl ilə sürüşdür.</p>}{found.map((p) => <button type="button" key={`${p.lat}${p.lng}`} onClick={() => { map.current?.setView([p.lat, p.lng], 17); setFound(null); }}><MapPin />{p.name}</button>)}</div>}</div>
      <div className="mapw"><div ref={box} className="mapb" /><span className="mappin" aria-hidden="true"><MapPin /></span>
        <button type="button" className="ico mapme" aria-label="Olduğum yer" onClick={mine}><LocateFixed /></button></div>
      <div className="mapf"><p role="status">{msg || (busy ? "Ünvan oxunur…" : address || "Ünvan tapılmadı, amma nöqtə kuryerə gedəcək.")}</p><small className="mut">Sancaq qapının üstündə olana qədər xəritəni sürüşdür.</small><button type="button" className="btn wide" onClick={pick}>Bu yeri seç</button></div>
    </dialog>
  );
}
