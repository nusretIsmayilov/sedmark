import { getUser } from "@/lib/auth";

/** Statik səhifələrin başlığı üçün: kim daxil olub. */
export async function GET() {
  const u = await getUser();
  return Response.json(u && { kind: u.kind }, { headers: { "Cache-Control": "private, no-store" } });
}
