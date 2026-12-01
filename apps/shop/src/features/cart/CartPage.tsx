import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Alert, Button, EmptyState, IconBag, Spinner, formatVnd } from "@fa/ui";
import { useCart, useCartMutations } from "@/app/cart";
import { useSession } from "@/app/session";
import { LoadError, Page, PageLoading, errorMessage, useTitle } from "@/app/feedback";
import { CheckoutSteps } from "@/features/checkout/components/CheckoutSteps";
import { PriceSummaryRows } from "@/features/checkout/components/PriceSummaryRows";
import { CartLineItem } from "./components/CartLineItem";
import "./cart.css";

/** K04 Giỏ hàng. Giá do máy chủ tính (BR-08); miễn phí giao từ ngưỡng BR-10; E4/E5 khóa nút Thanh toán. */
export default function CartPage() {
  useTitle("Giỏ hàng");
  const cart = useCart();
  const { update, remove } = useCartMutations();
  const { customer } = useSession();
  const navigate = useNavigate();
  const [lineErrors, setLineErrors] = useState<Record<string, string>>({});

  if (cart.isLoading) return <Page><PageLoading label="Đang tải giỏ hàng" /></Page>;
  if (cart.isError || !cart.data)
    return (
      <Page>
        <h1 className="t-h1">Giỏ hàng</h1>
        <LoadError error={cart.error} onRetry={() => cart.refetch()} />
      </Page>
    );

  const { lines, itemCount, summary } = cart.data;

  if (lines.length === 0)
    return (
      <Page>
        <CheckoutSteps current={0} />
        <h1 className="t-h1">Giỏ hàng</h1>
        <div className="panel section-sm">
          <EmptyState
            icon={<IconBag />}
            title="Giỏ hàng của bạn đang trống"
            text={'Chọn sản phẩm, màu và size rồi bấm "Thêm vào giỏ".'}
            action={<Link className="btn btn-primary" to="/">Tiếp tục mua sắm</Link>}
          />
        </div>
      </Page>
    );

  const busy = update.isPending || remove.isPending || cart.isFetching;
  const hasOut = lines.some((l) => l.problem === "out_of_stock");
  const hasCapped = lines.some((l) => l.problem === "qty_capped");
  const blocked = hasOut || hasCapped;

  const buy2Qty: Record<string, number> = {};
  for (const l of lines) if (l.buy2Label && !l.problem) buy2Qty[l.buy2Label] = (buy2Qty[l.buy2Label] ?? 0) + l.qty;

  const setErr = (id: string, msg?: string) =>
    setLineErrors((prev) => {
      const next = { ...prev };
      if (msg) next[id] = msg;
      else delete next[id];
      return next;
    });

  const changeQty = (id: string, qty: number) => {
    setErr(id);
    update.mutate({ lineId: id, qty }, { onError: (e) => setErr(id, errorMessage(e)) });
  };
  const removeLine = (id: string) => {
    setErr(id);
    remove.mutate(id, { onError: (e) => setErr(id, errorMessage(e)) });
  };

  return (
    <Page>
      <CheckoutSteps current={0} />
      <h1 className="t-h1">
        Giỏ hàng <span className="t-caption">({itemCount} sản phẩm)</span>
      </h1>

      {(hasOut || hasCapped) && (
        <div className="section-sm">
          <Alert tone="danger">Một số sản phẩm vừa hết hàng, vui lòng kiểm tra lại giỏ.</Alert>
        </div>
      )}

      <div className="layout-2col section-sm">
        <section aria-label="Sản phẩm trong giỏ" aria-busy={busy || undefined}>
          {lines.map((l) => (
            <CartLineItem
              key={l.id}
              line={l}
              buy2Applied={(l.buy2Label ? buy2Qty[l.buy2Label] ?? 0 : 0) >= 2 && summary.buy2Discount > 0}
              disabled={busy}
              error={lineErrors[l.id]}
              onQty={(q) => changeQty(l.id, q)}
              onRemove={() => removeLine(l.id)}
            />
          ))}
          <p className="hint section-sm">Giỏ hàng chưa giữ hàng. Hàng chỉ được giữ khi bạn đặt hàng thành công.</p>
        </section>

        <aside className="sticky-side" aria-label="Tóm tắt đơn hàng">
          <div className="panel stack">
            <h2 className="panel__title">Tóm tắt đơn hàng</h2>
            {busy && (
              <div className="row-sm" role="status">
                <Spinner label="Đang cập nhật" />
                <span className="t-caption">Đang cập nhật giỏ hàng...</span>
              </div>
            )}
            <PriceSummaryRows summary={summary} itemCount={itemCount} shippingLabel="Phí giao hàng (giao tận nhà)">
              {summary.amountToFreeShipping === 0 && <p className="success-text">Đơn của bạn được miễn phí giao hàng.</p>}
            </PriceSummaryRows>
            {summary.amountToFreeShipping > 0 && (
              <Alert tone="info">
                Mua thêm <strong>{formatVnd(summary.amountToFreeShipping)}</strong> để được miễn phí giao hàng.
              </Alert>
            )}
            <Button
              block
              disabled={blocked}
              loading={busy && !blocked}
              onClick={() => navigate(customer ? "/thanh-toan" : "/thanh-toan/cach-mua")}
            >
              Thanh toán
            </Button>
            {hasOut && <p className="hint">Xóa dòng hết hàng để tiếp tục thanh toán.</p>}
            {!hasOut && hasCapped && <p className="hint">Giảm số lượng về số còn lại để tiếp tục thanh toán.</p>}
            <p className="hint">
              Miễn phí giao từ {formatVnd(summary.freeShippingThreshold)} tiền hàng (tính sau mã giảm giá). Nhận tại cửa hàng luôn miễn phí. Mã giảm giá và điểm nhập ở bước thanh toán.
            </p>
          </div>
        </aside>
      </div>
    </Page>
  );
}
