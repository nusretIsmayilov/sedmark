export type State = { error?: string; ok?: string } | null;
export type SizeType = "letter" | "waist" | "shoe" | "kids" | "none";
export type Category = { id: number; name: string; parent_id: number | null; size_type: SizeType };
export type Zone = { id: number; name: string; fee: number };
export type StoreStatus = "pending" | "approved" | "suspended";
export type ProductStatus = "draft" | "active" | "archived";
export type OrderStatus = "new" | "confirmed" | "on_the_way" | "delivered" | "returned" | "cancelled";
export type ItemStatus = "pending" | "confirmed" | "unavailable";
export type Store = { id: string; owner_id: string; name: string; spot: string; phone: string; commission_pct: number; status: StoreStatus };
export type Measurements = { width?: number; length?: number };
export type Variant = { id: string; color: string; color_hex: string; size: string; stock: number; measurements: Measurements };
export type ProductImage = { id: string; path: string; color: string | null; sort: number };
export type Product = {
  id: string; store_id: string; category_id: number; name: string; description: string;
  price: number; old_price: number | null; status: ProductStatus;
  product_variants: Variant[]; product_images: ProductImage[];
};
export type Outcome = "sold" | "returned" | "cancelled" | null;
export type OrderItem = { id: string; product_name: string; color: string; size: string; unit_price: number; qty: number; status: ItemStatus; outcome: Outcome; picked_up_at?: string | null };
export type TrackedOrder = {
  number: string; status: OrderStatus; subtotal: number; delivery_fee: number; total: number;
  payment: "cash" | "card"; created_at: string; items: OrderItem[];
};
export type CartLine = { variant_id: string; product_id: string; name: string; color: string; size: string; price: number; stock: number; image: string | null };
export type DeliveryItem = { id: string; product_name: string; color: string; size: string; qty: number; unit_price: number; picked: boolean; outcome: Outcome; store_id: string; store: string; spot: string; store_phone: string };
export type Delivery = {
  id: string; number: string; status: OrderStatus; customer_name: string; phone: string; address: string; zone: string; note: string;
  payment: "cash" | "card"; delivery_fee: number; total: number; created_at: string; items: DeliveryItem[];
};
export type Period = "today" | "week" | "month" | "year" | "all";
export type SalesStats = {
  orders: number; sold_qty: number; gross: number; commission: number; returned_qty: number; returned_gross: number;
  periods: Record<Period, number>; unit: "hour" | "day" | "month"; series: { t: string; gross: number; qty: number }[];
  products: { name: string; sold: number; gross: number; returned: number }[];
};
export type StoreStats = SalesStats & { balance: number; paid_out: number; unavailable: number };
export type CourierRow = { id: string; name: string; phone: string | null; role: string; delivered: number; returned: number; partial: number; active: number; cash: number; card: number; avg_minutes: number | null; on_hand: number };
export type AdminStats = SalesStats & {
  fees: number; unpaid: number; statuses: Partial<Record<OrderStatus, number>>;
  stores: { id: string; name: string; status: StoreStatus; sold: number; gross: number; commission: number; returned: number; balance: number }[];
  zones: { name: string; orders: number; gross: number }[]; couriers: CourierRow[];
};
