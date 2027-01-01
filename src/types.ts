// ─── Shared Inventory & E-Commerce Types ────────────────────────────────────

export interface ProductBatch {
  id: string;
  quantity: number;
  initialQuantity: number;
  cost: number;
  price: number;
  date: string;
}

export interface ProductReview {
  id: string;
  productId: string;
  userId?: string | null;
  authorName: string;
  rating: number;
  comment: string;
  createdAt: string;
}

export interface Category {
  id: string;
  name: string;
  slug?: string | null;
  description: string;
  code: string;
  image?: string | null;
  featured?: boolean;
  productCount?: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface Brand {
  id: string;
  name: string;
  slug?: string | null;
  description: string;
  logo: string;
  productCount?: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface Supplier {
  id: string;
  name: string;
  email: string;
  phone: string;
  company: string;
  taxId?: string;
  address: string;
}

export interface Product {
  id: string;
  sku: string;
  name: string;
  slug?: string | null;
  description: string;
  categoryId: string;
  brandId?: string | null;
  supplierId?: string | null;
  price: number;
  compareAtPrice?: number | null;
  cost: number;
  stock: number;
  minStockAlert: number;
  image: string;
  images?: string[];
  status: 'active' | 'inactive';
  featured?: boolean;
  bestSeller?: boolean;
  rating?: number;
  reviewCount?: number;
  salesCount?: number;
  tags?: string[];
  specs?: Record<string, string> | null;
  createdBy?: string;
  createdAt?: string;
  updatedAt?: string;
  batches?: ProductBatch[];
  category?: Category;
  brand?: Brand | null;
  reviews?: ProductReview[];
}

export interface User {
  id: string;
  name?: string;
  username: string;
  fullName: string;
  email: string;
  password?: string;
  phone?: string | null;
  role: 'Administrator' | 'Manager' | 'Salesman' | 'User';
  emailVerified?: boolean;
  createdAt: string;
  image?: string | null;
}

// ─── Inventory Management Types ─────────────────────────────────────────────

export interface SalesItem {
  productId: string;
  productName: string;
  quantity: number;
  price: number;
  cost?: number;
}

export interface Sale {
  id: string;
  invoiceNo: string;
  receiptSerial?: string;
  date: string;
  customerName: string;
  items: SalesItem[];
  subtotal: number;
  discount: number;
  tax?: number;
  total: number;
  paidAmount: number;
  paymentMethod: 'Cash' | 'Card' | 'Mobile' | 'bKash' | 'Nagad' | 'Rocket';
  status: 'Paid' | 'Partial' | 'Returned';
  salesperson: string;
  isOffline: boolean;
  costOfGoodsSold?: number;
}

export interface PurchaseItem {
  productId: string;
  productName: string;
  quantity: number;
  cost: number;
}

export interface Purchase {
  id: string;
  purchaseNo: string;
  date: string;
  supplierId: string;
  supplierName: string;
  items: PurchaseItem[];
  total: number;
  status: 'Received' | 'Pending' | 'Ordered';
}

export interface ReturnItem {
  productId: string;
  productName: string;
  quantity: number;
  refundAmount: number;
}

export interface Return {
  id: string;
  returnNo: string;
  saleId: string;
  invoiceNo: string;
  date: string;
  items: ReturnItem[];
  refundTotal: number;
  reason: string;
}

export interface Expense {
  id: string;
  category: string;
  amount: number;
  date: string;
  description: string;
}

export interface Income {
  id: string;
  category: string;
  amount: number;
  date: string;
  description: string;
}

export interface Alert {
  id: string;
  type: 'low_stock' | 'system' | 'sales';
  title: string;
  message: string;
  date: string;
  read: boolean;
  referenceId?: string;
}

export interface StockAdjustment {
  id: string;
  productId: string;
  productName: string;
  sku: string;
  type: 'addition' | 'deduction';
  quantity: number;
  reason: 'Damage' | 'Theft' | 'Inventory Count' | 'Promotional Sample' | 'Other';
  notes?: string;
  date: string;
  adjustedBy: string;
  cost?: number;
  price?: number;
}

export interface StockTransfer {
  id: string;
  transferNo: string;
  productId: string;
  productName: string;
  sku: string;
  quantity: number;
  sourceLocation: 'Main Warehouse' | 'Downtown Store' | 'Uptown Store' | 'Westside Branch';
  destinationLocation: 'Main Warehouse' | 'Downtown Store' | 'Uptown Store' | 'Westside Branch';
  status: 'Pending' | 'Completed' | 'Cancelled';
  date: string;
}

// ─── E-Commerce Types ───────────────────────────────────────────────────────

export interface CartItem {
  productId: string;
  quantity: number;
  product: Product;
}

export interface ShippingAddress {
  id: string;
  userId: string;
  fullName: string;
  phone: string;
  street: string;
  area: string;
  city: string;
  postalCode: string;
  isDefault: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export type OrderStatus = 'Pending' | 'Confirmed' | 'Processing' | 'Shipped' | 'Delivered' | 'Cancelled';
export type PaymentMethod = 'COD' | 'bKash' | 'Nagad' | 'Rocket' | string;
export type PaymentStatus = 'Unpaid' | 'Paid' | 'Payment Checking' | 'Pending Verification' | 'Refunded';

export interface PaymentGateway {
  id: string;
  code: string;
  name: string;
  description: string;
  agentNumber: string;
  enabled: boolean;
  sortOrder: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface ShippingSettings {
  id: string;
  shippingFee: number;
  updatedAt?: string;
}

export interface OrderItem {
  id: string;
  orderId: string;
  productId?: string | null;
  productName: string;
  productImage: string;
  sku: string;
  price: number;
  quantity: number;
  subtotal: number;
}

export interface Order {
  id: string;
  orderNumber: string;
  userId?: string | null;
  customerName: string;
  customerEmail?: string | null;
  customerPhone: string;
  shippingAddress: string;
  area: string;
  city: string;
  postalCode?: string | null;
  notes?: string | null;
  subtotal: number;
  shippingFee: number;
  discount: number;
  total: number;
  paymentMethod: PaymentMethod | string;
  paymentStatus: PaymentStatus | string;
  paymentNumber?: string | null;
  transactionId?: string | null;
  paymentAgentNumber?: string | null;
  orderStatus: OrderStatus | string;
  items: OrderItem[];
  createdAt: string;
  updatedAt: string;
}

export interface ContactMessage {
  id: string;
  name: string;
  email: string;
  phone: string;
  subject: string;
  message: string;
  status: 'Unread' | 'Read' | 'Resolved' | string;
  createdAt: string;
}

export interface AdminOverview {
  stats: {
    totalRevenue: number;
    totalOrders: number;
    pendingOrders: number;
    totalProducts: number;
    totalCustomers: number;
    lowStockCount: number;
    unreadMessages: number;
  };
  revenueByDay: { label: string; date: string; revenue: number; orders: number }[];
  ordersByStatus: { status: string; count: number }[];
  recentOrders: Order[];
  topProducts: Product[];
  lowStockProducts: Product[];
}

export interface AdminCustomer extends User {
  orderCount: number;
  totalSpent: number;
}
