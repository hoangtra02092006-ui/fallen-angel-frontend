// Dữ liệu mẫu cho app nhân viên (docs/06-design/screens/README.md "Dữ liệu mẫu dùng chung").
// Chỉ dùng trong mocks/; màn hình không import file này.
import type { AlterationTicket, OrderStatus, Role, StaffOrder, StaffOrderLine, Store, Transfer } from "@/api/types";

export const STAFF_PASSWORD = "nhanvien123";

export interface SeedStaff {
  id: string;
  email: string;
  fullName: string;
  role: Role | null; // null = chưa gán vai trò
  storeCode: string | null;
  disabled: boolean;
}

export const STAFF: SeedStaff[] = [
  { id: "st-hung", email: "hung.tran@fallenangel.vn", fullName: "Trần Văn Hùng", role: "warehouse_staff", storeCode: null, disabled: false },
  { id: "st-mai", email: "mai.do@fallenangel.vn", fullName: "Đỗ Thị Mai", role: "warehouse_staff", storeCode: null, disabled: false },
  { id: "st-trang", email: "trang.le@fallenangel.vn", fullName: "Lê Thu Trang", role: "store_staff", storeCode: "HK", disabled: false },
  { id: "st-bao", email: "bao.vo@fallenangel.vn", fullName: "Võ Quốc Bảo", role: "store_staff", storeCode: "Q1", disabled: false },
  { id: "st-duc", email: "duc.pham@fallenangel.vn", fullName: "Phạm Minh Đức", role: "manager", storeCode: null, disabled: false },
  { id: "st-khoa", email: "khoa.nguyen@fallenangel.vn", fullName: "Nguyễn Đăng Khoa", role: null, storeCode: null, disabled: false },
];

export const STORES: Store[] = [
  { code: "HK", name: "CH Hoàn Kiếm", address: "35 Tràng Tiền, Phường Hoàn Kiếm, Hà Nội" },
  { code: "CG", name: "CH Cầu Giấy", address: "120 Xuân Thủy, Phường Cầu Giấy, Hà Nội" },
  { code: "Q1", name: "CH Quận 1", address: "88 Lê Lợi, Phường Sài Gòn, TP.HCM" },
  { code: "Q3", name: "CH Quận 3", address: "210 Võ Văn Tần, Phường Xuân Hòa, TP.HCM" },
  { code: "TD", name: "CH Thủ Đức", address: "15 Võ Văn Ngân, Phường Thủ Đức, TP.HCM" },
];
export const storeName = (code: string | null) => STORES.find((s) => s.code === code)?.name ?? null;

const PRODUCTS: Record<string, { name: string; price: number; shelf: string }> = {
  "FA-AT01": { name: "Áo thun cổ tròn cotton", price: 149000, shelf: "A-01-1" },
  "FA-AT02": { name: "Áo thun dài tay cổ lọ", price: 249000, shelf: "A-01-3" },
  "FA-AL01": { name: "Áo len cổ tim", price: 399000, shelf: "A-03-2" },
  "FA-SM01": { name: "Áo sơ mi linen dài tay", price: 499000, shelf: "B-01-2" },
  "FA-AK01": { name: "Áo khoác gió chống nước", price: 599000, shelf: "B-02-1" },
  "FA-QJ01": { name: "Quần jeans ống suông", price: 499000, shelf: "C-04-1" },
  "FA-QK01": { name: "Quần kaki slim", price: 449000, shelf: "C-04-2" },
  "FA-QL01": { name: "Quần linen ống rộng", price: 399000, shelf: "C-05-1" },
};
const COLORS: Record<string, string> = {
  TRANG: "Trắng",
  DEN: "Đen",
  BE: "Be",
  NAVY: "Xanh navy",
  XANHDAM: "Xanh đậm",
  KEM: "Kem",
  XAM: "Xám",
};

/** Tra tên/giá/kệ từ SKU dạng FA-AT01-TRANG-M. */
export function skuInfo(sku: string) {
  const m = /^(FA-[A-Z]{2}\d{2})-([A-Z]+)-([A-Z0-9]+)$/.exec(sku);
  if (!m) return null;
  const p = PRODUCTS[m[1]];
  const color = COLORS[m[2]];
  if (!p || !color) return null;
  return { productCode: m[1], name: p.name, price: p.price, shelf: p.shelf, colorName: color, size: m[3] };
}

let lineSeq = 0;
function L(
  sku: string,
  qty: number,
  o: Partial<Pick<StaffOrderLine, "scanned" | "shortQty" | "alterationLengthCm" | "source" | "transferCode" | "availableAtStore" | "lineTotal">> = {},
): StaffOrderLine {
  const info = skuInfo(sku)!;
  return {
    id: `ln-${++lineSeq}`,
    sku,
    productCode: info.productCode,
    name: info.name,
    colorName: info.colorName,
    size: info.size,
    qty,
    unitPrice: info.price,
    lineTotal: o.lineTotal ?? info.price * qty,
    shelf: info.shelf,
    alterationLengthCm: o.alterationLengthCm ?? null,
    scanned: o.scanned ?? 0,
    shortQty: o.shortQty ?? 0,
    dropped: false,
    source: o.source ?? null,
    transferCode: o.transferCode ?? null,
    availableAtStore: o.availableAtStore ?? o.source === "store",
  };
}

const t = (d: string) => `2026-${d}:00+07:00`; // "11-28T09:12" -> ISO giờ VN

const CUST = {
  lan: { name: "Nguyễn Thị Lan", phone: "0912345678", email: "lan.nguyen@example.com", isGuest: false },
  quan: { name: "Trần Minh Quân", phone: "0987654321", email: "quan.tran@example.com", isGuest: true },
  nam: { name: "Lê Hoàng Nam", phone: "0903111222", email: "nam.le@example.com", isGuest: false },
  ha: { name: "Phạm Thu Hà", phone: "0934555666", email: "ha.pham@example.com", isGuest: false },
  tu: { name: "Nguyễn Văn Tú", phone: "0977123456", email: "tu.nguyen@example.com", isGuest: true },
  khoa: { name: "Đặng Minh Khoa", phone: "0916222333", email: "khoa.dang@example.com", isGuest: false },
  anh: { name: "Hoàng Lan Anh", phone: "0945777888", email: "anh.hoang@example.com", isGuest: false },
  son: { name: "Vũ Thanh Sơn", phone: "0908444555", email: "son.vu@example.com", isGuest: false },
  hoa: { name: "Bùi Thị Hoa", phone: "0919888777", email: "hoa.bui@example.com", isGuest: false },
  linh: { name: "Trịnh Mỹ Linh", phone: "0936111000", email: "linh.trinh@example.com", isGuest: false },
  han: { name: "Lý Gia Hân", phone: "0907333222", email: "han.ly@example.com", isGuest: true },
  chau: { name: "Ngô Bảo Châu", phone: "0983222111", email: "chau.ngo@example.com", isGuest: true },
  huy: { name: "Đinh Quang Huy", phone: "0912000111", email: "huy.dinh@example.com", isGuest: false },
  ngoc: { name: "Phan Thị Ngọc", phone: "0978666555", email: "ngoc.phan@example.com", isGuest: false },
  long: { name: "Mạc Văn Long", phone: "0904999888", email: "long.mac@example.com", isGuest: true },
  thao: { name: "Đào Phương Thảo", phone: "0911777666", email: "thao.dao@example.com", isGuest: false },
  minh: { name: "Cao Nhật Minh", phone: "0932444333", email: "minh.cao@example.com", isGuest: false },
};

const HUNG = { id: "st-hung", name: "Trần Văn Hùng" };
const MAI = { id: "st-mai", name: "Đỗ Thị Mai" };

type SeedOrder = Partial<StaffOrder> & Pick<StaffOrder, "code" | "createdAt" | "status" | "fulfillment" | "customer" | "paymentMethod" | "lines">;

function order(o: SeedOrder & { paidOverride?: boolean }): StaffOrder {
  const subtotal = o.lines.reduce((s, l) => s + l.lineTotal, 0);
  const shippingFee = o.shippingFee ?? 0;
  const pointsDiscount = o.pointsDiscount ?? 0;
  const total = subtotal + shippingFee - pointsDiscount;
  const paid = o.paidOverride ?? o.paymentMethod === "card";
  const history = o.history ?? [{ at: o.createdAt, status: "confirmed" as OrderStatus, text: "Đơn được xác nhận", by: null }];
  return {
    storeCode: null,
    address: null,
    alterations: [],
    claimedBy: null,
    waybill: null,
    waybillError: null,
    weightKg: null,
    packedAt: null,
    handedOverAt: null,
    deliveryFailed: false,
    readyAt: null,
    holdUntil: null,
    pickedUpAt: null,
    collectedMethod: null,
    issue: null,
    ...o,
    storeName: o.storeCode ? storeName(o.storeCode) : null,
    paid,
    subtotal,
    shippingFee,
    pointsDiscount,
    total,
    amountDue: o.amountDue ?? (paid ? 0 : total),
    history,
  };
}

function alt(orderCode: string, line: StaffOrderLine, location: string, status: AlterationTicket["status"], dueAt: string): AlterationTicket {
  return {
    id: `alt-${orderCode.slice(-4)}`,
    orderCode,
    lineId: line.id,
    productName: line.name,
    colorName: line.colorName,
    size: line.size,
    lengthCm: line.alterationLengthCm ?? 0,
    status,
    dueAt,
    location,
  };
}

export interface SeedState {
  orders: StaffOrder[];
  transfers: Transfer[];
  /** Đơn dùng để minh họa E13: lần đầu bấm "Nhận đơn" thì người khác vừa nhận trước. */
  raceClaimOrder: string;
  /** Đơn dùng để minh họa E16 ở lần đóng gói đầu. */
  waybillFailOrder: string;
}

export function seedState(): SeedState {
  lineSeq = 0;
  const HN = (s: string) => `${s}, Hà Nội`;

  // ----- Giao tận nhà (kho tổng) -----
  const o0049Pants = L("FA-QK01-BE-M", 1, { alterationLengthCm: 96 });
  const o0049 = order({
    code: "FA-261127-0049",
    createdAt: t("11-27T15:02"),
    status: "picking",
    fulfillment: "home",
    customer: CUST.khoa,
    address: HN("18 Đội Cấn, Phường Ba Đình"),
    paymentMethod: "cod",
    lines: [L("FA-AT01-TRANG-S", 1, { scanned: 1 }), o0049Pants],
    claimedBy: HUNG,
  });
  o0049.alterations = [alt(o0049.code, o0049Pants, "KHO", "waiting", t("12-01T18:00"))];

  const home: StaffOrder[] = [
    order({
      code: "FA-261128-0031",
      createdAt: t("11-28T09:12"),
      status: "confirmed",
      fulfillment: "home",
      customer: CUST.nam,
      address: HN("27 Kim Mã, Phường Giảng Võ"),
      paymentMethod: "card",
      lines: [L("FA-AT01-DEN-L", 2, { lineTotal: 268000 }), L("FA-SM01-TRANG-L", 1)],
    }),
    order({
      code: "FA-261128-0021",
      createdAt: t("11-28T09:40"),
      status: "confirmed",
      fulfillment: "home",
      customer: CUST.ha,
      address: "5 Trần Phú, Phường Hải Châu, Đà Nẵng",
      paymentMethod: "cod",
      shippingFee: 50000,
      lines: [L("FA-QL01-BE-M", 1)],
    }),
    order({
      code: "FA-261128-0035",
      createdAt: t("11-28T13:30"),
      status: "confirmed",
      fulfillment: "home",
      customer: CUST.tu,
      address: "102 Nguyễn Văn Linh, Phường Tân Thuận, TP.HCM",
      paymentMethod: "card",
      lines: [L("FA-AK01-DEN-M", 1)],
    }),
    o0049,
    order({
      code: "FA-261128-0027",
      createdAt: t("11-28T08:05"),
      status: "picking",
      fulfillment: "home",
      customer: CUST.anh,
      address: HN("9 Hàng Bài, Phường Hoàn Kiếm"),
      paymentMethod: "cod",
      shippingFee: 50000,
      lines: [L("FA-AT02-DEN-M", 1)],
      claimedBy: MAI,
    }),
    order({
      code: "FA-261128-0033",
      createdAt: t("11-28T10:48"),
      status: "picking",
      fulfillment: "home",
      customer: CUST.son,
      address: HN("66 Láng Hạ, Phường Láng"),
      paymentMethod: "card",
      lines: [L("FA-AL01-XAM-M", 1, { scanned: 1 }), L("FA-QJ01-XANHDAM-L", 1, { scanned: 1 })],
      claimedBy: HUNG,
    }),
    order({
      code: "FA-261128-0018",
      createdAt: t("11-28T07:55"),
      status: "packed",
      fulfillment: "home",
      customer: CUST.thao,
      address: HN("3 Phan Đình Phùng, Phường Ba Đình"),
      paymentMethod: "card",
      lines: [L("FA-AT01-BE-M", 2, { scanned: 2, lineTotal: 268000 }), L("FA-QK01-DEN-M", 1, { scanned: 1 })],
      claimedBy: HUNG,
      waybill: "GHN7T3M9QA",
      weightKg: 0.9,
      packedAt: t("11-28T16:40"),
    }),
    order({
      code: "FA-261128-0016",
      createdAt: t("11-28T07:20"),
      status: "packed",
      fulfillment: "home",
      customer: CUST.minh,
      address: "40 Pasteur, Phường Sài Gòn, TP.HCM",
      paymentMethod: "cod",
      lines: [L("FA-AK01-NAVY-L", 1, { scanned: 1 })],
      claimedBy: MAI,
      waybill: "GHN2R8B4KD",
      weightKg: 0.7,
      packedAt: t("11-28T15:05"),
    }),
    order({
      code: "FA-261128-0029",
      createdAt: t("11-28T10:02"),
      status: "packed",
      fulfillment: "home",
      customer: CUST.nam,
      address: HN("27 Kim Mã, Phường Giảng Võ"),
      paymentMethod: "card",
      lines: [L("FA-SM01-TRANG-M", 1, { scanned: 1 })],
      claimedBy: HUNG,
      weightKg: 0.4,
      packedAt: t("11-28T17:10"),
      waybillError: "Không tạo được vận đơn, thử lại sau.",
    }),
    order({
      code: "FA-261127-0057",
      createdAt: t("11-27T11:30"),
      status: "handed_to_carrier",
      fulfillment: "home",
      customer: CUST.quan,
      address: "88 Nguyễn Huệ, Phường Sài Gòn, TP.HCM",
      paymentMethod: "card",
      lines: [L("FA-AK01-DEN-L", 1, { scanned: 1 })],
      waybill: "GHN5K8Q2LX",
      handedOverAt: t("11-28T09:00"),
    }),
    order({
      code: "FA-261128-0013",
      createdAt: t("11-28T08:30"),
      status: "handed_to_carrier",
      fulfillment: "home",
      customer: CUST.ha,
      address: "5 Trần Phú, Phường Hải Châu, Đà Nẵng",
      paymentMethod: "cod",
      shippingFee: 50000,
      lines: [L("FA-AT02-DEN-S", 1, { scanned: 1 })],
      waybill: "GHN9D4F1ZP",
      handedOverAt: t("11-28T17:30"),
      deliveryFailed: true,
    }),
    order({
      code: "FA-261125-0071",
      createdAt: t("11-25T19:45"),
      status: "handed_to_carrier",
      fulfillment: "home",
      customer: CUST.hoa,
      address: "21 Lê Lợi, Phường Thuận Hóa, Huế",
      paymentMethod: "card",
      shippingFee: 50000,
      pointsDiscount: 10000,
      lines: [L("FA-AT01-BE-M", 1, { scanned: 1 })],
      waybill: "GHN3H6W2PL",
      handedOverAt: t("11-26T10:15"),
      deliveryFailed: true,
    }),
    order({
      code: "FA-261128-0019",
      createdAt: t("11-28T08:47"),
      status: "short_stock",
      fulfillment: "home",
      customer: CUST.quan,
      address: "88 Nguyễn Huệ, Phường Sài Gòn, TP.HCM",
      paymentMethod: "card",
      lines: [L("FA-QK01-BE-L", 1, { shortQty: 1 }), L("FA-AT01-DEN-M", 1, { scanned: 1 })],
      claimedBy: MAI,
      issue: null,
    }),
    order({
      code: "FA-261128-0024",
      createdAt: t("11-28T09:58"),
      status: "short_stock",
      fulfillment: "home",
      customer: CUST.linh,
      address: HN("11 Lý Nam Đế, Phường Hoàn Kiếm"),
      paymentMethod: "cod",
      shippingFee: 50000,
      lines: [L("FA-AL01-KEM-S", 1, { shortQty: 1 })],
      claimedBy: HUNG,
    }),
    order({
      code: "FA-261127-0061",
      createdAt: t("11-27T20:10"),
      status: "needs_review",
      fulfillment: "home",
      customer: CUST.quan,
      address: "88 Nguyễn Huệ, Phường Sài Gòn, TP.HCM",
      paymentMethod: "card",
      lines: [L("FA-AK01-DEN-M", 1)],
    }),
  ];
  const byCode = (c: string) => home.find((o) => o.code === c)!;
  const s19 = byCode("FA-261128-0019");
  s19.issue = { kind: "short_stock", reportedAt: t("11-28T10:20"), reportedBy: MAI.name, note: "Kệ C-04-2 hết size L", lines: [{ lineId: s19.lines[0].id, sku: s19.lines[0].sku, qtyShort: 1 }], waitingSince: null };
  const s24 = byCode("FA-261128-0024");
  s24.issue = { kind: "short_stock", reportedAt: t("11-28T11:05"), reportedBy: HUNG.name, note: null, lines: [{ lineId: s24.lines[0].id, sku: s24.lines[0].sku, qtyShort: 1 }], waitingSince: null };
  const r61 = byCode("FA-261127-0061");
  r61.issue = { kind: "payment_review", reportedAt: t("11-27T20:14"), reason: "mismatch", expectedAmount: 599000, gatewayAmount: 549000 };
  r61.paid = false;
  r61.amountDue = 0;

  // ----- Nhận tại cửa hàng -----
  const lanPants = L("FA-QJ01-XANHDAM-M", 1, { alterationLengthCm: 98, source: "transfer", transferCode: "PC-261127-003" });
  const o0042 = order({
    code: "FA-261127-0042",
    createdAt: t("11-27T10:05"),
    status: "confirmed",
    fulfillment: "pickup",
    storeCode: "HK",
    customer: CUST.lan,
    paymentMethod: "pay_at_store",
    pointsDiscount: 80000,
    lines: [L("FA-AT01-TRANG-M", 2, { source: "store", lineTotal: 268000 }), lanPants],
  });
  o0042.alterations = [alt(o0042.code, lanPants, "HK", "waiting", t("12-03T18:00"))];

  const pickup: StaffOrder[] = [
    o0042,
    order({
      code: "FA-261128-0040",
      createdAt: t("11-28T15:10"),
      status: "confirmed",
      fulfillment: "pickup",
      storeCode: "HK",
      customer: CUST.chau,
      paymentMethod: "card",
      lines: [L("FA-AL01-KEM-M", 1, { source: "store" })],
    }),
    order({
      code: "FA-261126-0012",
      createdAt: t("11-26T14:22"),
      status: "preparing",
      fulfillment: "pickup",
      storeCode: "HK",
      customer: CUST.huy,
      paymentMethod: "pay_at_store",
      lines: [L("FA-QK01-DEN-L", 1, { source: "transfer", transferCode: "PC-261126-002" }), L("FA-AT02-XAM-L", 1, { source: "store" })],
      history: [
        { at: t("11-26T14:22"), status: "confirmed", text: "Đơn được xác nhận", by: null },
        { at: t("11-27T09:10"), status: "preparing", text: "Bắt đầu chuẩn bị", by: "Lê Thu Trang" },
      ],
    }),
    order({
      code: "FA-261124-0008",
      createdAt: t("11-24T18:40"),
      status: "ready",
      fulfillment: "pickup",
      storeCode: "HK",
      customer: CUST.ngoc,
      paymentMethod: "pay_at_store",
      lines: [L("FA-AT02-XAM-L", 1, { source: "store" })],
      readyAt: t("11-25T11:00"),
      holdUntil: t("12-09T22:00"),
      history: [
        { at: t("11-24T18:40"), status: "confirmed", text: "Đơn được xác nhận", by: null },
        { at: t("11-25T09:30"), status: "preparing", text: "Bắt đầu chuẩn bị", by: "Lê Thu Trang" },
        { at: t("11-25T11:00"), status: "ready", text: "Sẵn sàng giao khách, đã gửi email mã QR", by: "Lê Thu Trang" },
      ],
    }),
    order({
      code: "FA-261128-0045",
      createdAt: t("11-28T12:15"),
      status: "ready",
      fulfillment: "pickup",
      storeCode: "HK",
      customer: CUST.thao,
      paymentMethod: "card",
      lines: [L("FA-AT01-NAVY-S", 1, { source: "store" })],
      readyAt: t("11-29T10:00"),
      holdUntil: t("12-13T22:00"),
    }),
    order({
      code: "FA-261120-0003",
      createdAt: t("11-20T09:00"),
      status: "picked_up",
      fulfillment: "pickup",
      storeCode: "HK",
      customer: CUST.minh,
      paymentMethod: "pay_at_store",
      lines: [L("FA-SM01-TRANG-M", 1, { source: "store" })],
      readyAt: t("11-21T10:00"),
      holdUntil: t("12-05T22:00"),
      pickedUpAt: t("11-22T17:45"),
      collectedMethod: "cash",
      amountDue: 0,
      paidOverride: true,
    }),
    order({
      code: "FA-261128-0044",
      createdAt: t("11-28T11:20"),
      status: "ready",
      fulfillment: "pickup",
      storeCode: "Q1",
      customer: CUST.long,
      paymentMethod: "card",
      lines: [L("FA-AK01-DEN-M", 1, { source: "store" })],
      readyAt: t("11-29T15:00"),
      holdUntil: t("12-13T22:00"),
    }),
    order({
      code: "FA-261128-0050",
      createdAt: t("11-28T16:30"),
      status: "confirmed",
      fulfillment: "pickup",
      storeCode: "Q1",
      customer: CUST.nam,
      paymentMethod: "pay_at_store",
      lines: [L("FA-QL01-TRANG-S", 1, { source: "store" })],
    }),
    order({
      code: "FA-261128-0047",
      createdAt: t("11-28T14:05"),
      status: "confirmed",
      fulfillment: "pickup",
      storeCode: "TD",
      customer: CUST.anh,
      paymentMethod: "card",
      lines: [L("FA-QL01-TRANG-S", 1, { source: "transfer", transferCode: "PC-261128-005" }), L("FA-AT01-NAVY-L", 1, { source: "transfer", transferCode: "PC-261128-005" })],
    }),
    order({
      code: "FA-261128-0039",
      createdAt: t("11-28T13:02"),
      status: "confirmed",
      fulfillment: "pickup",
      storeCode: "CG",
      customer: CUST.son,
      paymentMethod: "pay_at_store",
      lines: [L("FA-SM01-TRANG-M", 1, { source: "transfer", transferCode: "PC-261128-004" })],
    }),
    order({
      code: "FA-261127-0066",
      createdAt: t("11-27T20:58"),
      status: "needs_review",
      fulfillment: "pickup",
      storeCode: "Q1",
      customer: CUST.han,
      paymentMethod: "card",
      lines: [L("FA-AT02-XAM-M", 1, { source: "store" }), L("FA-AT01-TRANG-M", 1, { source: "store" })],
    }),
  ];
  const r66 = pickup.find((o) => o.code === "FA-261127-0066")!;
  r66.issue = { kind: "payment_review", reportedAt: t("11-27T21:02"), reason: "double", expectedAmount: 398000, gatewayAmount: 796000 };

  const tl = (sku: string, qty: number, scannedOut = 0, scannedIn = 0) => {
    const i = skuInfo(sku)!;
    return { sku, name: i.name, colorName: i.colorName, size: i.size, qty, shelf: i.shelf, scannedOut, scannedIn };
  };
  const transfers: Transfer[] = [
    { code: "PC-261127-003", storeCode: "HK", storeName: "CH Hoàn Kiếm", orderCode: "FA-261127-0042", status: "created", createdAt: t("11-27T10:06"), sentAt: null, receivedAt: null, lines: [tl("FA-QJ01-XANHDAM-M", 1)] },
    { code: "PC-261128-004", storeCode: "CG", storeName: "CH Cầu Giấy", orderCode: "FA-261128-0039", status: "created", createdAt: t("11-28T13:03"), sentAt: null, receivedAt: null, lines: [tl("FA-SM01-TRANG-M", 1)] },
    { code: "PC-261128-005", storeCode: "TD", storeName: "CH Thủ Đức", orderCode: "FA-261128-0047", status: "created", createdAt: t("11-28T14:06"), sentAt: null, receivedAt: null, lines: [tl("FA-QL01-TRANG-S", 1), tl("FA-AT01-NAVY-L", 1)] },
    { code: "PC-261126-002", storeCode: "HK", storeName: "CH Hoàn Kiếm", orderCode: "FA-261126-0012", status: "in_transit", createdAt: t("11-26T14:23"), sentAt: t("11-27T17:00"), receivedAt: null, lines: [tl("FA-QK01-DEN-L", 1, 1)] },
    { code: "PC-261125-001", storeCode: "HK", storeName: "CH Hoàn Kiếm", orderCode: "FA-261124-0008", status: "received", createdAt: t("11-24T18:41"), sentAt: t("11-24T20:00"), receivedAt: t("11-25T09:20"), lines: [tl("FA-AT02-XAM-L", 1, 1, 1)] },
  ];

  return { orders: [...home, ...pickup], transfers, raceClaimOrder: "FA-261128-0021", waybillFailOrder: "FA-261128-0035" };
}
