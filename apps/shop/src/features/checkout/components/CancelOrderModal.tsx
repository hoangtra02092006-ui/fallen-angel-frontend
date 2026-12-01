import { Button, Modal, formatVnd } from "@fa/ui";
import type { Order } from "@/api";

/** E12: xác nhận hủy cả đơn. */
export function CancelOrderModal({
  order,
  open,
  loading,
  onConfirm,
  onClose,
}: {
  order: Order;
  open: boolean;
  loading: boolean;
  onConfirm: () => void;
  onClose: () => void;
}) {
  const refund = order.paymentMethod === "card" && order.paid;
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`Hủy đơn ${order.code}?`}
      footer={
        <>
          <Button variant="danger" loading={loading} onClick={onConfirm}>Hủy đơn</Button>
          <Button variant="secondary" disabled={loading} onClick={onClose}>Giữ đơn</Button>
        </>
      }
    >
      <div className="stack-sm">
        <p>
          Hủy cả đơn, không hủy một phần. Hàng được nhả lại
          {refund ? `, số tiền ${formatVnd(order.summary.grandTotal)} đã trả sẽ được hoàn về thẻ trong 5-7 ngày làm việc, tùy ngân hàng.` : "."}
          {order.pointsUsed > 0 && " Điểm đã dùng được hoàn lại."}
        </p>
        <p className="t-caption">Muốn đổi sản phẩm hoặc cách nhận: hủy rồi đặt lại.</p>
      </div>
    </Modal>
  );
}
