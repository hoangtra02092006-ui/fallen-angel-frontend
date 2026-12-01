import type { ReactNode } from "react";
import { formatVnd } from "@fa/ui";
import type { PriceSummary } from "@/api";

/** Các dòng tóm tắt giá theo thứ tự BR-08 (giỏ K04, xác nhận đơn K08). */
export function PriceSummaryRows({
  summary,
  itemCount,
  shippingLabel = "Phí giao hàng",
  totalLabel = "Tổng cộng",
  children,
}: {
  summary: PriceSummary;
  itemCount?: number;
  shippingLabel?: string;
  totalLabel?: string;
  children?: ReactNode;
}) {
  const minus = (n: number) => `-${formatVnd(n)}`;
  return (
    <div className="summary">
      <div className="summary__row">
        <span>Giá gốc{itemCount != null && ` (${itemCount} sản phẩm)`}</span>
        <span>{formatVnd(summary.originalSubtotal)}</span>
      </div>
      {summary.timedDiscount > 0 && (
        <div className="summary__row is-discount">
          <span>Giảm giá có thời hạn</span>
          <span>{minus(summary.timedDiscount)}</span>
        </div>
      )}
      {summary.buy2Discount > 0 && (
        <div className="summary__row is-discount">
          <span>Ưu đãi mua 2</span>
          <span>{minus(summary.buy2Discount)}</span>
        </div>
      )}
      {summary.couponDiscount > 0 && (
        <div className="summary__row is-discount">
          <span>Mã giảm giá</span>
          <span>{minus(summary.couponDiscount)}</span>
        </div>
      )}
      <div className="summary__row t-strong">
        <span>Tiền hàng</span>
        <span>{formatVnd(summary.goodsTotal)}</span>
      </div>
      {summary.pointsDiscount > 0 && (
        <div className="summary__row is-discount">
          <span>Trừ điểm</span>
          <span>{minus(summary.pointsDiscount)}</span>
        </div>
      )}
      <div className="summary__row">
        <span>{shippingLabel}</span>
        <span>{formatVnd(summary.shippingFee)}</span>
      </div>
      <div className="summary__total">
        <span>{totalLabel}</span>
        <span className="t-price">{formatVnd(summary.grandTotal)}</span>
      </div>
      {children}
    </div>
  );
}
