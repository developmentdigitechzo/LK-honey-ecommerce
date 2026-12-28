/**
 * Shared domain types for the LK Honey Products store.
 *
 * Stock convention (products and variants):
 *   stock === undefined / null  → not tracked yet (treated as available) until the admin sets a number
 *   stock is a number           → enforced; decremented when a paid order is created
 * Price convention: a missing / zero price means the item is "enquiry only" (not purchasable online).
 */
export type ProductStatus = "Published" | "Draft" | "Unpublished";

export interface Product {
  id: string;
  slug: string;
  name: string;
  /** Default pack size label (first variant), e.g. "500 g". */
  weight: string;
  /** Default price (first variant). 0 = price pending → enquiry only. */
  price: number;
  originalPrice?: number;
  mrp?: number;
  image: string;
  category: string;
  categorySlug: string;
  /** Real customer rating only (0 = no reviews yet). Never invent ratings. */
  rating: number;
  reviewCount: number;
  description: string;
  /** Manual availability switch. false = shown as out of stock / coming soon. */
  inStock: boolean;
  /** Optional certification / quality line shown on the product page (e.g. an FSSAI note). Empty until the client confirms. */
  certification?: string;
  badge?: string;
  isFeatured?: boolean;
  salesCountMode?: "website" | "manual";
  manualSalesCount?: number;
  /** Short factual highlights (no health claims unless the client provides and approves them). */
  benefits?: string[];
  highlights?: string[];
  nutrition?: {
    calories?: string;
    protein?: string;
    fats?: string;
    shelfLife?: string;
  };
  status?: ProductStatus | string;
  /** Product-level stock, used only when the product has no variants. */
  stock?: number | null;
  images?: string[];
  variants?: ProductVariant[];
  shippingAmount?: number;
  /** Shipping weight in grams for the default pack (optional, for weight-based delivery later). */
  weightGrams?: number;
  maxOrderQuantity?: number | null;
  priceTiers?: ProductPriceTier[];
  hsnCode?: string;
  sortOrder?: number;
  metaTitle?: string;
  metaDescription?: string;
  /** Owner-editable "Pairs well with" list: ids of other products. Empty = the storefront falls back to the other honeys. */
  relatedIds?: string[];
  /** Short owner-written taste / use line for the "Find your honey" guide. Empty until the client supplies it (never invented). */
  tasteNote?: string;
  /** Last change (ISO). Send it back on admin saves for conflict detection (409 when outdated). */
  updatedAt?: string;
}

export interface ProductPriceTier {
  minQty: number;
  price: number;
  /** Pack size this tier applies to. Required for products with packs (variants); ignored otherwise. */
  size?: string;
}

export interface ProductVariant {
  /** Pack size label, unique within the product, e.g. "500 g" or "1 kg". */
  size: string;
  /** Selling price. Missing / 0 = enquiry only. */
  price?: number;
  mrp?: number;
  /** undefined / null = not tracked; a number = enforced stock. */
  stock?: number | null;
  maxOrderQuantity?: number | null;
  sku?: string;
  /** Shipping weight in grams (optional). */
  weightGrams?: number;
  imageIndex?: number;
  color?: string;
}

export interface Category {
  id: string;
  slug: string;
  name: string;
  image: string;
  description: string;
  itemCount: number;
  status?: string;
  sortOrder?: number;
}

export interface CartItem {
  product: Product;
  quantity: number;
  selectedWeight?: string;
}

export interface OrderItem {
  id: string;
  name: string;
  weight?: string;
  price: number;
  image?: string;
  quantity: number;
  sku?: string;
}

export interface CustomerDetails {
  fullName: string;
  email: string;
  phone: string;
  address: string;
  state?: string;
  city?: string;
  pincode?: string;
}

/** Fulfilment status. "Placed" = paid/confirmed, waiting to be processed. */
export const ORDER_STATUSES = ["Placed", "Processing", "Packed", "Shipped", "Delivered", "Cancelled"] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const PAYMENT_STATUSES = ["Pending", "Paid", "Failed", "Refunded"] as const;
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

export interface Order {
  id: string;
  date: string;
  createdAt: number;
  customer: CustomerDetails;
  items: OrderItem[];
  subtotal: number;
  deliveryCharge: number;
  discount: number;
  totalAmount: number;
  paymentMethod: string;
  paymentStatus: PaymentStatus;
  status: OrderStatus;
  trackingId?: string;
  trackingCourier?: string;
  notes?: string;
  couponCode?: string;
  razorpayOrderId?: string;
  razorpayPaymentId?: string;
  /** Set when something needs a human (e.g. paid but stock/coupon ran out): refund or restock. */
  needsReview?: boolean;
  reviewReason?: string;
  /** Customer account that placed the order (set when a customer session existed at checkout). */
  customerId?: string;
  /** true = stock was taken for this order (a cancel puts it back); false = it was not. Missing on older orders. */
  stockDeducted?: boolean;
  /** JSON store only: stock/coupon side effects finished (a retry re-runs them while false). */
  sideEffectsDone?: boolean;
  /** Client idempotency key (COD double-submit protection). Never shown to customers. */
  idempotencyKey?: string;
  /** Demo row from `npm run db:seed-demo` (purged by `npm run db:purge-demo`). Never set on real data. */
  demo?: boolean;
}

/** What a signed-in customer sees about their own order (GET /api/orders?mine=1). */
export interface CustomerOrderView {
  /** Delivery was not priced at checkout: the shop confirms it. */
  deliveryPending?: boolean;
  id: string;
  date: string;
  createdAt: number;
  customer: CustomerDetails;
  items: OrderItem[];
  subtotal: number;
  deliveryCharge: number;
  /** Cash-on-delivery fee (own line; the total already includes it). */
  codFee?: number;
  discount: number;
  totalAmount: number;
  paymentMethod: string;
  paymentStatus: PaymentStatus;
  status: OrderStatus;
  trackingId?: string;
  trackingCourier?: string;
  couponCode?: string;
}

export interface CustomerCartItem {
  productId: string;
  name: string;
  slug?: string;
  image?: string;
  selectedWeight?: string;
  quantity: number;
  unitPrice: number;
}

export interface Customer {
  id: string;
  name: string;
  email: string;
  phone?: string;
  password?: string;
  joined: string;
  createdAt: number;
  orders: number;
  spent: number;
  status: "Active" | "VIP" | "New" | "Inactive";
  address?: string;
  avatar?: string;
  provider?: string;
  /**
   * The account's email address is proven to belong to its owner (Google sign-in, or a password reset link that was
   * emailed to it). Password sign-ups are NOT verified (we do not send verification mail), so their orders are linked
   * by customer id only, never by email. Missing = not verified.
   */
  emailVerified?: boolean;
  cartItems?: CustomerCartItem[];
  cartUpdatedAt?: string;
  /** Bumped on password reset: older customer sessions stop working. Missing = 0. */
  sessionVersion?: number;
  /** Demo row from `npm run db:seed-demo` (purged by `npm run db:purge-demo`). Never set on real data. */
  demo?: boolean;
}
