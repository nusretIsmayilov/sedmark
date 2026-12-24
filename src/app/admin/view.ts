"use server";
import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { isDark, requireAdmin, THEME, VIEW } from "@/lib/auth";
import type { State } from "@/lib/types";

/** Admin sayta müştəri kimi baxır. Yalnız görünüşdür, admin hüququ dəyişmir. */
export async function viewAsCustomer(on: boolean, _: State): Promise<State> {
  await requireAdmin();
  const store = await cookies();
  if (on) store.set(VIEW, "1", { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/" });
  else store.delete(VIEW);
  redirect(on ? "/" : "/admin");
}

/** Tünd və ya açıq rejim: yalnız admin, seçim bu cihazda bir il qalır. */
export async function toggleTheme() {
  await requireAdmin();
  const store = await cookies();
  store.set(THEME, (await isDark()) ? "light" : "dark", { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", maxAge: 60 * 60 * 24 * 365, path: "/" });
  revalidatePath("/", "layout");
}
