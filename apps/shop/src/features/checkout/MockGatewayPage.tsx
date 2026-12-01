import { Link, useNavigate, useParams } from "react-router-dom";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Alert, Button, formatDate, formatTime, formatVnd } from "@fa/ui";
import { checkoutApi } from "@/api";
import { InlineError, LoadError, Page, PageLoading, useTitle } from "@/app/feedback";
import { mockPaymentKey, useMockPayment } from "./components/useMockPayment";

type Outcome = "success" | "fail" | "mismatch" | "double";
const OUTCOMES: Array<{ id: Outcome; label: string; variant: "primary" | "secondary" | "danger" }> = [
  { id: "success", label: "Thanh toán thành công", variant: "primary" },
  { id: "fail", label: "Thanh toán thất bại", variant: "danger" },
  { id: "mismatch", label: "Sai số tiền (E10)", variant: "secondary" },
  { id: "double", label: "Gửi kết quả 2 lần", variant: "secondary" },
];

/** Trang thay cho trang nhập thẻ của cổng (Q-03 chưa chốt). Không phải màn hình thiết kế. */
export default function MockGatewayPage() {
  useTitle("Cổng thanh toán giả lập");
  const { paymentId = "" } = useParams();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const q = useMockPayment(paymentId);
  const resultUrl = `/thanh-toan/ket-qua/${paymentId}`;

  const complete = useMutation({
    mutationFn: async (outcome: Outcome) => {
      const order = await checkoutApi.completeMockPayment(paymentId, outcome);
      if (outcome === "double") await checkoutApi.completeMockPayment(paymentId, "success");
      return order;
    },
    onSuccess: (order) => {
      qc.removeQueries({ queryKey: mockPaymentKey(paymentId) });
      qc.setQueryData(["order", order.code], order);
      navigate(resultUrl, { replace: true });
    },
  });

  if (q.isLoading) return <Page narrow><PageLoading /></Page>;
  if (q.isError || !q.data)
    return (
      <Page narrow>
        <h1 className="t-h2">Cổng thanh toán giả lập</h1>
        <LoadError error={q.error} onRetry={() => q.refetch()} />
      </Page>
    );

  const p = q.data;
  return (
    <Page narrow>
      <div className="panel stack">
        <h1 className="t-h2">Cổng thanh toán giả lập (chỉ dùng khi chưa có cổng thẻ thật)</h1>
        <dl className="kv">
          <dt>Mã đơn</dt>
          <dd>{p.orderCode}</dd>
          <dt>Số tiền</dt>
          <dd>{formatVnd(p.amount)}</dd>
          <dt>Hạn thanh toán</dt>
          <dd>{formatTime(p.expiresAt)}, {formatDate(p.expiresAt)}</dd>
        </dl>
        {p.status !== "pending" ? (
          <>
            <Alert tone="info">Phiên thanh toán này đã kết thúc.</Alert>
            <Link className="btn btn-secondary btn-block" to={resultUrl}>Xem kết quả</Link>
          </>
        ) : (
          <>
            <InlineError error={complete.error} />
            {OUTCOMES.map((o) => (
              <Button
                key={o.id}
                variant={o.variant}
                block
                disabled={complete.isPending}
                loading={complete.isPending && complete.variables === o.id}
                onClick={() => complete.mutate(o.id)}
              >
                {o.label}
              </Button>
            ))}
          </>
        )}
      </div>
    </Page>
  );
}
