"use client";
import { ChevronLeft, LayoutGrid } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { categoryHref } from "@/lib/links";
import type { Category } from "@/lib/types";
import { CategoryArt } from "./CategoryArt";

const OPEN = "sedmark-open-catalog";
export const openCatalog = () => window.dispatchEvent(new Event(OPEN));
export const OpenCatalog = () => <button className="chip cat0" onClick={openCatalog}><LayoutGrid />Kataloq</button>;
/** Kompüterdə iki sütun, telefonda şəkilli plitələr, sonra alt kateqoriyalar. */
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
    <dialog ref={ref} className={sub ? "cat sub" : "cat"} aria-label="Kateqoriyalar" onClick={(e) => { if (e.target === ref.current) close(); }}>
      <ul className="mains">{mains.map((c) => <li key={c.id}><button aria-current={c.id === active} onMouseEnter={() => setActive(c.id)} onFocus={() => setActive(c.id)} onClick={() => { setActive(c.id); setSub(true); }}><CategoryArt name={c.name} /><span>{c.name}</span></button></li>)}</ul>
      {current && <div className="catr">
        <h2><CategoryArt name={current.name} />{current.name}</h2>
        <ul>
          <li><Link href={categoryHref(current, categories)} onClick={close}><b>Hamısına bax</b></Link></li>
          {categories.filter((c) => c.parent_id === current.id).map((c) => <li key={c.id}><Link href={categoryHref(c, categories)} onClick={close}>{c.name}</Link></li>)}
        </ul>
      </div>}
      {sub ? <button className="catback" onClick={() => setSub(false)}><ChevronLeft />Bütün kateqoriyalar</button> : <b className="cattitle">Kateqoriyalar</b>}
      <button className="x catx" aria-label="Bağla" onClick={close}>×</button>
    </dialog>
  );
}
