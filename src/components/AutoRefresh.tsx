"use client";
import { useRouter } from "next/navigation";
import { useEffect } from "react";

/** Bildiriş sistemi olana qədər: açıq səhifə hər 30 saniyədə yenilənir. */
export function AutoRefresh() {
  const router = useRouter();
  useEffect(() => {
    const t = setInterval(() => { if (document.visibilityState === "visible") router.refresh(); }, 30_000);
    return () => clearInterval(t);
  }, [router]);
  return null;
}
