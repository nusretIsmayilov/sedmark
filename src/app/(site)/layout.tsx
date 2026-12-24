import { ShopperShell } from "@/components/ShopperShell";

/** Kataloq: statik (SSG/ISR). Burada və bu qovluqda cookie, headers və getUser istifadə etmə, axtar səhifəsindən başqa. */
export default function Layout({ children }: { children: React.ReactNode }) {
  return <ShopperShell>{children}</ShopperShell>;
}
