"use client";
import { Bell as BellIcon, BellRing } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { dateTime } from "@/lib/format";
import { browserDb } from "@/lib/supabase/client";
import { useScript } from "./Script";

type Note = { id: number; title: string; body: string; link: string; urgent: boolean; created_at: string; read_at: string | null };
/** Bildirişlər: hər 15 saniyədə yoxlanır. Təcili olan (məs. ləğv) ekranda bağlanana qədər qalır. */
export function Bell() {
  const router = useRouter(), t = useScript();
  const [notes, setNotes] = useState<Note[]>([]);
  const panel = useRef<HTMLDialogElement>(null), alarm = useRef<HTMLDialogElement>(null), last = useRef<number | null>(null);
  const load = useCallback(async () => {
    if (document.visibilityState !== "visible") return;
    const { data } = await browserDb().from("notifications").select("id, title, body, link, urgent, created_at, read_at").order("id", { ascending: false }).limit(30);
    if (!data) return;
    const top = data[0]?.id ?? 0;
    if (last.current !== null && top > last.current) { router.refresh(); navigator.vibrate?.(data[0].urgent ? [300, 150, 300, 150, 300] : 120); }
    last.current = top;
    setNotes(data);
  }, [router]);
  useEffect(() => {
    const first = setTimeout(load, 0), t = setInterval(load, 15_000);
    document.addEventListener("visibilitychange", load);
    return () => { clearTimeout(first); clearInterval(t); document.removeEventListener("visibilitychange", load); };
  }, [load]);
  const urgent = notes.find((n) => n.urgent && !n.read_at), unread = notes.filter((n) => !n.read_at).length;
  useEffect(() => {
    if (urgent && !alarm.current?.open) alarm.current?.showModal();
    if (!urgent) alarm.current?.close();
  }, [urgent]);
  async function read(ids: number[]) {
    const now = new Date().toISOString();
    setNotes((l) => l.map((n) => (ids.includes(n.id) ? { ...n, read_at: n.read_at ?? now } : n)));
    if (ids.length) await browserDb().from("notifications").update({ read_at: now }).in("id", ids).is("read_at", null);
  }
  return t(
    <>
      <button className="ico" aria-label={`Bildirişlər: ${unread} yeni`} onClick={() => panel.current?.showModal()}><BellIcon />{unread > 0 && <b>{unread}</b>}</button>
      <dialog ref={panel} className="notes" aria-label="Bildirişlər" onClose={() => read(notes.filter((n) => !n.read_at && !n.urgent).map((n) => n.id))} onClick={(e) => { if (e.target === panel.current) panel.current?.close(); }}>
        <div className="notesh"><h2>Bildirişlər</h2><button className="x" aria-label="Bağla" onClick={() => panel.current?.close()}>×</button></div>
        {!notes.length && <p className="mut">Hələ bildiriş yoxdur.</p>}
        {notes.map((n) => <Link key={n.id} href={n.link} className={`noteit${n.read_at ? "" : " new"}${n.urgent ? " urg" : ""}`} onClick={() => panel.current?.close()}><b>{n.title}</b>{n.body && <span>{n.body}</span>}<small className="mut">{dateTime(n.created_at)}</small></Link>)}
      </dialog>
      <dialog ref={alarm} className="alert" aria-label="Təcili bildiriş" onCancel={(e) => e.preventDefault()}>
        {urgent && <div className="alertb" role="alert"><span className="alerti danger"><BellRing /></span><h2>{urgent.title}</h2><p>{urgent.body}</p>
          <div className="alertx"><button className="btn danger" onClick={() => { read([urgent.id]); router.push(urgent.link); }}>Başa düşdüm</button></div></div>}
      </dialog>
    </>
  );
}
