import { useEffect } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Alert, Spinner, Tag, formatDate, formatTime, formatVnd } from "@fa/ui";
import { PAYMENT_LABEL } from "@/api";
import { LoadError, Page, useTitle } from "@/app/feedback";
import { useMockPayment } from "./components/useMockPayment";

const REDIRECT_MS = 1500;
const SUCCESS_REDIRECT_MS = 3000;

/** K07 Kết quả thanh toán thẻ: chuyển sang cổng / thành công / E9 đã hủy / E10 cần kiểm tra. */
export default function PaymentResultPage() {
  useTitle("Thanh toán");
  const { paymentId = "" } = useParams();
  const navigate = useNavigate();
  const q = useMockPayment(paymentId);
  const p = q.data;
  const o = p?.order;

  const view = !o
    ? null
    : o.status === "cancelled"
      ? "cancelled"
      : o.status === "needs_review"
        ? "review"
        : o.paid
          ? "success"
          : p!.status === "pending"
            ? "redirect"
            : "cancelled";

  const gatewayUrl = `/thanh-toan/cong-gia-lap/${paymentId}`;
  const successUrl = o ? `/dat-hang-thanh-cong/${o.code}` : "/";

  useEffect(() => {
    if (view === "redirect") {
      const t = setTimeout(() => navigate(gatewayUrl, { replace: true }), REDIRECT_MS);
      return () => clearTimeout(t);
    }
    if (view === "success") {
      const t = setTimeout(() => navigate(successUrl, { replace: true }), SUCCESS_REDIRECT_MS);
      return () => clearTimeout(t);
    }
  }, [view, gatewayUrl, successUrl, navigate]);

  if (q.isLoading)
    return (
      <Page>
        <div className="narrow">
          <div className="panel">
            <div className="row-sm" role="status">
              <Spinner label="Đang xác nhận" />
              <span>Đang xác nhận thanh toán, vui lòng không đóng trang...</span>
            </div>
          </div>
        </div>
      </Page>
    );

  if (q.isError || !p || !o)
    return (
      <Page>
        <div className="narrow">
          <h1 className="t-h2">Kết quả thanh toán</h1>
          <LoadError error={q.error} onRetry={() => q.refetch()} />
        </div>
      </Page>
    );

  return (
    <Page>
      <div className="narrow">
        {view === "redirect" && (
          <div className="panel stack" role="status" aria-live="polite">
            <div className="row-sm">
              <Spinner label="Đang chuyển" />
              <h1 className="t-h2">Đang chuyển sang trang thanh toán...</h1>
            </div>
            <dl className="kv">
              <dt>Mã đơn</dt>
              <dd>{o.code}</dd>
              <dt>Số tiền</dt>
              <dd>{formatVnd(p.amount)}</dd>
              <dt>Phương thức</dt>
              <dd>{PAYMENT_LABEL.card}</dd>
            </dl>
            <Alert tone="warning">
              Bạn có 15 phút để hoàn tất thanh toán (trước {formatTime(p.expiresAt)}, {formatDate(p.expiresAt)}). Quá thời gian, đơn sẽ tự hủy và hàng được nhả lại.
            </Alert>
            <p className="t-small">Nếu trang không tự chuyển sau vài giây:</p>
            <Link className="btn btn-primary btn-block" to={gatewayUrl}>Đi tới trang thanh toán</Link>
            <p className="hint">Trang nhập thẻ do cổng thanh toán cung cấp. Fallen Angel không lưu số thẻ của bạn.</p>
          </div>
        )}

        {view === "success" && (
          <div className="panel stack">
            <h1 className="visually-hidden">Thanh toán thành công</h1>
            <Alert tone="success"><strong>Thanh toán thành công</strong></Alert>
            <p>
              Đơn {o.code} đã được xác nhận. Đã thanh toán {formatVnd(p.amount)} bằng thẻ.
            </p>
            <Link className="btn btn-primary btn-block" to={successUrl} replace>Xem xác nhận đơn</Link>
            <p className="hint">Trang sẽ tự chuyển sau vài giây.</p>
          </div>
        )}

        {view === "cancelled" && (
          <div className="panel stack">
            <h1 className="visually-hidden">Đơn đã hủy</h1>
            <Alert tone="danger">Đơn đã hủy do chưa thanh toán. Bạn có thể đặt lại.</Alert>
            <dl className="kv">
              <dt>Mã đơn</dt>
              <dd>
                {o.code} · <Tag tone="danger">Đã hủy</Tag>
              </dd>
              <dt>Số tiền</dt>
              <dd>{formatVnd(p.amount)}{!o.paid && " (chưa bị trừ)"}</dd>
            </dl>
            <p className="t-small">Hàng đã giữ được nhả lại. Điểm và lượt mã giảm giá (nếu có) đã được trả lại.</p>
            <Link className="btn btn-primary btn-block" to="/gio-hang">Đặt lại</Link>
            <Link className="btn btn-secondary btn-block" to="/">Tiếp tục mua sắm</Link>
          </div>
        )}

        {view === "review" && (
          <div className="panel stack">
            <h1 className="visually-hidden">Đang kiểm tra thanh toán</h1>
            <Alert tone="info">Chúng tôi đang kiểm tra thanh toán, sẽ liên hệ trong 24 giờ.</Alert>
            <dl className="kv">
              <dt>Mã đơn</dt>
              <dd>
                {o.code} · <Tag tone="warning">Cần kiểm tra</Tag>
              </dd>
              <dt>Email</dt>
              <dd>{o.email}</dd>
            </dl>
            <p className="t-small">Bạn không cần thanh toán lại.</p>
            <Link className="btn btn-secondary btn-block" to={`/don-hang/${o.code}`}>Xem đơn hàng</Link>
          </div>
        )}
      </div>
    </Page>
  );
}
