import type { Metadata } from "next";
import { AuthPage } from "@/components/AuthPage";

export const metadata: Metadata = { title: "Daxil ol" };
export default async function Page({ searchParams }: { searchParams: Promise<{ next?: string; link?: string; tesdiq?: string }> }) {
  const s = await searchParams;
  const note = s.tesdiq ? "Emailin təsdiqləndi. Parolunla daxil ol." : s.link ? "Linkin vaxtı bitib və ya artıq istifadə olunub. Parolunla daxil olmağa çalış." : undefined;
  return <AuthPage mode="login" next={s.next ?? "/"} note={note} />;
}
