import { formatDate, formatTime, Tag } from "@fa/ui";
import type { Order, OrderStatus } from "@/api";

/** Nhãn trạng thái phía khách (QT-01 §7.1). */
export const STATUS_LABEL: Record<OrderStatus, string> = {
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

type Tone = "neutral" | "success" | "warning" | "danger" | "info";
const STATUS_TONE: Record<OrderStatus, Tone> = {
  pending_payment: "warning",
  needs_review: "info",
  confirmed: "info",
  picking: "info",
  short_stock: "info",
  packed: "info",
  handed_to_carrier: "info",
  delivered: "success",
  preparing: "info",
  ready: "success",
  picked_up: "success",
  cancelled: "danger",
  completed: "neutral",
};

/** GD-21: "Cần kiểm tra" và "Thiếu hàng" là trạng thái nội bộ. */
const INTERNAL: OrderStatus[] = ["needs_review", "short_stock"];

/** Trạng thái khách thấy: trạng thái nội bộ thì lấy trạng thái gần nhất trước đó. */
export function customerStatus(o: Order): OrderStatus {
  if (!INTERNAL.includes(o.status)) return o.status;
  for (let i = o.history.length - 1; i >= 0; i--) {
    if (!INTERNAL.includes(o.history[i].status)) return o.history[i].status;
  }
  return o.paymentMethod === "card" && !o.paid ? "pending_payment" : "confirmed";
}

export function StatusTag({ status }: { status: OrderStatus }) {
  return (
    <Tag tone={STATUS_TONE[status]}>
      <span className="dot" aria-hidden="true" />
      {STATUS_LABEL[status]}
    </Tag>
  );
}

/** "10:12, 27/11/2026" */
export const formatDateTime = (iso: string) => `${formatTime(iso)}, ${formatDate(iso)}`;
/** "01/12-07/12/2026" */
export const formatRange = (from: string, to: string) => `${formatDate(from).slice(0, 5)}-${formatDate(to)}`;

export type TimelineStep = { label: string; time?: string; state: "done" | "current" | "todo" | "cancel" };

const lastAt = (o: Order, s: OrderStatus) => [...o.history].reverse().find((h) => h.status === s)?.at;

export function cancelReasonText(reason: string | null) {
  if (!reason) return null;
  return reason === "Khách hủy đơn" ? "Bạn đã hủy đơn" : reason;
}

/** Tiến trình đơn: giao nhà / nhận tại cửa hàng; đơn thẻ bắt đầu bằng "Chờ thanh toán". */
export function buildTimeline(o: Order): TimelineStep[] {
  if (o.status === "cancelled") {
    const seen: OrderStatus[] = [];
    for (const h of o.history) {
      if (INTERNAL.includes(h.status) || h.status === "cancelled") continue;
      if (seen[seen.length - 1] !== h.status) seen.push(h.status);
    }
    const steps: TimelineStep[] = seen.map((s) => ({ label: STATUS_LABEL[s], time: fmt(lastAt(o, s)), state: "done" }));
    const at = lastAt(o, "cancelled");
    const reason = cancelReasonText(o.cancelReason);
    steps.push({ label: "Đã hủy", time: [at && formatDateTime(at), reason].filter(Boolean).join(" · ") || undefined, state: "cancel" });
    return steps;
  }

  const path: OrderStatus[] =
    o.fulfillment === "pickup" ? ["confirmed", "preparing", "ready", "picked_up"] : ["confirmed", "picking", "packed", "handed_to_carrier", "delivered"];
  if (o.paymentMethod === "card") path.unshift("pending_payment");
  if (o.status === "completed") path.push("completed");

  const current = customerStatus(o);
  let idx = path.indexOf(current);
  if (idx < 0) idx = Math.max(0, ...o.history.map((h) => path.indexOf(h.status)));

  return path.map((s, i) => {
    const state = i < idx ? "done" : i === idx ? "current" : "todo";
    let time = state === "todo" ? undefined : fmt(lastAt(o, s));
    if (state === "todo" && s === "picked_up" && o.holdUntil) time = `Hạn nhận ${formatDate(o.holdUntil)}`;
    if (state === "todo" && s === "delivered") time = `Dự kiến ${formatRange(o.eta.from, o.eta.to)}`;
    return { label: STATUS_LABEL[s], time, state };
  });
}

function fmt(iso?: string) {
  return iso ? formatDateTime(iso) : undefined;
}

/** Cột "Cách nhận" ở danh sách đơn. */
export function deliveryText(o: Order) {
  if (o.fulfillment === "pickup") return `Nhận tại ${o.store?.name ?? "cửa hàng"}`;
  const province = o.addressText?.split(",").pop()?.trim();
  return province ? `Giao tận nhà · ${province}` : "Giao tận nhà";
}
