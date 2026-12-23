"use client";
import { useEffect } from "react";

/** Kompüterdə məhsul kartları siçanın ardınca 3D əyilir. Hərəkəti azaltmaq seçilibsə, işləmir. */
export function Tilt() {
  useEffect(() => {
    if (!matchMedia("(hover:hover) and (prefers-reduced-motion:no-preference)").matches) return;
    let el: HTMLElement | null = null;
    const off = () => { if (el) el.style.transform = ""; el = null; };
    const move = (e: PointerEvent) => {
      const t = (e.target as Element).closest?.<HTMLElement>("[data-tilt]") ?? null;
      if (t !== el) off();
      if (!t) return;
      el = t;
      const r = t.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
      t.style.transform = `perspective(800px) rotateY(${(x * 14).toFixed(1)}deg) rotateX(${(-y * 14).toFixed(1)}deg) scale(1.02)`;
    };
    document.addEventListener("pointermove", move, { passive: true });
    document.addEventListener("pointerleave", off);
    return () => { document.removeEventListener("pointermove", move); document.removeEventListener("pointerleave", off); };
  }, []);
  return null;
}
