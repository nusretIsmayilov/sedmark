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
export type OrderItem = { id: string; product_name: string; color: string; size: string; unit_price: number; qty: number; status: ItemStatus };
export type TrackedOrder = {
  number: string; status: OrderStatus; subtotal: number; delivery_fee: number; total: number;
  payment: "cash" | "card"; created_at: string; items: OrderItem[];
};
export type CartLine = { variant_id: string; product_id: string; name: string; color: string; size: string; price: number; stock: number; image: string | null };
