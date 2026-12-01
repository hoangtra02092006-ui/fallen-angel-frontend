// Q01 chi tiết đơn Cần kiểm tra thanh toán (E10, Q-16: xử lý xong -> "Đã xác nhận").
import { useRef, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { Button, Field, Textarea, formatVnd } from "@fa/ui";
import { ApiError, backofficeApi, type StaffOrder } from "@/api";
import { fieldErrors } from "@/app/feedback";
import { ConfirmModal, dateTime, fulfillmentLabel, useRefreshIssues, type Flash } from "./q01-shared";

type PaymentIssue = Extract<NonNullable<StaffOrder["issue"]>, { kind: "payment_review" }>;
const NOTE_REQUIRED = "Nhập ghi chú cách đã xử lý khoản chênh.";

export function PaymentPanel({ order: o, issue, onDone }: { order: StaffOrder; issue: PaymentIssue; onDone: (flash: Flash, leave: boolean) => void }) {
  const [note, setNote] = useState("");
  const [noteError, setNoteError] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  const noteRef = useRef<HTMLTextAreaElement>(null);
  const refresh = useRefreshIssues();
  const diff = issue.gatewayAmount - issue.expectedAmount;

  const m = useMutation({
    mutationFn: () => backofficeApi.resolvePayment(o.code, note),
    onSuccess: async () => {
      await refresh(o.code);
      setConfirming(false);
      onDone({ title: `Đã đánh dấu xử lý ${o.code}.`, text: "Ghi chú đã lưu vào nhật ký." }, true);
    },
    onError: (e) => {
      // Lỗi ghi chú từ máy chủ: hiện dưới ô, đóng hộp xác nhận.
      const f = fieldErrors(e).note;
      if (e instanceof ApiError && f) {
        setNoteError(f);
        setConfirming(false);
      }
    },
  });

  function submit() {
    if (!note.trim()) {
      setNoteError(NOTE_REQUIRED);
      noteRef.current?.focus();
      return;
    }
    m.reset();
    setConfirming(true);
  }

  return (
    <>
      <dl className="kv">
        <dt>Khách</dt>
        <dd>{o.customer.name}</dd>
        <dt>Cách nhận</dt>
        <dd>{fulfillmentLabel(o)}</dd>
        <dt>Đơn</dt>
        <dd>{formatVnd(issue.expectedAmount)}</dd>
        <dt>Cổng báo</dt>
        <dd>{issue.reason === "double" ? `Báo thanh toán 2 lần (${formatVnd(issue.gatewayAmount)})` : formatVnd(issue.gatewayAmount)}</dd>
        <dt>Chênh</dt>
        <dd className={diff < 0 ? "t-danger" : undefined}>
          {diff > 0 ? "+" : diff < 0 ? "-" : ""}
          {formatVnd(Math.abs(diff))}
        </dd>
        <dt>Thời điểm</dt>
        <dd>{dateTime(issue.reportedAt)}</dd>
      </dl>
      <p className="t-caption">Hệ thống chỉ ghi nhận thanh toán 1 lần. Xử lý khoản chênh với cổng thanh toán rồi ghi chú lại tại đây.</p>

      <form
        className="stack"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <Field label="Ghi chú xử lý" required error={noteError} hint={'Xử lý xong, đơn chuyển về "Đã xác nhận" và đi tiếp luồng bình thường.'}>
          {({ id, describedBy, invalid }) => (
            <Textarea
              ref={noteRef}
              id={id}
              aria-describedby={describedBy}
              aria-required="true"
              invalid={invalid}
              value={note}
              onChange={(e) => {
                setNote(e.target.value);
                if (noteError && e.target.value.trim()) setNoteError(null);
              }}
            />
          )}
        </Field>
        <Button type="submit" variant="primary" size="md" block disabled={m.isPending} loading={m.isPending}>
          Đánh dấu đã xử lý
        </Button>
      </form>
      <p className="t-caption">Mọi thao tác có hộp xác nhận và được ghi nhật ký.</p>

      <ConfirmModal
        open={confirming}
        title={`Đánh dấu đã xử lý ${o.code}?`}
        bullets={['Đơn chuyển về "Đã xác nhận" và đi tiếp luồng bình thường.', "Ghi chú xử lý được lưu vào nhật ký của đơn."]}
        confirmLabel="Đánh dấu đã xử lý"
        pending={m.isPending}
        error={m.error && !fieldErrors(m.error).note ? m.error : null}
        onConfirm={() => m.mutate()}
        onClose={() => setConfirming(false)}
      />
    </>
  );
}
