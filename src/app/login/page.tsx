import { AuthPage } from "@/components/AuthPage";

export default async function Page({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  return <AuthPage mode="login" next={(await searchParams).next ?? "/"} />;
}
