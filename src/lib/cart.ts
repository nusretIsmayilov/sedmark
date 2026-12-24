"use client";
import { useSyncExternalStore } from "react";

/** Tək mal və ya dəst. Dəstdə variants: hər maldan seçilmiş rəng və ölçü. */
export type CartItem = { variant_id: string; qty: number } | { bundle_id: string; variants: string[]; qty: number };
/** key: idempotency açarı. Səbət dəyişəndə yenilənir, eyni səbət iki dəfə göndərilsə, bir sifariş yaranır. */
export type Cart = { key: string; items: CartItem[] };
const KEY = "sedmark-cart", EMPTY: Cart = { key: "", items: [] };
let raw: string | null = null, cached = EMPTY;
const listeners = new Set<() => void>();
export const itemKey = (i: CartItem) => ("bundle_id" in i ? `${i.bundle_id}:${[...i.variants].sort().join(",")}` : i.variant_id);
export const itemVariants = (i: CartItem) => ("bundle_id" in i ? i.variants : [i.variant_id]);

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
function write(items: CartItem[]) {
  const next = { key: crypto.randomUUID(), items };
  try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { cached = next; }
  listeners.forEach((l) => l());
}
export const setQty = (key: string, qty: number) =>
  write(read().items.flatMap((i) => (itemKey(i) !== key ? [i] : qty > 0 ? [{ ...i, qty: Math.min(qty, 20) }] : [])));
function add(item: CartItem) {
  const items = read().items, old = items.find((i) => itemKey(i) === itemKey(item));
  if (old) setQty(itemKey(item), old.qty + 1); else write([...items, item]);
}
export const addToCart = (variant_id: string) => add({ variant_id, qty: 1 });
export const addSetToCart = (bundle_id: string, variants: string[]) => add({ bundle_id, variants, qty: 1 });
export const clearCart = () => write([]);
export const useCart = () =>
  useSyncExternalStore((l) => {
    listeners.add(l); window.addEventListener("storage", l);
    return () => { listeners.delete(l); window.removeEventListener("storage", l); };
  }, read, () => EMPTY);
