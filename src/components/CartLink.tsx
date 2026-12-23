"use client";
import { ShoppingCart } from "lucide-react";
import Link from "next/link";
import { useCart } from "@/lib/cart";

export function CartCount() {
  const n = useCart().items.reduce((a, i) => a + i.qty, 0);
  return n > 0 ? <b>{n}</b> : null;
}
export const CartLink = () => <Link href="/cart" className="ico" aria-label="Səbət"><ShoppingCart /><CartCount /></Link>;
