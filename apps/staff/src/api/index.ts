// Lớp gọi dữ liệu DUY NHẤT mà màn hình nhân viên được dùng.
// Hiện gọi mocks/server (dữ liệu giả lập). Bước nối API thật: thay thân từng hàm bằng HTTP tới /api/v1/staff (architecture.md §10),
// giữ nguyên chữ ký hàm và kiểu trả về.
import * as mock from "@/mocks/server";
import type { CollectMethod, IssueTab, StoreTab, WarehouseTab } from "./types";

export * from "./types";
export * from "./rules";

const read = async <T>(fn: () => T): Promise<T> => {
  await mock.latency("read");
  return fn();
};
const write = async <T>(fn: () => T): Promise<T> => {
  await mock.latency("write");
  return fn();
};

export const authApi = {
  login: (email: string, password: string) => write(() => mock.staffLogin(email, password)), // POST /staff/auth/login
  // ?mock=error không áp cho phiên, để xem trạng thái lỗi của từng màn hình
  renew: () => write(() => mock.staffRenew()), // POST /staff/auth/renew + GET /staff/me
  logout: () => write(() => mock.staffLogout()), // POST /staff/auth/logout
  navCounts: () => read(() => mock.navCounts()), // GET /staff/me (kèm số đếm menu)
};

export const warehouseApi = {
  orders: (tab: WarehouseTab) => read(() => mock.whListOrders(tab)), // GET /staff/warehouse/orders?tab=
  order: (code: string) => read(() => mock.whGetOrder(code)), // GET /staff/warehouse/orders/:code
  claim: (code: string) => write(() => mock.whClaim(code)), // POST /staff/warehouse/orders/:code/claim
  scan: (code: string, sku: string) => write(() => mock.whScan(code, sku)), // POST /staff/warehouse/orders/:code/scan
  reportShortage: (code: string, lines: Array<{ lineId: string; qtyShort: number }>, note: string) =>
    write(() => mock.whReportShortage(code, lines, note)), // POST /staff/warehouse/orders/:code/report-shortage
  pack: (code: string, weightKg: number) => write(() => mock.whPack(code, weightKg)), // POST /staff/warehouse/orders/:code/pack
  retryWaybill: (code: string) => write(() => mock.whRetryWaybill(code)), // POST /staff/warehouse/orders/:code/pack (thử lại vận đơn)
  handoverQueue: () => read(() => mock.whHandoverQueue()), // GET /staff/warehouse/orders?tab=packed&has_waybill=1
  checkWaybill: (waybill: string) => read(() => mock.whCheckWaybill(waybill)), // GET /staff/warehouse/handover/:waybill
  handover: (waybills: string[]) => write(() => mock.whHandover(waybills)), // POST /staff/warehouse/handover
  transfers: () => read(() => mock.whListTransfers()), // GET /staff/warehouse/transfers
  transfer: (code: string) => read(() => mock.whGetTransfer(code)), // GET /staff/warehouse/transfers/:code
  transferScan: (code: string, sku: string) => write(() => mock.whTransferScan(code, sku)), // POST /staff/warehouse/transfers/:code/scan
  transferSend: (code: string) => write(() => mock.whTransferSend(code)), // POST /staff/warehouse/transfers/:code/send
  findReturn: (query: string) => read(() => mock.whFindReturn(query)), // GET /staff/warehouse/returns/:waybill
  receiveReturn: (code: string) => write(() => mock.whReceiveReturn(code)), // POST /staff/warehouse/returns/:waybill/receive
};

export const alterationApi = {
  start: (id: string) => write(() => mock.altUpdate(id, "in_progress")), // POST /staff/alterations/:id/start
  done: (id: string) => write(() => mock.altUpdate(id, "done")), // POST /staff/alterations/:id/done
};

export const storeApi = {
  orders: (tab: StoreTab) => read(() => mock.stListOrders(tab)), // GET /staff/store/orders?tab=
  order: (code: string) => read(() => mock.stGetOrder(code)), // GET /staff/store/orders/:code
  start: (code: string) => write(() => mock.stStart(code)), // POST /staff/store/orders/:code/start
  ready: (code: string) => write(() => mock.stReady(code)), // POST /staff/store/orders/:code/ready
  lookupHandover: (input: string) => read(() => mock.stLookupHandover(input)), // POST /staff/store/handover/scan
  complete: (code: string, method: CollectMethod | null) => write(() => mock.stComplete(code, method)), // POST /staff/store/orders/:code/complete
  transfers: () => read(() => mock.stListTransfers()), // GET /staff/store/transfers
  transfer: (code: string) => read(() => mock.stGetTransfer(code)), // GET /staff/store/transfers/:code
  transferScan: (code: string, sku: string) => write(() => mock.stTransferScan(code, sku)), // POST /staff/store/transfers/:code/scan
  transferReceive: (code: string) => write(() => mock.stTransferReceive(code)), // POST /staff/store/transfers/:code/receive
};

export const backofficeApi = {
  issues: (tab: IssueTab) => read(() => mock.mgListIssues(tab)), // GET /staff/backoffice/issues?tab=
  issue: (code: string) => read(() => mock.mgGetIssue(code)), // GET /staff/backoffice/orders/:code
  wait: (code: string) => write(() => mock.mgWait(code)), // POST /staff/backoffice/orders/:code/wait
  dropLine: (code: string, lineId: string) => write(() => mock.mgDropLine(code, lineId)), // POST /staff/backoffice/orders/:code/drop-line
  cancel: (code: string) => write(() => mock.mgCancel(code)), // POST /staff/backoffice/orders/:code/cancel
  resolvePayment: (code: string, note: string) => write(() => mock.mgResolvePayment(code, note)), // POST /staff/backoffice/orders/:code/resolve-payment
};

/** Giả lập SSE GET /staff/events: báo khi tab khác ghi dữ liệu. */
export function subscribeChanges(onChange: () => void): () => void {
  const h = (e: StorageEvent) => {
    if (e.key === mock.DB_STORAGE_KEY) {
      mock.dropCache();
      onChange();
    }
  };
  window.addEventListener("storage", h);
  return () => window.removeEventListener("storage", h);
}
