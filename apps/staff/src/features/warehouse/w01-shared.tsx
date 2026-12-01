// Tiện ích hiển thị dùng chung cho W01-W03 (đơn kho tổng).
import { Tag, formatTime } from "@fa/ui";
import { ORDER_STATUS_LABEL, type OrderStatus, type StaffOrder } from "@/api";

const TONE: Partial<Record<OrderStatus, "info" | "warning" | "danger" | "success" | "dark">> = {
  confirmed: "info",
  picking: "warning",
  short_stock: "danger",
  handed_to_carrier: "dark",
  delivered: "success",
  cancelled: "danger",
};

export function StatusTag({ status }: { status: OrderStatus }) {
  return <Tag tone={TONE[status]}>{status === "picking" ? "Đang nhặt" : ORDER_STATUS_LABEL[status]}</Tag>;
}

/** "27/11 20:48" */
export function shortDateTime(iso: string) {
  const d = new Date(iso);
  return `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")} ${formatTime(iso)}`;
}

export const activeLines = (o: StaffOrder) => o.lines.filter((l) => !l.dropped);
export const itemCount = (o: StaffOrder) => activeLines(o).reduce((s, l) => s + l.qty, 0);
export const scannedCount = (o: StaffOrder) => activeLines(o).reduce((s, l) => s + Math.min(l.scanned, l.qty), 0);
export const hasAlteration = (o: StaffOrder) => o.alterations.length > 0 || o.lines.some((l) => l.alterationLengthCm != null);

/** Thời điểm nhận đơn (bước 20): mục lịch sử chuyển sang "Đang nhặt hàng" gần nhất. */
export function claimedAt(o: StaffOrder): string | null {
  return [...o.history].reverse().find((h) => h.status === "picking")?.at ?? null;
}

/** Tỉnh/thành: cấp cuối của địa chỉ 2 cấp (Q-15). */
export const province = (o: StaffOrder) => o.address?.split(",").pop()?.trim() ?? "";

/** "0,6" -> 0.6; không hợp lệ -> NaN. */
export function parseKg(raw: string): number {
  const v = raw.trim().replace(",", ".");
  return /^\d+(\.\d+)?$/.test(v) ? Number(v) : NaN;
}
export const formatKg = (n: number) => `${String(n).replace(".", ",")} kg`;
