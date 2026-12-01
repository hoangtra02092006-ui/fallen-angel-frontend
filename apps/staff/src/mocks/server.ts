// "Backend giả" cho app nhân viên, chạy trong trình duyệt, lưu localStorage.
// Kiểm vai trò và điểm làm việc như máy chủ thật (BR-20, E1, AC-14, AC-15); thao tác bị từ chối được ghi nhật ký.
// Bước nối API thật: xóa thư mục mocks/ và đổi các hàm trong api/index.ts sang gọi HTTP.
import {
  ApiError,
  type AlterationTicket,
  type CollectMethod,
  type Counted,
  type IssueTab,
  type NavCounts,
  type OrderStatus,
  type PackResult,
  type Role,
  type StaffOrder,
  type StaffUser,
  type StoreTab,
  type Transfer,
  type WarehouseTab,
} from "@/api/types";
import { packBlockers, readyBlockers } from "@/api/rules";
import { STAFF, STAFF_PASSWORD, STORES, seedState, skuInfo, storeName, type SeedState } from "./data";

const DB_KEY = "fa-staff-mock-db-v1";
const SESSION_KEY = "fa-staff-session";
const PICKUP_HOLD_DAYS = 14; // BR-07
const vnd = (n: number) => `${n.toLocaleString("vi-VN").replace(/,/g, ".")}đ`;
const MSG_FORBIDDEN = "Bạn không có quyền thực hiện thao tác này."; // E1
const MSG_ORDER_NOT_FOUND = "Không tìm thấy đơn hàng, vui lòng kiểm tra lại mã."; // E2

/* ---------------- Kịch bản giả lập qua URL: ?mock=slow|error|empty|reset ---------------- */
export function scenario(): string | null {
  return new URLSearchParams(window.location.search).get("mock");
}
export async function latency(kind: "read" | "write" = "read") {
  const s = scenario();
  await new Promise((r) => setTimeout(r, s === "slow" ? 2500 : kind === "write" ? 400 : 200));
  if (s === "error" && kind === "read") throw new ApiError("SERVER_ERROR", "Không tải được dữ liệu. Vui lòng thử lại.");
}
const isEmpty = () => scenario() === "empty";

/* ---------------- DB ---------------- */
interface Db extends SeedState {
  v: 1;
  stock: Record<string, { onHand: number; reserved: number }>; // `${loc}|${sku}`
  audit: Array<{ at: string; staff: string; action: string; target: string; result: "ok" | "denied" }>;
  outbox: Array<{ at: string; to: string; template: string; orderCode: string }>; // email M02/M03/M04...
  refunds: Array<{ at: string; orderCode: string; amount: number; points: number; reason: string }>;
  raceDone: boolean;
  waybillFailDone: boolean;
}

let cache: Db | null = null;
function fresh(): Db {
  return { v: 1, ...seedState(), stock: {}, audit: [], outbox: [], refunds: [], raceDone: false, waybillFailDone: false };
}
// ?mock=reset: xóa dữ liệu + phiên ngay khi nạp trang, trước khi router chuyển hướng làm mất tham số.
if (scenario() === "reset") {
  localStorage.removeItem(DB_KEY);
  localStorage.removeItem(SESSION_KEY);
}
function db(): Db {
  if (cache) return cache;
  const raw = localStorage.getItem(DB_KEY);
  cache = raw ? (JSON.parse(raw) as Db) : fresh();
  if (!raw) save();
  return cache;
}
function save() {
  localStorage.setItem(DB_KEY, JSON.stringify(cache));
}
/** Tab khác vừa ghi dữ liệu: bỏ cache để đọc lại (giả lập SSE). */
export function dropCache() {
  cache = null;
}
export const DB_STORAGE_KEY = DB_KEY;

const now = () => new Date().toISOString();
const clone = <T>(x: T): T => JSON.parse(JSON.stringify(x)) as T;

function stockOf(loc: string, sku: string) {
  const d = db();
  const k = `${loc}|${sku}`;
  if (!d.stock[k]) d.stock[k] = { onHand: 10, reserved: 2 };
  return d.stock[k];
}

/* ---------------- Phiên & quyền ---------------- */
function toUser(s: (typeof STAFF)[number]): StaffUser {
  return {
    id: s.id,
    email: s.email,
    fullName: s.fullName,
    role: s.role as Role,
    storeCode: s.storeCode,
    locationLabel: s.role === "warehouse_staff" ? "Kho tổng" : s.role === "manager" ? "Quản lý" : (storeName(s.storeCode) ?? ""),
  };
}

function me(): StaffUser {
  const id = localStorage.getItem(SESSION_KEY);
  const s = STAFF.find((x) => x.id === id && x.role && !x.disabled);
  if (!s) throw new ApiError("UNAUTHENTICATED", "Phiên đăng nhập đã hết. Vui lòng đăng nhập lại.");
  return toUser(s);
}

function audit(u: StaffUser, action: string, target: string, result: "ok" | "denied") {
  db().audit.push({ at: now(), staff: `${u.fullName} (${u.role})`, action, target, result });
  save();
}

function deny(u: StaffUser, action: string, target: string): never {
  audit(u, action, target, "denied");
  throw new ApiError("FORBIDDEN", MSG_FORBIDDEN);
}

function requireRole(action: string, target: string, ...roles: Role[]): StaffUser {
  const u = me();
  if (!roles.includes(u.role)) deny(u, action, target);
  return u;
}

function findOrder(code: string): StaffOrder {
  const o = db().orders.find((x) => x.code === code.trim().toUpperCase());
  if (!o) throw new ApiError("NOT_FOUND", MSG_ORDER_NOT_FOUND);
  return o;
}

/** NV kho chỉ thấy đơn của kho tổng (giao tận nhà). */
function warehouseOrder(u: StaffUser, code: string, action: string): StaffOrder {
  const o = findOrder(code);
  if (o.fulfillment !== "home") deny(u, action, o.code);
  return o;
}

/** NV cửa hàng chỉ thao tác đơn của cửa hàng mình (BR-20, AC-14). */
function storeOrder(u: StaffUser, code: string, action: string): StaffOrder {
  const o = findOrder(code);
  if (o.fulfillment !== "pickup" || o.storeCode !== u.storeCode) deny(u, action, o.code);
  return o;
}

function setStatus(o: StaffOrder, status: OrderStatus, text: string, by: string | null) {
  o.status = status;
  o.history.push({ at: now(), status, text, by });
}
function note(o: StaffOrder, text: string, by: string | null) {
  o.history.push({ at: now(), status: null, text, by });
}
function email(o: StaffOrder, template: string) {
  db().outbox.push({ at: now(), to: o.customer.email, template, orderCode: o.code });
}
function invalid(message: string): never {
  throw new ApiError("INVALID_STATE", message);
}

/* ---------------- Auth (N00) ---------------- */
export function staffLogin(email: string, password: string): StaffUser {
  const fields: Record<string, string> = {};
  if (!email.trim()) fields.email = "Vui lòng nhập email.";
  if (!password) fields.password = "Vui lòng nhập mật khẩu.";
  if (Object.keys(fields).length) throw new ApiError("VALIDATION_FAILED", "Vui lòng nhập đủ thông tin.", fields);
  const s = STAFF.find((x) => x.email === email.trim().toLowerCase());
  if (!s || password !== STAFF_PASSWORD) throw new ApiError("UNAUTHENTICATED", "Email hoặc mật khẩu không đúng.");
  if (!s.role || s.disabled) throw new ApiError("ACCOUNT_DISABLED", "Tài khoản chưa được gán vai trò hoặc đã bị khóa. Vui lòng liên hệ quản lý.");
  localStorage.setItem(SESSION_KEY, s.id);
  return toUser(s);
}
export function staffRenew(): StaffUser | null {
  try {
    return me();
  } catch {
    return null;
  }
}
export function staffLogout() {
  localStorage.removeItem(SESSION_KEY);
}

export function navCounts(): NavCounts {
  const u = me();
  const d = db();
  const e = isEmpty();
  return {
    warehouseToPick: u.role === "warehouse_staff" && !e ? d.orders.filter((o) => o.fulfillment === "home" && o.status === "confirmed").length : 0,
    transfersToSend: u.role === "warehouse_staff" && !e ? d.transfers.filter((t) => t.status === "created").length : 0,
    storeNew: u.role === "store_staff" && !e ? d.orders.filter((o) => o.storeCode === u.storeCode && o.status === "confirmed").length : 0,
    transfersIncoming: u.role === "store_staff" && !e ? d.transfers.filter((t) => t.storeCode === u.storeCode && t.status === "in_transit").length : 0,
    issues: u.role === "manager" && !e ? d.orders.filter((o) => o.status === "short_stock" || o.status === "needs_review").length : 0,
  };
}

/* ---------------- Kho: W01-W04 ---------------- */
const WH_TAB: Record<WarehouseTab, OrderStatus[]> = { confirmed: ["confirmed"], picking: ["picking", "short_stock"], packed: ["packed"] };

export function whListOrders(tab: WarehouseTab): Counted<StaffOrder> {
  requireRole("warehouse.orders.list", "-", "warehouse_staff");
  const home = isEmpty() ? [] : db().orders.filter((o) => o.fulfillment === "home");
  const counts = Object.fromEntries(Object.entries(WH_TAB).map(([k, st]) => [k, home.filter((o) => st.includes(o.status)).length]));
  const items = home.filter((o) => WH_TAB[tab].includes(o.status)).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  return { items: clone(items), counts };
}

export function whGetOrder(code: string): StaffOrder {
  const u = requireRole("warehouse.orders.get", code, "warehouse_staff");
  return clone(warehouseOrder(u, code, "warehouse.orders.get"));
}

/** E13: nhận đơn bằng cập nhật có điều kiện, chỉ người bấm trước nhận được. */
export function whClaim(code: string): StaffOrder {
  const u = requireRole("warehouse.orders.claim", code, "warehouse_staff");
  const d = db();
  const o = warehouseOrder(u, code, "warehouse.orders.claim");
  if (o.code === d.raceClaimOrder && !d.raceDone) {
    // Minh họa E13: đồng nghiệp vừa nhận trước một nhịp.
    d.raceDone = true;
    o.claimedBy = { id: "st-mai", name: "Đỗ Thị Mai" };
    if (u.id === "st-mai") o.claimedBy = { id: "st-hung", name: "Trần Văn Hùng" };
    setStatus(o, "picking", "Nhận đơn, bắt đầu nhặt", o.claimedBy.name);
    save();
    throw new ApiError("CONFLICT", "Đơn đã có người nhận.");
  }
  if (o.status !== "confirmed" || o.claimedBy) {
    save();
    throw new ApiError("CONFLICT", "Đơn đã có người nhận.");
  }
  o.claimedBy = { id: u.id, name: u.fullName };
  setStatus(o, "picking", "Nhận đơn, bắt đầu nhặt", u.fullName);
  audit(u, "warehouse.orders.claim", o.code, "ok");
  save();
  return clone(o);
}

function mustOwnPicking(u: StaffUser, o: StaffOrder) {
  if (o.status !== "picking") invalid("Đơn không ở trạng thái đang nhặt.");
  if (o.claimedBy?.id !== u.id) throw new ApiError("CONFLICT", `Đơn đang do ${o.claimedBy?.name ?? "người khác"} nhặt.`);
}

/** E15: quét sai sản phẩm báo đỏ. Máy quét gõ SKU như bàn phím. */
export function whScan(code: string, rawSku: string): StaffOrder {
  const u = requireRole("warehouse.orders.scan", code, "warehouse_staff");
  const o = warehouseOrder(u, code, "warehouse.orders.scan");
  mustOwnPicking(u, o);
  const sku = rawSku.trim().toUpperCase();
  if (!sku) throw new ApiError("VALIDATION_FAILED", "Vui lòng quét hoặc nhập mã hàng.");
  const line = o.lines.find((l) => l.sku === sku && !l.dropped);
  if (!line) throw new ApiError("WRONG_ITEM", "Sản phẩm không thuộc đơn này.");
  if (line.scanned + line.shortQty >= line.qty) throw new ApiError("WRONG_ITEM", `Đã quét đủ ${line.qty} × ${sku}.`);
  line.scanned += 1;
  save();
  return clone(o);
}

/** E14: báo thiếu hàng → "Thiếu hàng", báo quản lý. */
export function whReportShortage(code: string, lines: Array<{ lineId: string; qtyShort: number }>, noteText: string): StaffOrder {
  const u = requireRole("warehouse.orders.report_shortage", code, "warehouse_staff");
  const o = warehouseOrder(u, code, "warehouse.orders.report_shortage");
  mustOwnPicking(u, o);
  const picked = lines.filter((x) => x.qtyShort > 0);
  if (!picked.length) throw new ApiError("VALIDATION_FAILED", "Chọn ít nhất 1 dòng bị thiếu.", { lines: "Chọn ít nhất 1 dòng bị thiếu." });
  const issueLines = picked.map((x) => {
    const l = o.lines.find((y) => y.id === x.lineId);
    if (!l) throw new ApiError("VALIDATION_FAILED", "Dòng hàng không thuộc đơn.");
    const q = Math.min(x.qtyShort, l.qty - l.scanned);
    if (q <= 0) throw new ApiError("VALIDATION_FAILED", `Dòng ${l.sku} đã quét đủ.`);
    l.shortQty = q;
    return { lineId: l.id, sku: l.sku, qtyShort: q };
  });
  o.issue = { kind: "short_stock", reportedAt: now(), reportedBy: u.fullName, note: noteText.trim() || null, lines: issueLines, waitingSince: null };
  setStatus(o, "short_stock", `Báo thiếu hàng: ${issueLines.map((x) => `${x.sku} thiếu ${x.qtyShort}`).join(", ")}`, u.fullName);
  audit(u, "warehouse.orders.report_shortage", o.code, "ok");
  save();
  return clone(o);
}

function tryCreateWaybill(o: StaffOrder): string | null {
  const d = db();
  if (scenario() === "carrier-fail" || (o.code === d.waybillFailOrder && !d.waybillFailDone)) {
    d.waybillFailDone = true;
    o.waybillError = "Không tạo được vận đơn, thử lại sau."; // E16
    return o.waybillError;
  }
  o.waybill = `GHN${Math.random().toString(36).slice(2, 9).toUpperCase().padEnd(7, "X")}`;
  o.waybillError = null;
  return null;
}

/** Bước 23: "Đã đóng gói" + cân nặng → tạo vận đơn. Chặn khi chưa quét đủ hoặc phiếu sửa chưa Xong (22a). */
export function whPack(code: string, weightKg: number): PackResult {
  const u = requireRole("warehouse.orders.pack", code, "warehouse_staff");
  const o = warehouseOrder(u, code, "warehouse.orders.pack");
  mustOwnPicking(u, o);
  if (!(weightKg > 0 && weightKg <= 30)) throw new ApiError("VALIDATION_FAILED", "Nhập cân nặng từ 0,1 đến 30 kg.", { weightKg: "Nhập cân nặng từ 0,1 đến 30 kg." });
  const b = packBlockers(o);
  if (b.length) invalid(`Chưa đóng gói được: ${b.join(" và ")}.`);
  o.weightKg = weightKg;
  o.packedAt = now();
  setStatus(o, "packed", `Đã đóng gói, ${weightKg} kg`, u.fullName);
  const err = tryCreateWaybill(o);
  if (!err) note(o, `Tạo vận đơn ${o.waybill}`, null);
  audit(u, "warehouse.orders.pack", o.code, "ok");
  save();
  return { order: clone(o), waybillError: err };
}

/** E16: thử lại tạo vận đơn cho đơn đã đóng gói. */
export function whRetryWaybill(code: string): PackResult {
  const u = requireRole("warehouse.orders.retry_waybill", code, "warehouse_staff");
  const o = warehouseOrder(u, code, "warehouse.orders.retry_waybill");
  if (o.status !== "packed" || o.waybill) invalid("Đơn đã có vận đơn.");
  const err = tryCreateWaybill(o);
  if (!err) note(o, `Tạo vận đơn ${o.waybill}`, null);
  save();
  return { order: clone(o), waybillError: err };
}

/** W04: kiện đã đóng gói, có vận đơn, chờ bàn giao. */
export function whHandoverQueue(): StaffOrder[] {
  requireRole("warehouse.handover.list", "-", "warehouse_staff");
  if (isEmpty()) return [];
  return clone(db().orders.filter((o) => o.status === "packed" && o.waybill).sort((a, b) => (a.packedAt ?? "").localeCompare(b.packedAt ?? "")));
}

/** W04: kiểm 1 nhãn quét có thuộc danh sách chờ bàn giao không. */
export function whCheckWaybill(waybill: string): StaffOrder {
  requireRole("warehouse.handover.scan", waybill, "warehouse_staff");
  const w = waybill.trim().toUpperCase();
  const o = db().orders.find((x) => x.waybill === w);
  if (!o) throw new ApiError("NOT_FOUND", "Không tìm thấy kiện với mã vận đơn này.");
  if (o.status !== "packed") throw new ApiError("INVALID_STATE", `Kiện ${w} không ở trạng thái chờ bàn giao.`);
  return clone(o);
}

/** Bước 24, AC-10: bàn giao ĐVVC → trừ tồn thực của kho, bỏ giữ hàng, email M02. */
export function whHandover(waybills: string[]): StaffOrder[] {
  const u = requireRole("warehouse.handover.confirm", waybills.join(","), "warehouse_staff");
  if (!waybills.length) throw new ApiError("VALIDATION_FAILED", "Quét ít nhất 1 kiện.");
  const d = db();
  const list = waybills.map((w) => {
    const o = d.orders.find((x) => x.waybill === w && x.status === "packed");
    if (!o) invalid(`Kiện ${w} không còn chờ bàn giao.`);
    return o;
  });
  for (const o of list) {
    for (const l of o.lines.filter((x) => !x.dropped)) {
      const s = stockOf("KHO", l.sku);
      s.onHand -= l.qty;
      s.reserved = Math.max(0, s.reserved - l.qty);
    }
    o.handedOverAt = now();
    setStatus(o, "handed_to_carrier", `Bàn giao ĐVVC, vận đơn ${o.waybill}`, u.fullName);
    email(o, "M02");
  }
  audit(u, "warehouse.handover.confirm", waybills.join(","), "ok");
  save();
  return clone(list);
}

/* ---------------- Kho: W05 phiếu chuyển ---------------- */
export function whListTransfers(): Transfer[] {
  requireRole("warehouse.transfers.list", "-", "warehouse_staff");
  if (isEmpty()) return [];
  return clone([...db().transfers].sort((a, b) => a.createdAt.localeCompare(b.createdAt)));
}
function findTransfer(code: string): Transfer {
  const t = db().transfers.find((x) => x.code === code.trim().toUpperCase());
  if (!t) throw new ApiError("NOT_FOUND", "Không tìm thấy phiếu chuyển.");
  return t;
}
export function whGetTransfer(code: string): Transfer {
  requireRole("warehouse.transfers.get", code, "warehouse_staff");
  return clone(findTransfer(code));
}
export function whTransferScan(code: string, rawSku: string): Transfer {
  requireRole("warehouse.transfers.scan", code, "warehouse_staff");
  const t = findTransfer(code);
  if (t.status !== "created") invalid("Phiếu đã gửi, không quét thêm được.");
  const sku = rawSku.trim().toUpperCase();
  if (!sku) throw new ApiError("VALIDATION_FAILED", "Vui lòng quét hoặc nhập mã hàng.");
  const l = t.lines.find((x) => x.sku === sku);
  if (!l) throw new ApiError("WRONG_ITEM", "Sản phẩm không thuộc phiếu này.");
  if (l.scannedOut >= l.qty) throw new ApiError("WRONG_ITEM", `Đã quét đủ ${l.qty} × ${sku}.`);
  l.scannedOut += 1;
  save();
  return clone(t);
}
/** Bước 27, AC-11: "Đã gửi" → phiếu "Đang chuyển"; trừ tồn kho, nhả giữ ở kho. */
export function whTransferSend(code: string): Transfer {
  const u = requireRole("warehouse.transfers.send", code, "warehouse_staff");
  const t = findTransfer(code);
  if (t.status !== "created") invalid("Phiếu đã gửi.");
  const left = t.lines.reduce((s, l) => s + l.qty - l.scannedOut, 0);
  if (left > 0) invalid(`Còn ${left} sản phẩm chưa quét.`);
  for (const l of t.lines) {
    const s = stockOf("KHO", l.sku);
    s.onHand -= l.qty;
    s.reserved = Math.max(0, s.reserved - l.qty);
  }
  t.status = "in_transit";
  t.sentAt = now();
  const o = db().orders.find((x) => x.code === t.orderCode);
  if (o) note(o, `Kho gửi phiếu chuyển ${t.code} sang ${t.storeName}`, u.fullName);
  audit(u, "warehouse.transfers.send", t.code, "ok");
  save();
  return clone(t);
}

/* ---------------- Kho: W06 nhận hàng hoàn ---------------- */
/** Tra kiện hoàn về bằng mã vận đơn hoặc mã đơn (E17). */
export function whFindReturn(query: string): StaffOrder {
  const u = requireRole("warehouse.returns.find", query, "warehouse_staff");
  const q = query.trim().toUpperCase();
  if (!q) throw new ApiError("VALIDATION_FAILED", "Quét mã vận đơn hoặc nhập mã đơn.");
  const o = db().orders.find((x) => x.waybill === q || x.code === q);
  if (!o) throw new ApiError("NOT_FOUND", "Không tìm thấy kiện với mã này.");
  if (o.fulfillment !== "home") deny(u, "warehouse.returns.find", o.code);
  if (o.status === "cancelled") invalid(`Kiện ${o.code} đã được nhận lại.`);
  if (o.status !== "handed_to_carrier" || !o.deliveryFailed) invalid(`Đơn ${o.code} không có báo giao thất bại từ ĐVVC.`);
  return clone(o);
}
/** Quét nhận lại → cộng tồn kho, hủy đơn, hoàn điểm, hoàn tiền nếu đã trả. */
export function whReceiveReturn(code: string): StaffOrder {
  const u = requireRole("warehouse.returns.receive", code, "warehouse_staff");
  const o = warehouseOrder(u, code, "warehouse.returns.receive");
  if (o.status !== "handed_to_carrier" || !o.deliveryFailed) invalid("Đơn không ở trạng thái hoàn về kho.");
  for (const l of o.lines.filter((x) => !x.dropped)) stockOf("KHO", l.sku).onHand += l.qty;
  const points = Math.round(o.pointsDiscount / 100);
  if (o.paid || points) db().refunds.push({ at: now(), orderCode: o.code, amount: o.paid ? o.total : 0, points, reason: "Giao thất bại, hàng về kho (E17)" });
  setStatus(o, "cancelled", "Nhận lại kiện hoàn về, đã cộng tồn kho và hủy đơn", u.fullName);
  email(o, "M04-huy");
  audit(u, "warehouse.returns.receive", o.code, "ok");
  save();
  return clone(o);
}

/* ---------------- Phiếu sửa lai tối giản (Bắt đầu sửa / Đã sửa xong) ---------------- */
export function altUpdate(id: string, to: "in_progress" | "done"): StaffOrder {
  const u = me();
  const d = db();
  const o = d.orders.find((x) => x.alterations.some((a) => a.id === id));
  if (!o) throw new ApiError("NOT_FOUND", "Không tìm thấy phiếu sửa lai.");
  const a = o.alterations.find((x) => x.id === id) as AlterationTicket;
  const allowed = (u.role === "warehouse_staff" && a.location === "KHO") || (u.role === "store_staff" && a.location === u.storeCode);
  if (!allowed) deny(u, `alterations.${to}`, id);
  if (to === "in_progress" && a.status !== "waiting") invalid("Phiếu không ở trạng thái Chờ sửa.");
  if (to === "done" && a.status !== "in_progress") invalid("Bấm Bắt đầu sửa trước.");
  if (to === "in_progress" && a.location !== "KHO") {
    const line = o.lines.find((l) => l.id === a.lineId);
    if (line && !line.availableAtStore) invalid("Quần đang chờ chuyển từ kho nên chưa sửa được.");
  }
  if (to === "in_progress" && a.location === "KHO") {
    const line = o.lines.find((l) => l.id === a.lineId);
    if (line && line.scanned < line.qty) invalid("Quét quần trước khi chuyển đi sửa.");
  }
  a.status = to;
  note(o, to === "in_progress" ? `Bắt đầu sửa lai ${a.productName} (${a.lengthCm} cm)` : `Đã sửa xong ${a.productName}`, u.fullName);
  audit(u, `alterations.${to}`, id, "ok");
  save();
  return clone(o);
}

/* ---------------- Cửa hàng: S01-S04 ---------------- */
const ST_TAB: Record<StoreTab, OrderStatus[]> = { new: ["confirmed"], preparing: ["preparing"], ready: ["ready"], picked_up: ["picked_up"] };

export function stListOrders(tab: StoreTab): Counted<StaffOrder> {
  const u = requireRole("store.orders.list", "-", "store_staff");
  const mine = isEmpty() ? [] : db().orders.filter((o) => o.fulfillment === "pickup" && o.storeCode === u.storeCode);
  const counts = Object.fromEntries(Object.entries(ST_TAB).map(([k, st]) => [k, mine.filter((o) => st.includes(o.status)).length]));
  const items = mine.filter((o) => ST_TAB[tab].includes(o.status)).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  return { items: clone(items), counts };
}

export function stGetOrder(code: string): StaffOrder {
  const u = requireRole("store.orders.get", code, "store_staff");
  return clone(storeOrder(u, code, "store.orders.get"));
}

export function stStart(code: string): StaffOrder {
  const u = requireRole("store.orders.start", code, "store_staff");
  const o = storeOrder(u, code, "store.orders.start");
  if (o.status !== "confirmed") invalid("Đơn không ở trạng thái Mới.");
  setStatus(o, "preparing", "Bắt đầu chuẩn bị", u.fullName);
  audit(u, "store.orders.start", o.code, "ok");
  save();
  return clone(o);
}

/** Bước 30, BR-07: Sẵn sàng → đếm hạn giữ 14 ngày, email M03 có mã QR. */
export function stReady(code: string): StaffOrder {
  const u = requireRole("store.orders.ready", code, "store_staff");
  const o = storeOrder(u, code, "store.orders.ready");
  if (o.status !== "preparing") invalid("Bấm Bắt đầu chuẩn bị trước.");
  const b = readyBlockers(o);
  if (b.length) invalid(`Chưa báo sẵn sàng được: ${b.join(" và ")}.`);
  o.readyAt = now();
  o.holdUntil = new Date(Date.now() + PICKUP_HOLD_DAYS * 86400000).toISOString();
  setStatus(o, "ready", "Sẵn sàng giao khách, đã gửi email mã QR", u.fullName);
  email(o, "M03");
  audit(u, "store.orders.ready", o.code, "ok");
  save();
  return clone(o);
}

/** Bước 32, E19: quét QR / nhập mã đơn. Mã QR trong email có dạng FA-QR:<mã đơn>. */
export function stLookupHandover(input: string): StaffOrder {
  const u = requireRole("store.handover.scan", input, "store_staff");
  const code = input.trim().toUpperCase().replace(/^FA-QR:/, "");
  if (!code) throw new ApiError("VALIDATION_FAILED", "Quét mã QR hoặc nhập mã đơn.");
  const o = db().orders.find((x) => x.code === code);
  if (!o || o.fulfillment !== "pickup") throw new ApiError("NOT_FOUND", MSG_ORDER_NOT_FOUND);
  if (o.storeCode !== u.storeCode) {
    audit(u, "store.handover.scan", o.code, "denied");
    throw new ApiError("WRONG_STORE", `Đơn này nhận tại cửa hàng ${o.storeName?.replace(/^CH /, "")}.`);
  }
  if (o.status === "picked_up") invalid(`Đơn ${o.code} đã giao cho khách lúc trước.`);
  if (o.status !== "ready") invalid(`Đơn ${o.code} chưa sẵn sàng giao khách.`);
  return clone(o);
}

/** Bước 33: ghi nhận đã thu, "Khách đã nhận" → trừ tồn thực cửa hàng. */
export function stComplete(code: string, method: CollectMethod | null): StaffOrder {
  const u = requireRole("store.orders.complete", code, "store_staff");
  const o = storeOrder(u, code, "store.orders.complete");
  if (o.status !== "ready") invalid(`Đơn ${o.code} chưa sẵn sàng giao khách.`);
  if (o.amountDue > 0 && !method) throw new ApiError("VALIDATION_FAILED", "Chọn cách thu tiền.", { method: "Chọn cách thu tiền." });
  for (const l of o.lines.filter((x) => !x.dropped)) {
    const s = stockOf(o.storeCode!, l.sku);
    s.onHand -= l.qty;
    s.reserved = Math.max(0, s.reserved - l.qty);
  }
  if (o.amountDue > 0) {
    o.collectedMethod = method;
    note(o, `Đã thu ${vnd(o.amountDue)}`, u.fullName);
    o.amountDue = 0;
    o.paid = true;
  }
  o.alterations.forEach((a) => (a.status = a.status === "done" ? "delivered" : a.status));
  o.pickedUpAt = now();
  setStatus(o, "picked_up", "Khách đã nhận hàng", u.fullName);
  email(o, "cam-on");
  audit(u, "store.orders.complete", o.code, "ok");
  save();
  return clone(o);
}

/* ---------------- Cửa hàng: S03 nhận hàng chuyển kho ---------------- */
export function stListTransfers(): Transfer[] {
  const u = requireRole("store.transfers.list", "-", "store_staff");
  if (isEmpty()) return [];
  return clone(db().transfers.filter((t) => t.storeCode === u.storeCode && t.status !== "created").sort((a, b) => (b.sentAt ?? "").localeCompare(a.sentAt ?? "")));
}
function storeTransfer(u: StaffUser, code: string, action: string): Transfer {
  const t = findTransfer(code);
  if (t.storeCode !== u.storeCode) deny(u, action, t.code);
  return t;
}
export function stGetTransfer(code: string): Transfer {
  const u = requireRole("store.transfers.get", code, "store_staff");
  return clone(storeTransfer(u, code, "store.transfers.get"));
}
export function stTransferScan(code: string, rawSku: string): Transfer {
  const u = requireRole("store.transfers.scan", code, "store_staff");
  const t = storeTransfer(u, code, "store.transfers.scan");
  if (t.status !== "in_transit") invalid(t.status === "received" ? "Phiếu đã nhận." : "Kho chưa gửi phiếu này.");
  const sku = rawSku.trim().toUpperCase();
  if (!sku) throw new ApiError("VALIDATION_FAILED", "Vui lòng quét hoặc nhập mã hàng.");
  const l = t.lines.find((x) => x.sku === sku);
  if (!l) throw new ApiError("WRONG_ITEM", "Sản phẩm không thuộc phiếu này.");
  if (l.scannedIn >= l.qty) throw new ApiError("WRONG_ITEM", `Đã quét đủ ${l.qty} × ${sku}.`);
  l.scannedIn += 1;
  save();
  return clone(t);
}
/** Bước 28: nhận đủ → cộng tồn cửa hàng và giữ ngay cho đơn. */
export function stTransferReceive(code: string): Transfer {
  const u = requireRole("store.transfers.receive", code, "store_staff");
  const t = storeTransfer(u, code, "store.transfers.receive");
  if (t.status !== "in_transit") invalid(t.status === "received" ? "Phiếu đã nhận." : "Kho chưa gửi phiếu này.");
  const left = t.lines.reduce((s, l) => s + l.qty - l.scannedIn, 0);
  if (left > 0) invalid(`Còn ${left} sản phẩm chưa quét.`);
  for (const l of t.lines) {
    const s = stockOf(t.storeCode, l.sku);
    s.onHand += l.qty;
    s.reserved += l.qty;
  }
  t.status = "received";
  t.receivedAt = now();
  const o = db().orders.find((x) => x.code === t.orderCode);
  if (o) {
    o.lines.filter((l) => l.transferCode === t.code).forEach((l) => (l.availableAtStore = true));
    note(o, `Nhận hàng chuyển kho ${t.code}`, u.fullName);
  }
  audit(u, "store.transfers.receive", t.code, "ok");
  save();
  return clone(t);
}

/* ---------------- Quản lý: Q01 ---------------- */
const ISSUE_STATUS: Record<IssueTab, OrderStatus> = { short_stock: "short_stock", payment_review: "needs_review" };

export function mgListIssues(tab: IssueTab): Counted<StaffOrder> {
  requireRole("backoffice.issues.list", "-", "manager");
  const all = isEmpty() ? [] : db().orders;
  const counts = Object.fromEntries((Object.keys(ISSUE_STATUS) as IssueTab[]).map((k) => [k, all.filter((o) => o.status === ISSUE_STATUS[k]).length]));
  const items = all.filter((o) => o.status === ISSUE_STATUS[tab]).sort((a, b) => (a.issue?.reportedAt ?? "").localeCompare(b.issue?.reportedAt ?? ""));
  return { items: clone(items), counts };
}
export function mgGetIssue(code: string): StaffOrder {
  requireRole("backoffice.issues.get", code, "manager");
  return clone(findOrder(code));
}
function shortOrder(code: string, action: string) {
  const u = requireRole(action, code, "manager");
  const o = findOrder(code);
  if (o.status !== "short_stock" || o.issue?.kind !== "short_stock") invalid("Đơn không còn ở trạng thái Thiếu hàng.");
  return { u, o, issue: o.issue };
}

/** Chờ hàng: đơn giữ nguyên, món đã nhặt vẫn giữ; khi có hàng đơn quay lại "Đang nhặt hàng". */
export function mgWait(code: string): StaffOrder {
  const { u, o, issue } = shortOrder(code, "backoffice.orders.wait");
  issue.waitingSince = now();
  note(o, "Quản lý chọn chờ hàng, đã báo khách đơn giao chậm", u.fullName);
  email(o, "M04-doi-don");
  audit(u, "backoffice.orders.wait", o.code, "ok");
  save();
  return clone(o);
}

/** Bỏ dòng thiếu và hoàn tiền dòng đó (E14, Q-15: không tính lại phí giao). */
export function mgDropLine(code: string, lineId: string): StaffOrder {
  const { u, o, issue } = shortOrder(code, "backoffice.orders.drop_line");
  const l = o.lines.find((x) => x.id === lineId && !x.dropped);
  if (!l || !issue.lines.some((x) => x.lineId === lineId)) throw new ApiError("VALIDATION_FAILED", "Dòng này không bị thiếu.");
  if (o.lines.filter((x) => !x.dropped).length === 1) invalid("Đơn chỉ còn 1 dòng, hãy hủy đơn.");
  l.dropped = true;
  const s = stockOf("KHO", l.sku);
  s.reserved = Math.max(0, s.reserved - (l.qty - l.shortQty));
  const points = o.subtotal ? Math.round(((o.pointsDiscount * l.lineTotal) / o.subtotal) / 100) : 0;
  const amount = o.paid ? l.lineTotal - points * 100 : 0;
  if (!o.paid) o.amountDue = Math.max(0, o.amountDue - l.lineTotal + points * 100);
  if (amount || points) db().refunds.push({ at: now(), orderCode: o.code, amount, points, reason: `Bỏ dòng ${l.sku} do thiếu hàng` });
  issue.lines = issue.lines.filter((x) => x.lineId !== lineId);
  if (!issue.lines.length) {
    o.issue = null;
    setStatus(o, "picking", `Bỏ dòng ${l.sku}${amount ? `, hoàn ${vnd(amount)}` : ""}; đơn quay lại kho`, u.fullName);
  } else note(o, `Bỏ dòng ${l.sku}`, u.fullName);
  email(o, "M04-doi-don");
  audit(u, "backoffice.orders.drop_line", `${o.code}/${l.sku}`, "ok");
  save();
  return clone(o);
}

/** Hủy đơn: nhả toàn bộ tồn giữ, hoàn đủ tiền nếu đã trả, hoàn điểm. */
export function mgCancel(code: string): StaffOrder {
  const { u, o } = shortOrder(code, "backoffice.orders.cancel");
  for (const l of o.lines.filter((x) => !x.dropped)) {
    const s = stockOf("KHO", l.sku);
    s.reserved = Math.max(0, s.reserved - (l.qty - l.shortQty));
  }
  const points = Math.round(o.pointsDiscount / 100);
  if (o.paid || points) db().refunds.push({ at: now(), orderCode: o.code, amount: o.paid ? o.total : 0, points, reason: "Quản lý hủy đơn thiếu hàng" });
  o.issue = null;
  setStatus(o, "cancelled", `Quản lý hủy đơn${o.paid ? `, hoàn ${vnd(o.total)}` : ""}`, u.fullName);
  email(o, "M04-huy");
  audit(u, "backoffice.orders.cancel", o.code, "ok");
  save();
  return clone(o);
}

/** E10, Q-16: xử lý khoản chênh, ghi chú bắt buộc → "Đã xác nhận". */
export function mgResolvePayment(code: string, noteText: string): StaffOrder {
  const u = requireRole("backoffice.orders.resolve_payment", code, "manager");
  const o = findOrder(code);
  if (o.status !== "needs_review") invalid("Đơn không còn ở trạng thái Cần kiểm tra.");
  if (!noteText.trim()) throw new ApiError("VALIDATION_FAILED", "Nhập ghi chú cách đã xử lý khoản chênh.", { note: "Nhập ghi chú cách đã xử lý khoản chênh." });
  o.paid = true;
  o.amountDue = 0;
  o.issue = null;
  setStatus(o, "confirmed", `Đã xử lý thanh toán: ${noteText.trim()}`, u.fullName);
  audit(u, "backoffice.orders.resolve_payment", o.code, "ok");
  save();
  return clone(o);
}

/* ---------------- Tiện ích dev ---------------- */
export function listStores() {
  return STORES;
}
export function lookupSku(sku: string) {
  return skuInfo(sku);
}
