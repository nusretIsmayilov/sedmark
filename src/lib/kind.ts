import type { Kind } from "./types";

/** Hər istifadəçi tipinin öz ana səhifəsi. */
export const HOME: Record<Kind, string> = { admin: "/admin", courier: "/courier", seller: "/shop", customer: "/" };
export const PROFILE = "full_name, phone, role, is_seller, cyrillic, avatar_path, store_staff(accepted_at)";
type Role = { role: string; is_seller: boolean; store_staff: { accepted_at: string | null }[] };
export const isStaff = (p: Role | null) => !!p?.store_staff.some((s) => s.accepted_at);
export const kindOf = (p: Role | null): Kind =>
  p?.role === "admin" ? "admin" : p?.role === "courier" ? "courier" : p?.is_seller || isStaff(p) ? "seller" : "customer";
