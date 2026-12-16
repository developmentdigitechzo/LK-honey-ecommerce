export interface Product {
  id: string;
  slug: string;
  name: string;
  weight: string;
  price: number;
  originalPrice?: number;
  mrp?: number;
  image: string;
  category: string;
  categorySlug: string;
  rating: number;
  reviewCount: number;
  description: string;
  inStock: boolean;
  organicCert?: string;
  badge?: string;
  isFeatured?: boolean;
  salesCountMode?: "website" | "manual";
  manualSalesCount?: number;
  benefits?: string[];
  nutrition?: {
    calories?: string;
    protein?: string;
    fats?: string;
    shelfLife?: string;
  };
  status?: string;
  stock?: number;
  images?: string[];
  variants?: ProductVariant[];
  shippingAmount?: number;
  maxOrderQuantity?: number | null;
  priceTiers?: ProductPriceTier[];
  hsnCode?: string;
  metaTitle?: string;
  metaDescription?: string;
}

export interface ProductPriceTier {
  minQty: number;
  price: number;
}

export interface ProductVariant {
  size: string;
  price?: number;
  mrp?: number;
  stock?: number;
  maxOrderQuantity?: number | null;
  sku?: string;
  imageIndex?: number;
  color?: string;
  shades?: string;
}

export interface Category {
  id: string;
  slug: string;
  name: string;
  image: string;
  description: string;
  itemCount: number;
  status?: string;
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
  paymentStatus: "Pending" | "Paid" | "Failed";
  status: "Processing" | "Shipped" | "Delivered" | "Cancelled";
  trackingId?: string;
  trackingCourier?: string;
  notes?: string;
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
  cartItems?: CustomerCartItem[];
  cartUpdatedAt?: string;
}
