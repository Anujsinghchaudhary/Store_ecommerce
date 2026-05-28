// ===== DATABASE TYPES =====

export type UserRole = "user" | "admin";

export interface Profile {
  id: string;
  full_name: string | null;
  phone: string | null;
  avatar_url: string | null;
  role: UserRole;
  created_at: string;
  updated_at: string;
}

export interface Product {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  price: number;
  compare_at_price: number | null;
  category: string;
  tags: string[];
  images: string[];
  variants: ProductVariant[];
  stock_quantity: number;
  is_active: boolean;
  metadata: Record<string, unknown>;
  created_at: string;
  updated_at: string;
}

export interface ProductVariant {
  size?: string;
  color?: string;
  material?: string;
  stock: number;
}

/**
 * Lightweight projection of `Product` used by admin listing tables.
 * Excludes heavy fields (`description`, `metadata`, full `variants`) so the
 * listing endpoint ships fewer bytes per row.
 */
export type ProductListItem = Pick<
  Product,
  | "id"
  | "name"
  | "slug"
  | "category"
  | "price"
  | "compare_at_price"
  | "stock_quantity"
  | "is_active"
  | "images"
  | "updated_at"
>;

export interface Order {
  id: string;
  user_id: string;
  status: OrderStatus;
  total_amount: number;
  currency: string;
  shipping_address: ShippingAddress;
  items: OrderItem[];
  razorpay_order_id: string | null;
  razorpay_payment_id: string | null;
  razorpay_signature: string | null;
  created_at: string;
  updated_at: string;
}

export type OrderStatus =
  | "pending"
  | "confirmed"
  | "processing"
  | "shipped"
  | "delivered"
  | "cancelled"
  | "refunded";

export interface ShippingAddress {
  full_name: string;
  phone: string;
  address_line1: string;
  address_line2?: string;
  city: string;
  state: string;
  postal_code: string;
  country: string;
}

export interface OrderItem {
  product_id: string;
  product_name: string;
  product_image: string;
  variant?: ProductVariant;
  quantity: number;
  unit_price: number;
}

export interface SecurityEvent {
  id: string;
  type: string;
  user_id: string | null;
  ip_address: string | null;
  metadata: Record<string, unknown>;
  created_at: string;
}

// ===== CART TYPES =====

export interface CartItem {
  product: Product;
  variant?: ProductVariant;
  quantity: number;
}

export interface CartState {
  items: CartItem[];
  isOpen: boolean;
  addItem: (product: Product, quantity?: number, variant?: ProductVariant) => void;
  removeItem: (productId: string, variant?: ProductVariant) => void;
  updateQuantity: (productId: string, quantity: number, variant?: ProductVariant) => void;
  clearCart: () => void;
  toggleCart: () => void;
  openCart: () => void;
  closeCart: () => void;
  total: () => number;
  itemCount: () => number;
}

// ===== UI TYPES =====

export interface NavLink {
  label: string;
  href: string;
}

export interface FilterOption {
  label: string;
  value: string;
  count?: number;
}
