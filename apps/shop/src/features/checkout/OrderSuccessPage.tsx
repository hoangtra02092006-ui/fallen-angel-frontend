import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Alert, Button, EmptyState, IconAlert, ProductImage, Tag, formatDate, formatTime, formatVnd } from "@fa/ui";
import { ApiError, PAYMENT_LABEL, orderApi, type Order } from "@/api";
import { InlineError, LoadError, Page, PageLoading, useTitle } from "@/app/feedback";
import { PriceSummaryRows } from "./components/PriceSummaryRows";
import { CancelOrderModal } from "./components/CancelOrderModal";

const CANCELLABLE: Order["status"][] = ["pending_payment", "confirmed"];

/** Re-render định kỳ để nút Hủy đơn tự khóa khi quá hạn 30 phút (E12). */
function useNow(intervalMs = 30000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(t);
  }, [intervalMs]);
  return now;
}

function totalLabel(o: Order) {
  if (o.paid) return "Đã thanh toán";
  if (o.paymentMethod === "cod") return "Trả khi nhận hàng";
  if (o.paymentMethod === "pay_at_store") return "Trả tại cửa hàng";
  return "Tổng cộng";
}

/** K08 Đặt hàng thành công (thành viên / khách vãng lai có mã khách BR-23; hủy trong 30 phút E12; E11 đơn đã tạo). */
export default function OrderSuccessPage() {
  const { code = "" } = useParams();
  useTitle("Đặt hàng thành công");
  const location = useLocation();
  const duplicate = (location.state as { duplicate?: boolean } | null)?.duplicate === true;
  const qc = useQueryClient();
  const now = useNow();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [cancelledNow, setCancelledNow] = useState(false);

  const q = useQuery({ queryKey: ["order", code], queryFn: () => orderApi.get(code), retry: false });
  const cancel = useMutation({
    mutationFn: () => orderApi.cancel(code),
    onSuccess: (o) => {
      qc.setQueryData(["order", code], o);
      qc.invalidateQueries({ queryKey: ["myOrders"] });
      setCancelledNow(true);
      setConfirmOpen(false);
    },
    onError: () => setConfirmOpen(false),
  });
  const pendingRef = useRef(false);
  pendingRef.current = cancel.isPending;
  const closeModal = useCallback(() => {
    if (!pendingRef.current) setConfirmOpen(false);
  }, []);

  if (q.isLoading) return <Page><PageLoading label="Đang tải đơn hàng" /></Page>;
  if (q.isError || !q.data) {
    const notFound = q.error instanceof ApiError && q.error.code === "NOT_FOUND";
    return (
      <Page>
        {notFound ? (
          <EmptyState
            icon={<IconAlert />}
            title="Không tìm thấy đơn hàng, vui lòng kiểm tra lại mã."
            action={<Link className="btn btn-primary btn-md" to="/tra-don">Tra đơn hàng</Link>}
          />
        ) : (
          <LoadError error={q.error} onRetry={() => q.refetch()} />
        )}
      </Page>
    );
  }

  const o = q.data;
  const isGuest = o.customerType === "guest" && !!o.guestCode;
  const cancelled = o.status === "cancelled";
  const refundToCard = o.paymentMethod === "card" && o.paid;
  const withinWindow = new Date(o.cancelDeadline).getTime() > now;
  const canCancel = !cancelled && withinWindow && CANCELLABLE.includes(o.status);
  const deadline = formatTime(o.cancelDeadline);
  const cancelExpired = cancel.error instanceof ApiError && cancel.error.code === "CANCEL_WINDOW_EXPIRED";

  return (
    <Page>
      <div className="stack">
        {duplicate && <Alert tone="info">Đơn này đã được tạo trước đó. Chúng tôi không tạo đơn mới.</Alert>}
        {cancelled ? (
          <Alert tone={cancelledNow ? "success" : "warning"}>
            Đơn đã hủy.{refundToCard && " Tiền sẽ về thẻ trong 5-7 ngày làm việc, tùy ngân hàng."}
          </Alert>
        ) : (
          <Alert tone="success">
            <strong>Đặt hàng thành công.</strong> Cảm ơn bạn, {o.recipientName}.
          </Alert>
        )}
        <h1 className="t-h1">Mã đơn: {o.code}</h1>
        <p className="t-small">
          Email xác nhận đã gửi tới <strong>{o.email}</strong>.
        </p>
      </div>

      <div className="layout-2col section-sm">
        <div className="stack-lg">
          {isGuest && (
            <section className="panel stack" aria-labelledby="k08-guest-code">
              <h2 className="panel__title" id="k08-guest-code">Mã khách của bạn</h2>
              <p className="guest-code">{o.guestCode}</p>
              <p className="t-small">
                Giữ mã này cùng email <strong>{o.email}</strong> để tra đơn. Mã chỉ xem được đơn gần nhất. Quên mã: nhập email để nhận lại.
              </p>
              <Link className="link t-small" to="/tra-don">Tra đơn không cần tài khoản</Link>
            </section>
          )}

          <section aria-labelledby="k08-info">
            <h2 className="t-h2" id="k08-info">Thông tin nhận hàng</h2>
            <dl className="kv section-sm">
              <dt>Cách nhận</dt>
              <dd>
                {o.fulfillment === "home"
                  ? "Giao tận nhà (Giao Hàng Nhanh)"
                  : `Nhận tại ${o.store?.name ?? "cửa hàng"}${o.store ? `, ${o.store.address}` : ""}`}
              </dd>
              <dt>Người nhận</dt>
              <dd>{o.recipientName} · {o.phone}</dd>
              {o.fulfillment === "home" && o.addressText && (
                <>
                  <dt>Địa chỉ</dt>
                  <dd>{o.addressText}</dd>
                </>
              )}
              <dt>{o.fulfillment === "home" ? "Dự kiến giao" : "Dự kiến nhận"}</dt>
              <dd>{formatDate(o.eta.from)} - {formatDate(o.eta.to)}</dd>
              <dt>Thanh toán</dt>
              <dd>
                {PAYMENT_LABEL[o.paymentMethod]} · {o.paid ? <Tag tone="success">Đã thanh toán</Tag> : <Tag>Chưa thanh toán</Tag>}
              </dd>
              <dt>Đặt lúc</dt>
              <dd>{formatTime(o.createdAt)}, {formatDate(o.createdAt)}</dd>
            </dl>
            <p className="hint section-sm">
              {o.fulfillment === "home"
                ? "Mã vận đơn gửi qua email trong 24 giờ sau khi đặt."
                : "Khi đơn sẵn sàng, chúng tôi gửi email mã QR nhận hàng. Cửa hàng giữ hàng 14 ngày."}
              {o.paymentMethod === "cod" && " Chuẩn bị đúng số tiền khi nhân viên giao hàng đến."}
            </p>
          </section>

          <section aria-labelledby="k08-items">
            <h2 className="t-h2" id="k08-items">Sản phẩm</h2>
            {o.lines.map((l) => (
              <div className="line" key={l.sku}>
                <ProductImage kind={l.kind} label={l.name} />
                <div className="stack-sm">
                  <p className="t-product-name">{l.name}</p>
                  <p className="line__meta">
                    Màu: {l.colorName} · Size: {l.size} · SL {l.qty} · {l.sku}
                  </p>
                  {l.alteration && <p className="line__meta">Sửa lai dài {l.alteration.lengthCm} cm</p>}
                  <p className="row-sm">
                    <span className="t-price">{formatVnd(l.lineTotal)}</span>
                    {l.qty > 1 && <span className="t-caption">({l.qty} × {formatVnd(l.unitPrice)})</span>}
                  </p>
                </div>
              </div>
            ))}
          </section>
        </div>

        <aside className="sticky-side" aria-label="Tổng tiền">
          <div className="panel stack">
            <h2 className="panel__title">Tổng tiền</h2>
            <PriceSummaryRows summary={o.summary} totalLabel={totalLabel(o)} />
            <Link className="btn btn-primary btn-block" to={`/don-hang/${o.code}`}>Xem đơn hàng</Link>
            <Link className="btn btn-secondary btn-block" to="/">Tiếp tục mua sắm</Link>
            {o.customerType === "member" && <Link className="link t-small" to="/tai-khoan/don-hang">Đơn hàng của tôi</Link>}

            {!cancelled && (
              <>
                {canCancel ? (
                  <Alert tone="info">
                    Bạn có thể hủy đơn trong 30 phút sau khi đặt (đến {deadline}). Sau đó không hủy hay sửa đơn được.
                  </Alert>
                ) : (
                  !cancelExpired && <p className="hint">Quá {deadline}: không thể hủy hay sửa đơn.</p>
                )}
                {cancelExpired ? <Alert tone="danger">Đã quá 30 phút, không thể hủy đơn.</Alert> : <InlineError error={cancel.error} />}
                <Button variant="danger" size="md" block disabled={!canCancel || cancelExpired} loading={cancel.isPending} onClick={() => setConfirmOpen(true)}>
                  Hủy đơn
                </Button>
              </>
            )}
          </div>
        </aside>
      </div>

      <CancelOrderModal order={o} open={confirmOpen} loading={cancel.isPending} onConfirm={() => cancel.mutate()} onClose={closeModal} />
    </Page>
  );
}
