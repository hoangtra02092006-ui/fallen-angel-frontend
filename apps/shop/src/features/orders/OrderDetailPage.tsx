import { useCallback, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Alert, Breadcrumb, Button, EmptyState, formatDate, formatTime, formatVnd, Modal, ProductImage, Tag, Timeline } from "@fa/ui";
import { ApiError, orderApi, PAYMENT_LABEL, type Order } from "@/api";
import { LoadError, Page, useTitle } from "@/app/feedback";
import { useSession } from "@/app/session";
import { buildTimeline, customerStatus, formatDateTime, formatRange, StatusTag } from "./components/order-status";
import "./orders.css";

const ALTERATION_STATUS = {
  waiting: { label: "Chờ sửa lai", tone: "neutral" },
  in_progress: { label: "Đang sửa lai", tone: "info" },
  done: { label: "Đã sửa xong", tone: "success" },
} as const;

const addMinutes = (iso: string, m: number) => new Date(new Date(iso).getTime() + m * 60_000).toISOString();

function OrderSkeleton() {
  return (
    <div className="panel" aria-busy="true">
      <span className="visually-hidden" role="status">Đang tải đơn hàng</span>
      <div className="skeleton-text w-40" />
      <div className="skeleton-text w-60" />
      <div className="skeleton order-skeleton__bar" />
      <div className="row">
        <div className="skeleton order-skeleton__thumb" />
        <div className="fill">
          <div className="skeleton-text w-80" />
          <div className="skeleton-text w-40" />
        </div>
      </div>
    </div>
  );
}

export default function OrderDetailPage() {
  const { code = "" } = useParams();
  useTitle(`Đơn ${code}`);
  const { customer, isLoading: sessionLoading } = useSession();
  const qc = useQueryClient();
  const key = ["order", code, customer?.id ?? "guest"];
  const q = useQuery({ queryKey: key, queryFn: () => orderApi.get(code), enabled: !sessionLoading });

  const crumbs = [
    { label: "Trang chủ", render: <Link to="/">Trang chủ</Link> },
    customer
      ? { label: "Đơn hàng của tôi", render: <Link to="/tai-khoan/don-hang">Đơn hàng của tôi</Link> }
      : { label: "Tra đơn", render: <Link to="/tra-don">Tra đơn</Link> },
    { label: code },
  ];

  let body;
  if (sessionLoading || q.isLoading) body = <OrderSkeleton />;
  else if (q.error instanceof ApiError && (q.error.code === "NOT_FOUND" || q.error.code === "FORBIDDEN"))
    body = (
      <EmptyState
        title="Không tìm thấy đơn hàng, vui lòng kiểm tra lại mã."
        action={<Link className="btn btn-secondary btn-md" to="/tra-don">Tra đơn khác</Link>}
      />
    );
  else if (q.error || !q.data) body = <LoadError error={q.error} onRetry={() => q.refetch()} />;
  else body = <OrderView order={q.data} onUpdated={(o) => { qc.setQueryData(key, o); qc.invalidateQueries({ queryKey: ["myOrders"] }); }} />;

  return (
    <Page>
      <Breadcrumb items={crumbs} />
      {body}
    </Page>
  );
}

function OrderView({ order: o, onUpdated }: { order: Order; onUpdated: (o: Order) => void }) {
  const status = customerStatus(o);
  const isPickup = o.fulfillment === "pickup";
  const itemCount = o.lines.reduce((n, l) => n + l.qty, 0);
  const hasAlteration = o.lines.some((l) => l.alteration);
  const s = o.summary;

  const [confirmOpen, setConfirmOpen] = useState(false);
  const [cancelled, setCancelled] = useState(false);
  const [cancelExpired, setCancelExpired] = useState(false);

  const cancel = useMutation({
    mutationFn: () => orderApi.cancel(o.code),
    onSuccess: (updated) => {
      setConfirmOpen(false);
      setCancelled(true);
      onUpdated(updated);
    },
    onError: (e) => {
      setConfirmOpen(false);
      if (e instanceof ApiError && e.code === "CANCEL_WINDOW_EXPIRED") setCancelExpired(true);
    },
  });
  const resend = useMutation({ mutationFn: () => orderApi.resendPickupEmail(o.code) });

  // E12: hủy cả đơn, trong 30 phút sau khi đặt, khi chưa xử lý
  const canCancel =
    !cancelExpired && ["pending_payment", "confirmed"].includes(o.status) && new Date(o.cancelDeadline).getTime() > Date.now();
  const paidByCard = o.paymentMethod === "card" && o.paid;
  // onClose ổn định để Modal không chạy lại effect bẫy focus mỗi lần render
  const closeImpl = useRef(() => {});
  closeImpl.current = () => {
    if (!cancel.isPending) setConfirmOpen(false);
  };
  const closeConfirm = useCallback(() => closeImpl.current(), []);

  return (
    <>
      <div className="stack-sm">
        <div className="row-sm">
          <h1 className="t-h1">Đơn {o.code}</h1>
          <StatusTag status={status} />
        </div>
        <p className="t-caption">
          Đặt lúc {formatDateTime(o.createdAt)} · {isPickup ? "Nhận tại cửa hàng" : "Giao tận nhà"} ·{" "}
          {o.customerType === "guest" && o.guestCode ? `Mã khách ${o.guestCode}` : o.recipientName}
        </p>
      </div>

      <div className="stack mt-5">
        {cancelled && (
          <Alert tone="success">
            Đơn đã hủy.{paidByCard && " Tiền sẽ về thẻ trong 5-7 ngày làm việc, tùy ngân hàng."}
          </Alert>
        )}
        {cancel.error && !cancelExpired && <Alert tone="danger">{cancel.error instanceof ApiError ? cancel.error.message : "Không hủy được đơn. Vui lòng thử lại."}</Alert>}
        {cancelExpired && <Alert tone="danger">Đã quá 30 phút, không thể hủy đơn.</Alert>}
        {o.status === "needs_review" && <Alert tone="info">Chúng tôi đang kiểm tra thanh toán, sẽ liên hệ trong 24 giờ.</Alert>}
        {o.status === "short_stock" && <Alert tone="info">Đơn có thể giao chậm hơn dự kiến. Chúng tôi sẽ gửi email khi đơn có thay đổi.</Alert>}
        {o.status === "pending_payment" && (
          <Alert tone="warning">
            Đơn đang chờ thanh toán bằng thẻ. Nếu chưa thanh toán xong trước <strong>{formatTime(addMinutes(o.createdAt, 15))}</strong> (15 phút sau khi đặt), đơn sẽ tự hủy.
          </Alert>
        )}
        {o.status === "cancelled" && !cancelled && <CancelledNotice order={o} />}
        {canCancel && (
          <div className="panel stack">
            <Alert tone="info">
              Bạn có thể hủy đơn đến <strong>{formatTime(o.cancelDeadline)}</strong> (30 phút sau khi đặt). Không sửa được sản phẩm hay cách nhận; muốn đổi, hãy hủy rồi đặt lại.
            </Alert>
            <div>
              <Button variant="danger" size="md" onClick={() => { cancel.reset(); setConfirmOpen(true); }}>Hủy đơn</Button>
            </div>
          </div>
        )}
      </div>

      <section className="panel mt-5" aria-labelledby="timeline-title">
        <h2 className="panel__title" id="timeline-title">Tiến trình</h2>
        <Timeline steps={buildTimeline(o)} horizontal={o.status !== "cancelled"} />
      </section>

      <div className="layout-2col mt-5">
        <div className="stack-lg">
          {isPickup && o.store ? (
            <section className="panel stack" aria-labelledby="pickup-title">
              <div className="between">
                <h2 className="panel__title mt-0 order-box__title" id="pickup-title">Nhận tại cửa hàng</h2>
                {status === "ready" && o.holdUntil && <Tag tone="brand">Giữ đến {formatDate(o.holdUntil)}</Tag>}
              </div>
              <dl className="kv">
                <dt>Cửa hàng</dt>
                <dd className="t-strong">{o.store.name}</dd>
                <dt>Địa chỉ</dt>
                <dd>{o.store.address}</dd>
                <dt>Giờ mở cửa</dt>
                <dd>{o.store.hours}</dd>
                <dt>Hạn nhận</dt>
                <dd>{o.holdUntil ? `Hết ngày ${formatDate(o.holdUntil)} (giữ 14 ngày từ lúc sẵn sàng)` : "Giữ 14 ngày từ lúc đơn sẵn sàng"}</dd>
                <dt>Người nhận</dt>
                <dd>{o.recipientName} · {o.phone}</dd>
              </dl>
              {o.status !== "cancelled" && (
                <>
                  <Alert tone="warning">
                    <strong>Mang theo email mã QR nhận hàng.</strong> Cửa hàng chỉ giao hàng khi bạn xuất trình email này. Quá hạn nhận, đơn tự hủy và được hoàn đủ tiền nếu đã thanh toán.
                  </Alert>
                  <div className="stack-sm">
                    <div>
                      <Button variant="secondary" size="md" disabled={status !== "ready"} loading={resend.isPending} onClick={() => resend.mutate()}>
                        Gửi lại email mã QR
                      </Button>
                    </div>
                    {resend.isSuccess ? (
                      <Alert tone="success">Đã gửi lại email mã QR nhận hàng tới {o.email}.</Alert>
                    ) : resend.error ? (
                      <Alert tone="danger">{resend.error instanceof ApiError ? resend.error.message : "Không gửi được email. Vui lòng thử lại."}</Alert>
                    ) : (
                      <p className="hint">
                        {status === "ready" ? `Email sẽ gửi tới ${o.email}.` : "Gửi được khi đơn đã sẵn sàng tại cửa hàng."}
                      </p>
                    )}
                  </div>
                </>
              )}
            </section>
          ) : (
            <section className="panel stack" aria-labelledby="home-title">
              <h2 className="panel__title order-box__title" id="home-title">Giao tận nhà</h2>
              <dl className="kv">
                {o.waybillCode && (
                  <>
                    <dt>Đơn vị vận chuyển</dt>
                    <dd>GHN</dd>
                    <dt>Mã vận đơn</dt>
                    <dd className="t-code t-strong">{o.waybillCode}</dd>
                  </>
                )}
                <dt>Ngày dự kiến</dt>
                <dd>{formatRange(o.eta.from, o.eta.to)}</dd>
                <dt>Người nhận</dt>
                <dd>{o.recipientName} · {o.phone}</dd>
                <dt>Địa chỉ</dt>
                <dd>{o.addressText ?? "-"}</dd>
              </dl>
            </section>
          )}

          <section aria-labelledby="items-title">
            <h2 className="panel__title" id="items-title">Sản phẩm ({itemCount})</h2>
            <ul className="order-items">
              {o.lines.map((l) => (
                <li className="line" key={l.sku}>
                  <ProductImage kind={l.kind} label={l.name} square />
                  <div className="stack-sm">
                    <div className="between">
                      <p className="t-product-name line__name">{l.name}</p>
                      <p className="t-strong">{formatVnd(l.lineTotal)}</p>
                    </div>
                    <p className="line__meta">
                      {l.colorName} / {l.size} · Số lượng: {l.qty} · {l.sku}
                    </p>
                    <p className="t-small t-secondary">Đơn giá {formatVnd(l.unitPrice)}</p>
                    {l.alteration && (
                      <div className="row-sm">
                        <span className="t-small">Sửa lai miễn phí: dài {l.alteration.lengthCm} cm</span>
                        <Tag tone={ALTERATION_STATUS[l.alteration.status].tone}>{ALTERATION_STATUS[l.alteration.status].label}</Tag>
                      </div>
                    )}
                  </div>
                </li>
              ))}
            </ul>
            <p className="hint mt-4">
              Ngày dự kiến khi đặt: {formatRange(o.eta.from, o.eta.to)}
              {hasAlteration && " (đã cộng 2-3 ngày sửa lai)"}.
            </p>
          </section>
        </div>

        <aside className="panel stack sticky-side" aria-labelledby="pay-title">
          <h2 className="panel__title" id="pay-title">Thanh toán</h2>
          <div className="summary">
            <div className="summary__row"><span>Tạm tính</span><span>{formatVnd(s.originalSubtotal - s.timedDiscount)}</span></div>
            {s.buy2Discount > 0 && <div className="summary__row is-discount"><span>Ưu đãi mua 2</span><span>-{formatVnd(s.buy2Discount)}</span></div>}
            {s.couponDiscount > 0 && <div className="summary__row is-discount"><span>Mã giảm giá</span><span>-{formatVnd(s.couponDiscount)}</span></div>}
            <div className="summary__row"><span>Tiền hàng</span><span>{formatVnd(s.goodsTotal)}</span></div>
            <div className="summary__row"><span>Phí giao hàng</span><span>{formatVnd(s.shippingFee)}</span></div>
            {s.pointsDiscount > 0 && (
              <div className="summary__row is-discount"><span>Dùng {o.pointsUsed} điểm</span><span>-{formatVnd(s.pointsDiscount)}</span></div>
            )}
            <div className="summary__total"><span>Tổng cộng</span><span className="t-price">{formatVnd(s.grandTotal)}</span></div>
          </div>
          <dl className="kv">
            <dt>Phương thức</dt>
            <dd>{PAYMENT_LABEL[o.paymentMethod]}{o.paid && " · Đã thanh toán"}</dd>
            {!o.paid && o.status !== "cancelled" && o.paymentMethod !== "card" && (
              <>
                <dt>Còn phải trả</dt>
                <dd className="t-strong">{formatVnd(s.grandTotal)} khi nhận hàng</dd>
              </>
            )}
          </dl>
          {o.paymentMethod === "pay_at_store" && <p className="hint">Tại cửa hàng nhận: tiền mặt, chuyển khoản QR, thẻ ATM, thẻ tín dụng/ghi nợ.</p>}
          <hr className="divider mt-0 order-divider" />
          <p className="hint">Đơn chỉ hủy được trong 30 phút sau khi đặt. Không sửa được sản phẩm hay cách nhận sau khi đặt.</p>
        </aside>
      </div>

      <Modal
        open={confirmOpen}
        onClose={closeConfirm}
        title={`Hủy đơn ${o.code}?`}
        footer={
          <>
            <Button variant="danger" loading={cancel.isPending} onClick={() => cancel.mutate()}>Hủy đơn</Button>
            <Button variant="secondary" disabled={cancel.isPending} onClick={closeConfirm}>Giữ đơn</Button>
          </>
        }
      >
        <div className="stack-sm">
          <p>Đơn chỉ hủy được cả đơn, không hủy một phần sản phẩm. Đơn đã hủy không khôi phục được.</p>
          <p className="t-secondary">
            Sau khi hủy:{" "}
            {paidByCard ? `số tiền ${formatVnd(s.grandTotal)} đã thanh toán bằng thẻ được hoàn về thẻ trong 5-7 ngày làm việc, tùy ngân hàng; ` : ""}
            mã giảm giá và điểm đã dùng (nếu có) được hoàn lại.
          </p>
        </div>
      </Modal>
    </>
  );
}

function CancelledNotice({ order: o }: { order: Order }) {
  const unpaidCancel = !o.paid && o.paymentMethod === "card";
  if (unpaidCancel)
    return (
      <div className="stack">
        <Alert tone="danger">Đơn đã hủy do chưa thanh toán. Bạn có thể đặt lại.</Alert>
        <div>
          <Link className="btn btn-primary btn-md" to="/gio-hang">Đặt lại</Link>
        </div>
      </div>
    );
  return (
    <Alert tone="info">
      Đơn đã hủy.
      {o.pointsUsed > 0 && ` ${o.pointsUsed} điểm đã dùng được hoàn lại.`}
      {o.paid ? " Số tiền đã thanh toán được hoàn đủ về thẻ." : " Đơn chưa thanh toán nên không phát sinh hoàn tiền."}
    </Alert>
  );
}
