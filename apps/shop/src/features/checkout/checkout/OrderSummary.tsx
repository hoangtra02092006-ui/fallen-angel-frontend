import type { ReactNode } from "react";
import { formatDate, formatVnd, ProductImage, Spinner } from "@fa/ui";
import type { CartLine, PriceSummary, Quote } from "@/api";
import { LoadError } from "@/app/feedback";

const minus = (n: number) => (n > 0 ? `-${formatVnd(n)}` : "-");

export const etaText = (eta: { from: string; to: string }) => `${formatDate(eta.from)} - ${formatDate(eta.to)}`;

/** Bảng giá theo thứ tự BR-08: giá gốc, giảm có thời hạn, mua 2, mã, tiền hàng, phí giao, điểm, tổng. */
export function PriceRows({ s, couponCode, pointsUsed }: { s: PriceSummary; couponCode?: string | null; pointsUsed: number }) {
  return (
    <div className="summary">
      <div className="summary__row"><span>Giá gốc</span><span>{formatVnd(s.originalSubtotal)}</span></div>
      {s.timedDiscount > 0 && (
        <div className="summary__row is-discount"><span>Giảm giá có thời hạn</span><span>{minus(s.timedDiscount)}</span></div>
      )}
      {s.buy2Discount > 0 && (
        <div className="summary__row is-discount"><span>Ưu đãi mua 2</span><span>{minus(s.buy2Discount)}</span></div>
      )}
      <div className={s.couponDiscount > 0 ? "summary__row is-discount" : "summary__row"}>
        <span>Mã giảm giá{s.couponDiscount > 0 && couponCode ? ` ${couponCode}` : ""}</span>
        <span>{minus(s.couponDiscount)}</span>
      </div>
      <div className="summary__row t-strong"><span>Tiền hàng</span><span>{formatVnd(s.goodsTotal)}</span></div>
      <div className="summary__row"><span>Phí giao hàng</span><span>{formatVnd(s.shippingFee)}</span></div>
      {s.pointsDiscount > 0 && (
        <div className="summary__row is-discount"><span>Trừ điểm ({pointsUsed} điểm)</span><span>{minus(s.pointsDiscount)}</span></div>
      )}
      <div className="summary__total"><span>Cần thanh toán</span><span className="t-price">{formatVnd(s.grandTotal)}</span></div>
    </div>
  );
}

function SummaryLine({ line, alterationCm }: { line: CartLine; alterationCm?: number }) {
  const original = line.originalUnitPrice != null ? line.originalUnitPrice * line.qty : null;
  return (
    <li className="line">
      <ProductImage kind={line.kind} label={line.name} />
      <div className="stack-sm">
        <p className="t-small">{line.name}</p>
        <p className="line__meta">
          {line.colorName} · {line.size} · SL {line.qty}
          {alterationCm ? ` · Sửa lai ${alterationCm} cm` : ""}
        </p>
        <p className="t-small">
          {original != null && original > line.lineTotal ? (
            <>
              <span className="price-old"><span className="visually-hidden">Giá gốc </span>{formatVnd(original)}</span>{" "}
              <span className="price-sale">{formatVnd(line.lineTotal)}</span>
            </>
          ) : (
            formatVnd(line.lineTotal)
          )}
        </p>
      </div>
    </li>
  );
}

export function OrderSummary({
  quote,
  loading,
  refreshing,
  error,
  onRetry,
  itemCount,
  alterations,
  details,
  action,
}: {
  quote: Quote | undefined;
  loading: boolean;
  refreshing: boolean;
  error: unknown;
  onRetry: () => void;
  itemCount: number;
  alterations: Record<string, number>;
  details: Array<{ label: string; value: ReactNode }>;
  action: ReactNode;
}) {
  return (
    <aside className="sticky-side" aria-label="Tóm tắt đơn hàng">
      <div className="panel stack" aria-busy={loading || refreshing || undefined}>
        <h2 className="panel__title">Đơn hàng ({itemCount} sản phẩm)</h2>
        {loading ? (
          <div className="empty"><Spinner label="Đang tính giá" /></div>
        ) : !quote ? (
          <LoadError error={error} onRetry={onRetry} />
        ) : (
          <>
            <ul className="co-lines">
              {quote.lines.map((l) => <SummaryLine key={l.id} line={l} alterationCm={alterations[l.id]} />)}
            </ul>
            <PriceRows s={quote.summary} couponCode={quote.coupon?.applied ? quote.coupon.code : null} pointsUsed={quote.points?.used ?? 0} />
            <p className="t-caption" role="status">{refreshing ? "Đang tính lại giá..." : ""}</p>
            <dl className="kv">
              {details.map((d) => (
                <div key={d.label} className="co-kv-row">
                  <dt>{d.label}</dt>
                  <dd>{d.value}</dd>
                </div>
              ))}
            </dl>
          </>
        )}
        {action}
        <p className="hint">Giá, tồn kho và điểm được tính lại khi bạn bấm "Đặt hàng". Sau khi đặt, bạn hủy được đơn trong 30 phút.</p>
      </div>
    </aside>
  );
}
