// Tiện ích hiển thị dùng chung cho S01-S04 (nhân viên cửa hàng).
import { Tag, formatDate, formatTime } from "@fa/ui";
import { ALTERATION_LABEL, ORDER_STATUS_LABEL, type AlterationTicket, type OrderStatus, type StaffOrder, type StaffOrderLine } from "@/api";

/** 0912345678 -> 0912***678 */
export const maskPhone = (p: string) => (p.length >= 8 ? `${p.slice(0, 4)}***${p.slice(-3)}` : p);

export const formatDateTime = (iso: string) => `${formatDate(iso)} ${formatTime(iso)}`;

const STATUS_TONE: Partial<Record<OrderStatus, "info" | "success" | "dark" | "danger">> = {
  preparing: "info",
  ready: "success",
  picked_up: "dark",
  cancelled: "danger",
};

export function OrderStatusTag({ status }: { status: OrderStatus }) {
  return <Tag tone={STATUS_TONE[status]}>{ORDER_STATUS_LABEL[status]}</Tag>;
}

export const activeLines = (o: StaffOrder) => o.lines.filter((l) => !l.dropped);
export const itemCount = (o: StaffOrder) => activeLines(o).reduce((s, l) => s + l.qty, 0);
/** Số món còn chờ phiếu chuyển từ kho (bước 27-28). */
export const waitingQty = (o: StaffOrder) => activeLines(o).filter((l) => !l.availableAtStore).reduce((s, l) => s + l.qty, 0);

/** Số ngày còn lại tới hạn giữ (BR-07). */
export const daysLeft = (iso: string) => Math.ceil((new Date(iso).getTime() - Date.now()) / 86_400_000);

export function HoldUntil({ iso }: { iso: string | null }) {
  if (!iso) return <span className="t-secondary">Tính khi sẵn sàng</span>;
  const d = daysLeft(iso);
  return (
    <span className="row-sm">
      <span>{formatDate(iso)}</span>
      {d < 0 ? <Tag tone="danger">Quá hạn</Tag> : d <= 1 ? <Tag tone="warning">Còn {d} ngày</Tag> : <span className="t-caption">còn {d} ngày</span>}
    </span>
  );
}

export function lineName(l: StaffOrderLine, altDone = false) {
  const alt = l.alterationLengthCm ? ` · ${altDone ? "đã sửa lai" : "sửa lai"} ${l.alterationLengthCm} cm` : "";
  return `${l.name} · ${l.colorName} · ${l.size}${alt}`;
}

export function AlterationTag({ a, isNew }: { a: AlterationTicket; isNew?: boolean }) {
  if (a.status === "waiting") return isNew ? <Tag tone="info">Có sửa lai</Tag> : <Tag tone="warning">Chờ sửa</Tag>;
  if (a.status === "in_progress") return <Tag tone="warning">Đang sửa</Tag>;
  return <Tag tone="success">{a.status === "done" ? "Sửa xong" : ALTERATION_LABEL[a.status]}</Tag>;
}
