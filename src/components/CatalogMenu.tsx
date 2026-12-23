"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { Category } from "@/lib/types";

const OPEN = "sedmark-open-catalog";
/** Kompüterdə iki sütun, telefonda tam ekran: əsas kateqoriya, sonra alt kateqoriyalar. */
export function CatalogMenu({ categories }: { categories: Category[] }) {
  const ref = useRef<HTMLDialogElement>(null);
  const mains = categories.filter((c) => c.parent_id === null);
  const [active, setActive] = useState(mains[0]?.id);
  const [sub, setSub] = useState(false);
  useEffect(() => {
    const open = () => { setSub(false); if (!ref.current?.open) ref.current?.showModal(); };
    window.addEventListener(OPEN, open);
    return () => window.removeEventListener(OPEN, open);
  }, []);
  const close = () => ref.current?.close();
  const current = mains.find((c) => c.id === active);
  return (
    <>
      <button className="btn ghost catb" aria-haspopup="dialog" onClick={openCatalog}><i />Kataloq</button>
      <dialog ref={ref} className={sub ? "cat sub" : "cat"} aria-label="Kateqoriyalar" onClick={(e) => { if (e.target === ref.current) close(); }}>
        <ul className="mains">{mains.map((c) => <li key={c.id}><button aria-current={c.id === active} onMouseEnter={() => setActive(c.id)} onFocus={() => setActive(c.id)} onClick={() => { setActive(c.id); setSub(true); }}>{c.name}</button></li>)}</ul>
        {current && <div className="catr">
          <h2>{current.name}</h2>
          <ul>
            <li><Link href={`/?cat=${current.id}`} onClick={close}><b>Hamısına bax</b></Link></li>
            {categories.filter((c) => c.parent_id === current.id).map((c) => <li key={c.id}><Link href={`/?cat=${c.id}`} onClick={close}>{c.name}</Link></li>)}
          </ul>
        </div>}
        {sub && <button className="catback" onClick={() => setSub(false)}>‹ Bütün kateqoriyalar</button>}
        <button className="catx" aria-label="Bağla" onClick={close}>×</button>
      </dialog>
    </>
  );
}
const openCatalog = () => window.dispatchEvent(new Event(OPEN));
export const OpenCatalog = () => <button onClick={openCatalog}>Bütün kateqoriyalar</button>;
