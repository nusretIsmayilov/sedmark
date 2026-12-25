"use client";
/* eslint-disable @next/next/no-img-element */
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { imageUrl } from "@/lib/format";

export type Shot = { path: string; name: string };
const BIG = 2.4;
/** Şəkil tam ekranda, kəsilmədən. Sürüşdürmək növbəti şəkli, toxunmaq yaxınlaşdırmanı açır. */
export function Lightbox({ shots, start, onClose }: { shots: Shot[]; start: number; onClose: () => void }) {
  const box = useRef<HTMLDialogElement>(null), strip = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState(start), [big, setBig] = useState(false);
  useEffect(() => {
    box.current?.showModal();
    const s = strip.current!;
    s.scrollLeft = start * s.clientWidth;
  }, [start]);
  const go = (i: number) => { setBig(false); strip.current?.scrollTo({ left: i * strip.current.clientWidth, behavior: "smooth" }); };
  function zoom(e: React.MouseEvent<HTMLDivElement>) {
    const el = e.currentTarget, r = el.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
    setBig(!big);
    // Toxunulan yer ekranda qalsın
    if (!big) requestAnimationFrame(() => el.scrollTo(x * BIG - x, y * BIG - y));
  }
  return (
    <dialog ref={box} className="lbox" aria-label="Şəkil" onClose={onClose} onKeyDown={(e) => { if (e.key === "ArrowRight" && at < shots.length - 1) go(at + 1); if (e.key === "ArrowLeft" && at) go(at - 1); }}>
      <div className={big ? "lstrip big" : "lstrip"} ref={strip} onScroll={(e) => { if (e.target === e.currentTarget && !big) setAt(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth)); }}>
        {shots.map((s, i) => <div key={s.path + i} className={big && i === at ? "lshot on" : "lshot"} onClick={zoom}><img src={imageUrl(s.path)} alt={s.name} loading={Math.abs(i - start) < 2 ? "eager" : "lazy"} /></div>)}
      </div>
      <p className="lcap"><b>{shots[at]?.name}</b>{shots.length > 1 && <span>{at + 1} / {shots.length}</span>}</p>
      <button className="lx" aria-label="Bağla" onClick={() => box.current?.close()}><X /></button>
      {at > 0 && <button className="lnav prev" aria-label="Əvvəlki şəkil" onClick={() => go(at - 1)}><ChevronLeft /></button>}
      {at < shots.length - 1 && <button className="lnav next" aria-label="Növbəti şəkil" onClick={() => go(at + 1)}><ChevronRight /></button>}
    </dialog>
  );
}
