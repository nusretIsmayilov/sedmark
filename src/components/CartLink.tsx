"use client";
import Link from "next/link";
import { useCart } from "@/lib/cart";

export function CartLink() {
  const n = useCart().items.reduce((a, i) => a + i.qty, 0);
  return <Link href="/cart" className="btn cartb">Səbət{n > 0 && <b>{n}</b>}</Link>;
}
