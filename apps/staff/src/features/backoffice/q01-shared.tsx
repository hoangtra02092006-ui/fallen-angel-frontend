// Phần dùng chung của Q01 (Đơn cần xử lý): định dạng, hộp xác nhận, thông báo thành công.
import type { ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Button, IconCheck, Modal, formatDate, formatTime, formatVnd } from "@fa/ui";
import { PAYMENT_LABEL, type IssueTab, type StaffOrder } from "@/api";
import { InlineError } from "@/app/feedback";

export const Q01_PATH = "/quan-ly/don-can-xu-ly";
/** Ngưỡng miễn phí giao (BR-10: tiền hàng >= 500.000đ). */
export const FREE_SHIP_THRESHOLD = 500_000;

export interface Flash {
  title: string;
  text: string;
}

export const dateTime = (iso: string) => `${formatDate(iso)} ${formatTime(iso)}`;

/** Cột "Kênh/điểm": giao tận nhà đi từ kho tổng, nhận tại cửa hàng ghi tên cửa hàng. */
export const channelLabel = (o: StaffOrder) => (o.fulfillment === "home" ? "Kho tổng" : o.storeName ?? "-");

export const fulfillmentLabel = (o: StaffOrder) => (o.fulfillment === "home" ? "Giao tận nhà · Kho tổng" : `Nhận tại ${o.storeName ?? "cửa hàng"}`);

export function paymentLabel(o: StaffOrder) {
  const m = PAYMENT_LABEL[o.paymentMethod];
  if (o.paid) return `${m} · đã trả ${formatVnd(o.total)}`;
  if (o.paymentMethod === "card") return `${m} · chưa ghi nhận`;
  return `${m} · thu khi nhận ${formatVnd(o.amountDue)}`;
}

export const listUrl = (tab: IssueTab) => `${Q01_PATH}?tab=${tab}`;

/** Sau mỗi thao tác ghi: làm mới danh sách, chi tiết đơn và số đếm menu. */
export function useRefreshIssues() {
  const qc = useQueryClient();
  return (code: string) =>
    Promise.all([
      qc.invalidateQueries({ queryKey: ["mg-issues"] }),
      qc.invalidateQueries({ queryKey: ["mg-issue", code] }),
      qc.invalidateQueries({ queryKey: ["nav-counts"] }),
    ]);
}

export function SuccessAlert({ flash }: { flash: Flash }) {
  return (
    <div className="alert alert-success" role="status">
      <IconCheck />
      <div>
        <strong>{flash.title}</strong> {flash.text}
      </div>
    </div>
  );
}

/** Hộp xác nhận chung: gạch đầu dòng hệ quả + lỗi từ máy chủ + nút xác nhận có trạng thái tải. */
export function ConfirmModal({
  open,
  title,
  lead,
  bullets,
  confirmLabel,
  confirmVariant = "primary",
  pending,
  error,
  onConfirm,
  onClose,
}: {
  open: boolean;
  title: string;
  lead?: ReactNode;
  bullets: ReactNode[];
  confirmLabel: string;
  confirmVariant?: "primary" | "brand";
  pending: boolean;
  error: unknown;
  onConfirm: () => void;
  onClose: () => void;
}) {
  return (
    <Modal
      open={open}
      onClose={() => !pending && onClose()}
      title={title}
      footer={
        <>
          <Button variant={confirmVariant} size="md" loading={pending} disabled={pending} onClick={onConfirm}>
            {confirmLabel}
          </Button>
          <Button variant="ghost" size="md" disabled={pending} onClick={onClose}>
            Quay lại
          </Button>
        </>
      }
    >
      <div className="stack-sm">
        {lead && <p>{lead}</p>}
        {bullets.map((b, i) => (
          <p key={i}>- {b}</p>
        ))}
        <p className="t-caption">Thao tác được ghi vào nhật ký.</p>
        <InlineError error={error} />
      </div>
    </Modal>
  );
}
