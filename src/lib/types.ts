import type { Facts } from "./facts";

export type State = { error?: string; ok?: string } | null;
export type SizeType = "letter" | "waist" | "shoe" | "shoe_men" | "shoe_women" | "shoe_kids" | "kids" | "none";
export type Category = { id: number; name: string; parent_id: number | null; size_type: SizeType };
export type Zone = { id: number; name: string; fee: number };
export type StoreStatus = "pending" | "approved" | "suspended";
export type ProductStatus = "draft" | "active" | "archived";
export type OrderStatus = "new" | "confirmed" | "on_the_way" | "delivered" | "returned" | "cancelled";
export type ItemStatus = "pending" | "confirmed" | "unavailable";
export type Store = { id: string; owner_id: string; name: string; spot: string; phone: string; commission_pct: number; status: StoreStatus; logo_path: string | null };
/** staff: mağazada işləyən satıcı, sahib deyil. */
export type MyStore = Store & { staff: boolean };
export type StoreCard = { id: string; name: string; logo_path: string | null };
export type Kind = "admin" | "courier" | "seller" | "customer";
export type CancelBy = "customer" | "store" | "admin";
export type Measurements = { width?: number; length?: number };
export type Variant = { id: string; color: string; color_hex: string; size: string; stock: number; measurements: Measurements };
export type ProductImage = { id: string; path: string; color: string | null; sort: number };
export type Product = {
  id: string; store_id: string; category_id: number; name: string; description: string;
  price: number; old_price: number | null; status: ProductStatus; facts?: Facts;
  product_variants: Variant[]; product_images: ProductImage[];
};
/** Mağazanın öz mallarından yığdığı endirimli dəst (2–5 mal). */
export type Bundle = { id: string; store_id: string; name: string; description: string; price: number; status: ProductStatus; image_path: string | null; products: Omit<Product, "category_id" | "description">[] };
export type Outcome = "sold" | "returned" | "cancelled" | null;
export type OrderItem = { id: string; product_name: string; color: string; size: string; unit_price: number; qty: number; status: ItemStatus; outcome: Outcome; picked_up_at?: string | null; commission_pct?: number; store_paid?: number | null; store_refund?: number | null; image_path: string | null; cancel_by: CancelBy | null; cancel_reason: string | null; returned_to_store_at?: string | null; bundle_name?: string | null };
export type TrackedOrder = {
  id: string; number: string; status: OrderStatus; subtotal: number; delivery_fee: number; total: number;
  payment: "cash" | "card"; created_at: string; items: OrderItem[];
  address: string; paid_at: string | null; cancel_by: CancelBy | null; cancel_reason: string | null; assigned_at: string | null;
  courier: { full_name: string | null; phone: string | null; avatar_path: string | null } | null; history: { status: OrderStatus; created_at: string }[];
};
export type CartLine = { variant_id: string; product_id: string; name: string; color: string; size: string; price: number; stock: number; image: string | null };
export type CartSet = { id: string; name: string; price: number; image: string | null; products: string[] };
export type DeliveryItem = { id: string; product_name: string; color: string; size: string; qty: number; unit_price: number; picked: boolean; outcome: Outcome; back: boolean; pay: number; refund: number; image_path: string | null; store_id: string; store: string; spot: string; store_phone: string; bundle_group: string | null; bundle_name: string | null; list_price: number | null };
export type Delivery = {
  id: string; number: string; status: OrderStatus; customer_name: string; phone: string; address: string; zone: string; note: string;
  payment: "cash" | "card"; delivery_fee: number; total: number; created_at: string; items: DeliveryItem[];
  lat: number | null; lng: number | null; paid: boolean; cancel_by: CancelBy | null; cancel_reason: string | null;
};
export type Period = "today" | "week" | "month" | "year" | "all";
export type SalesStats = {
  orders: number; sold_qty: number; gross: number; commission: number; returned_qty: number; returned_gross: number;
  periods: Record<Period, number>; unit: "hour" | "day" | "month"; series: { t: string; gross: number; qty: number }[];
  products: { name: string; sold: number; gross: number; returned: number }[];
};
export type StoreStats = SalesStats & { cancelled: CancelStats };
export type CancelStats = { orders: number; qty: number; amount: number; road: number; by: Partial<Record<CancelBy, number>>; reasons: { reason: string; by: CancelBy; orders: number }[] };
export type CourierRow = { id: string; name: string; phone: string | null; role: string; delivered: number; returned: number; partial: number; cancelled: number; to_return: number; active: number; cash: number; card: number; avg_minutes: number | null; on_hand: number; refund_due: number; store_out: number };
export type AdminStats = SalesStats & {
  cancelled: CancelStats; fees: number; unpaid: number; statuses: Partial<Record<OrderStatus, number>>;
  stores: { id: string; name: string; status: StoreStatus; sold: number; gross: number; commission: number; returned: number }[];
  zones: { name: string; orders: number; gross: number }[]; couriers: CourierRow[];
};
