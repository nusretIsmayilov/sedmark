import { AuthPage } from "@/components/AuthPage";

export default async function Page({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  return <AuthPage mode="signup" next={(await searchParams).next ?? "/"} />;
}
