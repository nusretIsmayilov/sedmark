"use client";
import { useSyncExternalStore } from "react";

/** key: idempotency açarı. Səbət dəyişəndə yenilənir, eyni səbət iki dəfə göndərilsə, bir sifariş yaranır. */
export type Cart = { key: string; items: { variant_id: string; qty: number }[] };
const KEY = "sedmark-cart", EMPTY: Cart = { key: "", items: [] };
let raw: string | null = null, cached = EMPTY;
const listeners = new Set<() => void>();

function read(): Cart {
  let now: string | null = null;
  try { now = localStorage.getItem(KEY); } catch { return cached; }
  if (now !== raw) {
    raw = now;
    try { cached = now ? JSON.parse(now) : EMPTY; } catch { cached = EMPTY; }
    if (!Array.isArray(cached?.items)) cached = EMPTY;
  }
  return cached;
}
function write(items: Cart["items"]) {
  const next = { key: crypto.randomUUID(), items };
  try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { cached = next; }
  listeners.forEach((l) => l());
}
export function setQty(variant_id: string, qty: number) {
  const items = read().items.filter((i) => i.variant_id !== variant_id || qty > 0)
    .map((i) => (i.variant_id === variant_id ? { ...i, qty: Math.min(qty, 20) } : i));
  if (qty > 0 && !items.some((i) => i.variant_id === variant_id)) items.push({ variant_id, qty: Math.min(qty, 20) });
  write(items);
}
export const addToCart = (id: string) => setQty(id, (read().items.find((i) => i.variant_id === id)?.qty ?? 0) + 1);
export const clearCart = () => write([]);
export const useCart = () =>
  useSyncExternalStore((l) => {
    listeners.add(l); window.addEventListener("storage", l);
    return () => { listeners.delete(l); window.removeEventListener("storage", l); };
  }, read, () => EMPTY);
