// Kiểu dữ liệu trao đổi với backend. Giữ khớp architecture.md §10 để bước nối API thật chỉ thay api/*.ts.

export type Group = "nu" | "nam" | "tre-em";
export const GROUP_LABEL: Record<Group, string> = { nu: "Nữ", nam: "Nam", "tre-em": "Trẻ em" };

export interface Category {
  id: string;
  group: Group;
  slug: string;
  name: string;
  productCount: number;
}

export interface Color {
  id: string;
  name: string;
  hex: string;
}

export type ProductKind = "top" | "bottom";

export interface ProductSummary {
  slug: string;
  name: string;
  group: Group;
  categorySlug: string;
  categoryName: string;
  kind: ProductKind;
  price: number; // giá đang bán (sau giá giảm có thời hạn)
  originalPrice: number | null; // có khi đang giảm
  colors: Color[];
  sizes: string[];
  material: string;
  flags: string[]; // "Giá giảm", "Mua 2 giảm thêm", "Chỉ còn tại cửa hàng", "Mới"
  onlineAvailable: boolean; // còn ở kho tổng (GD-02)
}

export interface VariantStock {
  sku: string;
  colorId: string;
  size: string;
  available: number; // tồn khả dụng ở kho online
}

export interface SizeChartRow {
  size: string;
  values: Record<string, number>;
}

export interface ProductDetail extends ProductSummary {
  code: string;
  description: string;
  materialDetail: string;
  care: string;
  variants: VariantStock[];
  sizeChart: { columns: string[]; rows: SizeChartRow[] };
  buy2: { label: string; amount: number } | null;
  alterable: boolean; // quần được sửa lai (BR-18)
  lowStockThreshold: number; // GD-03
}

export interface ProductListParams {
  group?: Group;
  category?: string;
  colors?: string[];
  sizes?: string[];
  priceMin?: number;
  priceMax?: number;
  materials?: string[];
  q?: string;
  page?: number;
}

export interface ProductListResult {
  items: ProductSummary[];
  total: number;
  facets: { colors: Color[]; sizes: string[]; materials: string[]; priceMin: number; priceMax: number };
}

export interface Store {
  code: string;
  name: string;
  city: "Hà Nội" | "TP.HCM";
  address: string;
  hours: string;
}

export type StockStatus = "in" | "low" | "out";
export interface StoreStock {
  store: Store;
  status: StockStatus;
}

export interface HomeData {
  groups: Array<{ group: Group; categories: Category[] }>;
  onSale: ProductSummary[];
}

/* ---------- Giỏ & giá ---------- */
export interface CartLine {
  id: string;
  sku: string;
  slug: string;
  name: string;
  kind: ProductKind;
  colorName: string;
  size: string;
  qty: number;
  unitPrice: number;
  originalUnitPrice: number | null;
  lineTotal: number;
  buy2Label: string | null;
  available: number; // tồn kho online hiện tại
  alterable: boolean;
  problem: "out_of_stock" | "qty_capped" | null;
}

export interface PriceSummary {
  originalSubtotal: number; // tổng giá gốc
  timedDiscount: number; // giảm giá có thời hạn (số âm hiển thị)
  buy2Discount: number;
  couponDiscount: number;
  pointsDiscount: number;
  goodsTotal: number; // tiền hàng sau mã (trước điểm) - dùng xét miễn phí giao
  shippingFee: number;
  grandTotal: number;
  freeShippingThreshold: number;
  amountToFreeShipping: number; // 0 khi đã đủ
}

export interface Cart {
  lines: CartLine[];
  itemCount: number;
  summary: PriceSummary;
}

/* ---------- Thanh toán ---------- */
export type FulfillmentType = "home" | "pickup";
export type PaymentMethod = "card" | "cod" | "pay_at_store";
export const PAYMENT_LABEL: Record<PaymentMethod, string> = {
  card: "Thẻ tín dụng / ghi nợ",
  cod: "Thanh toán khi nhận hàng (COD)",
  pay_at_store: "Trả tại cửa hàng",
};

export interface Address {
  id: string;
  recipientName: string;
  phone: string;
  province: string;
  ward: string;
  streetLine: string;
  isDefault: boolean;
}

export interface CheckoutInput {
  fulfillment: FulfillmentType;
  storeCode?: string;
  recipientName: string;
  phone: string;
  email: string;
  emailConfirmed?: boolean; // khách vãng lai (BR-23)
  address?: { province: string; ward: string; streetLine: string };
  saveAddress?: boolean;
  alterations: Array<{ lineId: string; lengthCm: number }>;
  couponCode?: string;
  pointsToUse?: number;
  paymentMethod?: PaymentMethod;
}

export interface Quote {
  summary: PriceSummary;
  lines: CartLine[];
  eta: { from: string; to: string; note: string | null };
  allowedPayments: PaymentMethod[];
  coupon: { code: string; applied: boolean; message: string } | null;
  points: { available: number; maxUsable: number; used: number; message: string | null } | null;
  storeShortage: boolean; // nhận tại CH mà cửa hàng thiếu -> chuyển từ kho (BR-06)
  /** Nhận tại CH: tình trạng hàng + ngày dự kiến của từng cửa hàng (K06). Giao tận nhà: []. */
  stores: Array<{ storeCode: string; shortLines: number; eta: { from: string; to: string } }>;
}

export type OrderStatus =
  | "pending_payment"
  | "needs_review"
  | "confirmed"
  | "picking"
  | "short_stock"
  | "packed"
  | "handed_to_carrier"
  | "delivered"
  | "preparing"
  | "ready"
  | "picked_up"
  | "cancelled"
  | "completed";

export interface OrderLine {
  sku: string;
  name: string;
  kind: ProductKind;
  colorName: string;
  size: string;
  qty: number;
  unitPrice: number;
  lineTotal: number;
  alteration: { lengthCm: number; status: "waiting" | "in_progress" | "done" } | null;
}

export interface OrderHistoryEntry {
  status: OrderStatus;
  at: string;
}

export interface Order {
  code: string;
  createdAt: string;
  status: OrderStatus;
  customerType: "member" | "guest";
  guestCode: string | null;
  recipientName: string;
  phone: string;
  email: string;
  fulfillment: FulfillmentType;
  store: Store | null;
  addressText: string | null;
  lines: OrderLine[];
  summary: PriceSummary;
  pointsUsed: number;
  paymentMethod: PaymentMethod;
  paid: boolean;
  eta: { from: string; to: string };
  waybillCode: string | null;
  readyAt: string | null;
  holdUntil: string | null;
  cancelDeadline: string; // hủy được trước mốc này (E12)
  cancelReason: string | null;
  history: OrderHistoryEntry[];
}

export interface PlaceOrderResult {
  order: Order;
  paymentRedirect: string | null; // có khi trả thẻ
}

export interface MockPayment {
  id: string;
  orderCode: string;
  amount: number;
  expiresAt: string;
  status: "pending" | "succeeded" | "failed";
}

/* ---------- Tài khoản ---------- */
export interface Customer {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  pointsAvailable: number;
}

export interface Session {
  customer: Customer;
  accessToken: string;
}

/* ---------- Lỗi ---------- */
export type ErrorCode =
  | "VALIDATION_FAILED"
  | "OUT_OF_STOCK"
  | "PRICE_CHANGED"
  | "COUPON_INVALID"
  | "PAYMENT_METHOD_NOT_ALLOWED"
  | "EMAIL_HAS_ACCOUNT"
  | "CANCEL_WINDOW_EXPIRED"
  | "NOT_FOUND"
  | "FORBIDDEN"
  | "INVALID_CREDENTIALS"
  | "LOCKED_OUT"
  | "INVALID_TOKEN"
  | "RATE_LIMITED"
  | "UNAUTHENTICATED"
  | "SERVER_ERROR";

export class ApiError extends Error {
  constructor(
    public code: ErrorCode,
    message: string,
    public fields?: Record<string, string>,
    public details?: Record<string, unknown>,
  ) {
    super(message);
  }
}
