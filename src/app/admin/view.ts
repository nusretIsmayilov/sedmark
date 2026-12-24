"use server";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { requireAdmin, VIEW } from "@/lib/auth";
import type { State } from "@/lib/types";

/** Admin sayta müştəri kimi baxır. Yalnız görünüşdür, admin hüququ dəyişmir. */
export async function viewAsCustomer(on: boolean, _: State): Promise<State> {
  await requireAdmin();
  const store = await cookies();
  if (on) store.set(VIEW, "1", { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/" });
  else store.delete(VIEW);
  redirect(on ? "/" : "/admin");
}
