import type { Metadata, Viewport } from "next";
import "@fontsource-variable/archivo/wdth.css";
import "./globals.css";
import { Tilt } from "@/components/Tilt";
import { AREA, SITE } from "@/lib/site";

const description = `Sədərəkdəki mağazalardan onlayn sifariş: geyim, ayaqqabı, ev, texnika və daha çox. Qapıda yoxla, bəyənsən ödə. ${AREA}a çatdırılma.`;
export const metadata: Metadata = {
  metadataBase: new URL(SITE),
  title: { default: "Sedmark: Sədərək onlayn, qapıda yoxla, bəyənsən ödə", template: "%s | Sedmark" },
  description, applicationName: "Sedmark", appleWebApp: { capable: true, title: "Sedmark", statusBarStyle: "default" },
  openGraph: { siteName: "Sedmark", locale: "az_AZ", type: "website", description, images: ["/og.png"] },
  twitter: { card: "summary_large_image" },
};
export const viewport: Viewport = { colorScheme: "light", themeColor: "#ffffff" };

/** Burada cookie oxuma: kataloq səhifələri statik qalmalıdır. İstifadəçiyə bağlı hər şey (app)/layout.tsx-dədir. */
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="az">
      <head><link rel="preconnect" href={process.env.NEXT_PUBLIC_SUPABASE_URL} /></head>
      <body>{children}<Tilt /></body>
    </html>
  );
}
