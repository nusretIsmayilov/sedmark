import type { Metadata } from "next";
import { Welcome } from "@/components/Welcome";

export const metadata: Metadata = { title: "Hesabın açılır", robots: { index: false }, referrer: "no-referrer" };

export default function Page() {
  return <Welcome />;
}
