import { useCallback, useRef } from "react";
import { Button, formatVnd, Modal, ProductImage, Tag } from "@fa/ui";
import type { CartLine, Quote } from "@/api";
import { PriceRows } from "./OrderSummary";

/** Modal chạy lại effect (đặt lại focus) mỗi khi onClose đổi tham chiếu -> giữ onClose ổn định. */
function useStableHandler(fn: () => void) {
  const ref = useRef(fn);
  ref.current = fn;
  return useCallback(() => ref.current(), []);
}

/** K06a (a) - E6: giá đổi lúc đặt. Đóng = ở lại trang Thanh toán, chưa đặt. */
export function PriceChangedDialog({
  open,
  oldTotal,
  newTotal,
  quote,
  submitting,
  onContinue,
  onBackToCart,
  onClose,
}: {
  open: boolean;
  oldTotal: number;
  newTotal: number;
  quote: Quote | undefined;
  submitting: boolean;
  onContinue: () => void;
  onBackToCart: () => void;
  onClose: () => void;
}) {
  const matches = quote && quote.summary.grandTotal === newTotal;
  const close = useStableHandler(() => {
    if (!submitting) onClose();
  });
  return (
    <Modal
      open={open}
      onClose={close}
      title="Giá đơn hàng đã thay đổi"
      footer={
        <>
          <Button size="md" loading={submitting} disabled={submitting} onClick={onContinue}>Tiếp tục với giá mới</Button>
          <Button size="md" variant="secondary" disabled={submitting} onClick={onBackToCart}>Quay lại giỏ hàng</Button>
        </>
      }
    >
      <div className="stack">
        <p>Giá đơn hàng đã thay đổi từ {formatVnd(oldTotal)} thành {formatVnd(newTotal)}. Bạn có muốn tiếp tục?</p>
        {matches && (
          <div className="panel-surface">
            <PriceRows s={quote.summary} couponCode={quote.coupon?.applied ? quote.coupon.code : null} pointsUsed={quote.points?.used ?? 0} />
          </div>
        )}
        <p className="t-caption">Giá có thể đổi khi đợt giảm giá vừa kết thúc hoặc mã giảm giá vừa hết lượt.</p>
      </div>
    </Modal>
  );
}

/** K06a (b) - E5: hết hàng lúc bấm Đặt hàng. Đóng = về giỏ hàng. */
export function OutOfStockDialog({ open, lines, onBackToCart }: { open: boolean; lines: CartLine[]; onBackToCart: () => void }) {
  const close = useStableHandler(onBackToCart);
  return (
    <Modal
      open={open}
      onClose={close}
      title="Sản phẩm vừa hết hàng"
      footer={<Button size="md" onClick={onBackToCart}>Quay lại giỏ hàng</Button>}
    >
      <div className="stack">
        <p>Một số sản phẩm vừa hết hàng, vui lòng kiểm tra lại giỏ.</p>
        {lines.length > 0 && (
          <ul className="co-lines">
            {lines.map((l) => (
              <li key={l.id} className="line is-out">
                <ProductImage kind={l.kind} label={l.name} />
                <div className="stack-sm">
                  <p className="t-small line__name">{l.name}</p>
                  <p className="line__meta">{l.colorName} · {l.size} · bạn đặt {l.qty}</p>
                  <Tag tone="danger">{l.available > 0 ? `Chỉ còn ${l.available} chiếc` : "Đã hết"}</Tag>
                </div>
              </li>
            ))}
          </ul>
        )}
        <p className="t-caption">Chưa có đơn nào được tạo, điểm và mã giảm giá chưa bị trừ.</p>
      </div>
    </Modal>
  );
}
