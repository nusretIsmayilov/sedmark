import type { Metadata } from "next";
import { AuthPage } from "@/components/AuthPage";

export const metadata: Metadata = { title: "Qeydiyyat" };
export default async function Page({ searchParams }: { searchParams: Promise<{ next?: string; tip?: string }> }) {
  const s = await searchParams;
  return <AuthPage mode="signup" next={s.next ?? "/"} seller={s.tip === "satici"} />;
}
