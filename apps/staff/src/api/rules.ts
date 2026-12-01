// Luật hiển thị dùng chung giữa màn hình và máy chủ giả lập (máy chủ thật vẫn kiểm lại).
import type { AlterationStatus, OrderStatus, StaffOrder } from "./types";

/** Lý do chưa đóng gói được (bước 22a). Rỗng = được. */
export function packBlockers(o: StaffOrder): string[] {
  const r: string[] = [];
  const left = o.lines.filter((l) => !l.dropped).reduce((s, l) => s + (l.qty - l.scanned), 0);
  if (left > 0) r.push(`còn ${left} sản phẩm chưa quét`);
  if (o.alterations.some((a) => a.status === "waiting" || a.status === "in_progress")) r.push(`phiếu sửa lai chưa "Xong"`);
  return r;
}

/** Lý do chưa báo "Sẵn sàng giao khách" được (AC-12). Rỗng = được. */
export function readyBlockers(o: StaffOrder): string[] {
  const r: string[] = [];
  const waiting = o.lines.filter((l) => !l.dropped && !l.availableAtStore);
  if (waiting.length) r.push(`còn ${waiting.reduce((s, l) => s + l.qty, 0)} sản phẩm chờ chuyển từ kho`);
  const alt = o.alterations.find((a) => a.status === "waiting" || a.status === "in_progress");
  if (alt) r.push(`phiếu sửa lai chưa "Xong" (đang "${ALTERATION_LABEL[alt.status]}")`);
  return r;
}

export const ORDER_STATUS_LABEL: Record<OrderStatus, string> = {
  pending_payment: "Chờ thanh toán",
  needs_review: "Cần kiểm tra",
  confirmed: "Đã xác nhận",
  picking: "Đang nhặt hàng",
  short_stock: "Thiếu hàng",
  packed: "Đã đóng gói",
  handed_to_carrier: "Đã giao ĐVVC",
  delivered: "Đã giao",
  preparing: "Đang chuẩn bị",
  ready: "Sẵn sàng",
  picked_up: "Đã nhận",
  cancelled: "Đã hủy",
  completed: "Hoàn tất",
};

export const ALTERATION_LABEL: Record<AlterationStatus, string> = {
  waiting: "Chờ sửa",
  in_progress: "Đang sửa",
  done: "Xong",
  delivered: "Đã giao khách",
};

export const COLLECT_LABEL = {
  cash: "Tiền mặt",
  bank_qr: "QR chuyển khoản",
  atm_card: "Thẻ ATM",
  credit_card: "Thẻ tín dụng/ghi nợ",
} as const;

export const PAYMENT_LABEL = {
  card: "Thẻ",
  cod: "COD",
  pay_at_store: "Trả tại cửa hàng",
} as const;
