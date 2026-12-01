// Q01 chi tiết đơn Thiếu hàng (E14, §7.1: Thiếu hàng -> Đang nhặt hàng / Đã hủy).
import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { Alert, Button, Tag, formatVnd } from "@fa/ui";
import { backofficeApi, type StaffOrder, type StaffOrderLine } from "@/api";
import { ConfirmModal, FREE_SHIP_THRESHOLD, dateTime, fulfillmentLabel, paymentLabel, useRefreshIssues, type Flash } from "./q01-shared";

type ShortIssue = Extract<NonNullable<StaffOrder["issue"]>, { kind: "short_stock" }>;
type Action = { kind: "wait" } | { kind: "drop"; line: StaffOrderLine } | { kind: "cancel" };

/** Phần giảm giá bằng điểm phân bổ cho 1 dòng, làm tròn theo điểm (1 điểm = 100đ), khớp cách máy chủ tính (BR-17). */
const pointsShare = (o: StaffOrder, l: StaffOrderLine) => (o.subtotal ? Math.round((o.pointsDiscount * l.lineTotal) / o.subtotal / 100) * 100 : 0);

export function ShortStockPanel({ order: o, issue, onDone }: { order: StaffOrder; issue: ShortIssue; onDone: (flash: Flash, leave: boolean) => void }) {
  const [action, setAction] = useState<Action | null>(null);
  const refresh = useRefreshIssues();
  const shortBy = new Map(issue.lines.map((x) => [x.lineId, x.qtyShort]));
  const active = o.lines.filter((l) => !l.dropped);
  const shortLines = active.filter((l) => shortBy.has(l.id));
  const onlyOneLine = active.length === 1;

  const m = useMutation({
    mutationFn: (a: Action) =>
      a.kind === "wait" ? backofficeApi.wait(o.code) : a.kind === "drop" ? backofficeApi.dropLine(o.code, a.line.id) : backofficeApi.cancel(o.code),
    onSuccess: async (next, a) => {
      await refresh(o.code);
      setAction(null);
      if (a.kind === "wait") {
        onDone({ title: `Đã chuyển ${o.code} sang chờ hàng.`, text: "Khách nhận email báo đơn giao chậm." }, false);
      } else if (a.kind === "drop") {
        const refund = o.paid ? a.line.lineTotal - pointsShare(o, a.line) : 0;
        const back = next.status === "picking";
        onDone(
          {
            title: `Đã bỏ dòng ${a.line.sku}.`,
            text: `${refund ? `Đang hoàn ${formatVnd(refund)} về thẻ. ` : ""}${back ? `Đơn ${o.code} quay lại kho để đóng gói.` : `Đơn ${o.code} còn dòng thiếu cần xử lý.`}`,
          },
          back,
        );
      } else {
        onDone({ title: `Đã hủy đơn ${o.code}.`, text: o.paid ? `Đang hoàn ${formatVnd(o.total)} về thẻ.` : "Khách nhận email báo hủy." }, true);
      }
    },
  });

  const open = (a: Action) => {
    m.reset();
    setAction(a);
  };
  const close = () => setAction(null);

  return (
    <>
      <dl className="kv">
        <dt>Khách</dt>
        <dd>
          {o.customer.name} {o.customer.isGuest && <span className="t-caption">(vãng lai)</span>}
        </dd>
        <dt>Cách nhận</dt>
        <dd>{fulfillmentLabel(o)}</dd>
        <dt>Thanh toán</dt>
        <dd>{paymentLabel(o)}</dd>
        <dt>Báo thiếu</dt>
        <dd>
          {issue.reportedBy} · {dateTime(issue.reportedAt)}
        </dd>
        {issue.note && (
          <>
            <dt>Ghi chú kho</dt>
            <dd>{issue.note}</dd>
          </>
        )}
      </dl>

      <div className="table-wrap">
        <table className="table table-stack">
          <caption className="visually-hidden">Các dòng của đơn {o.code}</caption>
          <thead>
            <tr>
              <th scope="col">Mã hàng</th>
              <th scope="col" className="num">SL</th>
              <th scope="col" className="num">Thành tiền</th>
              <th scope="col">Tình trạng</th>
            </tr>
          </thead>
          <tbody>
            {o.lines.map((l) => {
              const short = !l.dropped ? shortBy.get(l.id) : undefined;
              return (
                <tr key={l.id} className={short ? "is-scan-error" : undefined}>
                  <td data-label="Mã hàng">
                    <span className="t-code">{l.sku}</span>
                  </td>
                  <td data-label="SL" className="num">{l.qty}</td>
                  <td data-label="Thành tiền" className="num">{formatVnd(l.lineTotal)}</td>
                  <td data-label="Tình trạng">
                    {l.dropped ? (
                      <Tag>Đã bỏ</Tag>
                    ) : short ? (
                      <Tag tone="danger">Thiếu {short}</Tag>
                    ) : l.scanned >= l.qty ? (
                      <Tag tone="success">Đã nhặt</Tag>
                    ) : (
                      <Tag>Chưa nhặt</Tag>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="stack-sm">
        {issue.waitingSince ? (
          <Alert tone="info" title="Đang chờ hàng">
            từ {dateTime(issue.waitingSince)}. Khi có hàng, đơn quay lại "Đang nhặt hàng".
          </Alert>
        ) : (
          <Button variant="secondary" size="md" block onClick={() => open({ kind: "wait" })}>
            Chờ hàng
          </Button>
        )}
        {shortLines.map((l) => (
          <Button
            key={l.id}
            variant="secondary"
            size="md"
            block
            disabled={onlyOneLine}
            aria-describedby={onlyOneLine ? `q01-one-line-${o.code}` : undefined}
            onClick={() => open({ kind: "drop", line: l })}
          >
            {shortLines.length > 1 ? `Bỏ dòng ${l.sku} và hoàn tiền dòng đó` : "Bỏ dòng và hoàn tiền dòng đó"}
          </Button>
        ))}
        {onlyOneLine && (
          <p className="hint" id={`q01-one-line-${o.code}`}>
            Đơn chỉ còn 1 dòng, không bỏ dòng được. Hãy hủy đơn.
          </p>
        )}
        <Button variant="danger" size="md" block onClick={() => open({ kind: "cancel" })}>
          Hủy đơn
        </Button>
      </div>
      <p className="t-caption">Mọi thao tác có hộp xác nhận và được ghi nhật ký.</p>

      {action?.kind === "wait" && (
        <ConfirmModal
          open
          title={`Chờ hàng cho ${o.code}?`}
          bullets={[
            "Đơn giữ nguyên, các món đã nhặt vẫn được giữ.",
            `Khi có ${shortLines.map((l) => l.sku).join(", ")}, đơn quay lại "Đang nhặt hàng" cho kho.`,
            `Khách ${o.customer.name} nhận email báo đơn giao chậm.`,
          ]}
          confirmLabel="Xác nhận chờ hàng"
          pending={m.isPending}
          error={m.error}
          onConfirm={() => m.mutate(action)}
          onClose={close}
        />
      )}
      {action?.kind === "drop" && <DropConfirm order={o} line={action.line} shortLeft={shortLines.length - 1} pending={m.isPending} error={m.error} onConfirm={() => m.mutate(action)} onClose={close} />}
      {action?.kind === "cancel" && (
        <ConfirmModal
          open
          title={`Hủy đơn ${o.code}?`}
          lead="Không hoàn tác được."
          bullets={[
            "Nhả toàn bộ tồn đang giữ của đơn.",
            o.paid ? (
              <>
                Hoàn đủ <b>{formatVnd(o.total)}</b> về thẻ của khách.
              </>
            ) : (
              "Đơn chưa thu tiền, không phải hoàn tiền."
            ),
            ...(o.pointsDiscount > 0 ? [`Hoàn ${Math.round(o.pointsDiscount / 100)} điểm đã dùng.`] : []),
            'Đơn chuyển "Đã hủy"; khách nhận email báo hủy.',
          ]}
          confirmLabel="Hủy đơn"
          confirmVariant="brand"
          pending={m.isPending}
          error={m.error}
          onConfirm={() => m.mutate(action)}
          onClose={close}
        />
      )}
    </>
  );
}

function DropConfirm({
  order: o,
  line: l,
  shortLeft,
  pending,
  error,
  onConfirm,
  onClose,
}: {
  order: StaffOrder;
  line: StaffOrderLine;
  shortLeft: number;
  pending: boolean;
  error: unknown;
  onConfirm: () => void;
  onClose: () => void;
}) {
  const pts = pointsShare(o, l);
  const rest = o.lines.filter((x) => !x.dropped && x.id !== l.id).reduce((s, x) => s + x.lineTotal, 0);
  // Q-15: đơn đang miễn phí giao, bỏ dòng làm tiền hàng < 500.000đ vẫn miễn phí, không tính lại tiền đơn.
  const keepsFreeShip = o.fulfillment === "home" && o.shippingFee === 0 && rest < FREE_SHIP_THRESHOLD;
  return (
    <ConfirmModal
      open
      title={`Bỏ dòng ${l.sku}?`}
      bullets={[
        `Bỏ ${l.qty} × ${l.sku} khỏi đơn, nhả phần tồn đang giữ của dòng này.`,
        o.paid ? (
          <>
            Hoàn <b>{formatVnd(l.lineTotal - pts)}</b> về thẻ của khách (số tiền đã phân bổ cho dòng này).
          </>
        ) : (
          `Đơn chưa thu tiền, không phải hoàn; số tiền thu khi nhận giảm ${formatVnd(l.lineTotal - pts)}.`
        ),
        ...(pts > 0 ? [`Hoàn ${pts / 100} điểm đã dùng cho dòng này.`] : []),
        shortLeft > 0 ? `Đơn vẫn "Thiếu hàng" với ${shortLeft} dòng thiếu còn lại.` : 'Đơn quay lại "Đang nhặt hàng" với dòng còn lại.',
        ...(keepsFreeShip
          ? [
              <>
                Tiền hàng còn {formatVnd(rest)}, dưới {formatVnd(FREE_SHIP_THRESHOLD)} nhưng <b>vẫn miễn phí giao</b>: shop chịu phí, không tính lại tiền đơn.
              </>,
            ]
          : []),
        "Khách nhận email báo thay đổi đơn.",
      ]}
      confirmLabel={o.paid ? "Bỏ dòng và hoàn tiền" : "Bỏ dòng"}
      pending={pending}
      error={error}
      onConfirm={onConfirm}
      onClose={onClose}
    />
  );
}
