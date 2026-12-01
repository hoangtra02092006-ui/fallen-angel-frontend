// Kiểu dữ liệu trao đổi với API nhân viên (/api/v1/staff/*, architecture.md §10).
// Giữ nguyên khi nối API thật; chỉ thân hàm trong api/index.ts thay đổi.

export type Role = "warehouse_staff" | "store_staff" | "manager";

export interface StaffUser {
  id: string;
  email: string;
  fullName: string;
  role: Role;
  /** Chỉ store_staff: đúng 1 cửa hàng (BR-20). */
  storeCode: string | null;
  /** Nhãn điểm làm việc trên thanh trên cùng: "Kho tổng", "CH Hoàn Kiếm", "Quản lý". */
  locationLabel: string;
}

export interface Store {
  code: string;
  name: string;
  address: string;
}

export type OrderStatus =
  | "pending_payment"
  | "needs_review" // Cần kiểm tra (E10)
  | "confirmed" // Đã xác nhận
  | "picking" // Đang nhặt hàng
  | "short_stock" // Thiếu hàng (E14)
  | "packed" // Đã đóng gói
  | "handed_to_carrier" // Đã giao ĐVVC
  | "delivered"
  | "preparing" // Đang chuẩn bị (cửa hàng)
  | "ready" // Sẵn sàng
  | "picked_up" // Đã nhận
  | "cancelled"
  | "completed";

export type Fulfillment = "home" | "pickup";
export type PaymentMethod = "card" | "cod" | "pay_at_store";
/** Cách thu tại quầy (bước 33). */
export type CollectMethod = "cash" | "bank_qr" | "atm_card" | "credit_card";

export type AlterationStatus = "waiting" | "in_progress" | "done" | "delivered"; // Chờ sửa → Đang sửa → Xong → Đã giao khách

export interface AlterationTicket {
  id: string;
  orderCode: string;
  lineId: string;
  productName: string;
  colorName: string;
  size: string;
  lengthCm: number;
  status: AlterationStatus;
  dueAt: string;
  /** "KHO" hoặc mã cửa hàng: nơi sửa. */
  location: string;
}

export interface StaffOrderLine {
  id: string;
  sku: string;
  productCode: string;
  name: string;
  colorName: string;
  size: string;
  qty: number;
  unitPrice: number;
  /** Thành tiền sau phân bổ giảm giá (để hoàn tiền dòng, BR-17). */
  lineTotal: number;
  /** Vị trí kệ ở kho tổng (phiếu nhặt). */
  shelf: string | null;
  alterationLengthCm: number | null;
  /** Kho: số đã quét khi nhặt. */
  scanned: number;
  /** Kho: số thiếu đã báo (E14). */
  shortQty: number;
  /** Quản lý đã bỏ dòng và hoàn tiền dòng đó. */
  dropped: boolean;
  /** Nhận tại cửa hàng: hàng có sẵn ở cửa hàng hay chờ phiếu chuyển từ kho. */
  source: "store" | "transfer" | null;
  transferCode: string | null;
  /** Nhận tại cửa hàng: hàng đã có tại cửa hàng (sẵn có hoặc phiếu chuyển đã nhận). */
  availableAtStore: boolean;
}

export interface OrderEvent {
  at: string;
  status: OrderStatus | null;
  text: string;
  by: string | null;
}

export type OrderIssue =
  | {
      kind: "short_stock";
      reportedAt: string;
      reportedBy: string;
      note: string | null;
      lines: Array<{ lineId: string; sku: string; qtyShort: number }>;
      /** Quản lý đã chọn "Chờ hàng". */
      waitingSince: string | null;
    }
  | {
      kind: "payment_review";
      reportedAt: string;
      reason: "mismatch" | "double";
      expectedAmount: number;
      gatewayAmount: number;
    };

export interface StaffOrder {
  code: string;
  createdAt: string;
  status: OrderStatus;
  fulfillment: Fulfillment;
  storeCode: string | null;
  storeName: string | null;
  customer: { name: string; phone: string; email: string; isGuest: boolean };
  /** Giao tận nhà: địa chỉ 2 cấp đã ghép. */
  address: string | null;
  paymentMethod: PaymentMethod;
  /** Đã trả trước (thẻ). */
  paid: boolean;
  subtotal: number;
  shippingFee: number;
  pointsDiscount: number;
  total: number;
  /** Số tiền còn phải thu khi giao (COD / trả tại cửa hàng); 0 nếu đã trả. */
  amountDue: number;
  lines: StaffOrderLine[];
  alterations: AlterationTicket[];
  claimedBy: { id: string; name: string } | null;
  waybill: string | null;
  waybillError: string | null;
  weightKg: number | null;
  packedAt: string | null;
  handedOverAt: string | null;
  /** ĐVVC báo giao thất bại, kiện đang trả về kho (E17). */
  deliveryFailed: boolean;
  readyAt: string | null;
  holdUntil: string | null;
  pickedUpAt: string | null;
  collectedMethod: CollectMethod | null;
  issue: OrderIssue | null;
  history: OrderEvent[];
}

export interface Counted<T> {
  items: T[];
  counts: Record<string, number>;
}

export type WarehouseTab = "confirmed" | "picking" | "packed";
export type StoreTab = "new" | "preparing" | "ready" | "picked_up";
export type IssueTab = "short_stock" | "payment_review";

export type TransferStatus = "created" | "in_transit" | "received"; // Chờ gửi → Đang chuyển → Đã nhận

export interface TransferLine {
  sku: string;
  name: string;
  colorName: string;
  size: string;
  qty: number;
  shelf: string | null;
  /** Kho quét khi nhặt gửi. */
  scannedOut: number;
  /** Cửa hàng quét khi nhận. */
  scannedIn: number;
}

export interface Transfer {
  code: string;
  storeCode: string;
  storeName: string;
  orderCode: string;
  status: TransferStatus;
  createdAt: string;
  sentAt: string | null;
  receivedAt: string | null;
  lines: TransferLine[];
}

export interface PackResult {
  order: StaffOrder;
  /** E16: không tạo được vận đơn, đơn vẫn "Đã đóng gói". */
  waybillError: string | null;
}

export interface NavCounts {
  warehouseToPick: number;
  transfersToSend: number;
  storeNew: number;
  transfersIncoming: number;
  issues: number;
}

export type ErrorCode =
  | "UNAUTHENTICATED"
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "CONFLICT"
  | "VALIDATION_FAILED"
  | "INVALID_STATE"
  | "WRONG_ITEM"
  | "WRONG_STORE"
  | "CARRIER_ERROR"
  | "ACCOUNT_DISABLED"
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
