// Hộp thoại báo thiếu hàng (E14): chọn dòng + số thiếu + lý do/ghi chú. Đơn chuyển "Thiếu hàng", báo quản lý.
import { useState } from "react";
import { Alert, Button, Check, Field, Input, Modal, Select, Textarea } from "@fa/ui";
import type { StaffOrder } from "@/api";
import { InlineError, fieldErrors } from "@/app/feedback";
import { activeLines } from "./w01-shared";

const REASONS = ["Không có trên kệ", "Hàng lỗi", "Khác"];

export function ShortageDialog({
  order,
  open,
  onClose,
  onSubmit,
  pending,
  error,
}: {
  order: StaffOrder;
  open: boolean;
  onClose: () => void;
  onSubmit: (lines: Array<{ lineId: string; qtyShort: number }>, note: string) => void;
  pending: boolean;
  error: unknown;
}) {
  const lines = activeLines(order);
  const [picked, setPicked] = useState<Record<string, string>>({});
  const [reason, setReason] = useState(REASONS[0]);
  const [note, setNote] = useState("");
  const [errs, setErrs] = useState<Record<string, string>>({});
  const serverErrs = fieldErrors(error);

  function submit() {
    const e: Record<string, string> = {};
    const out: Array<{ lineId: string; qtyShort: number }> = [];
    for (const l of lines) {
      if (picked[l.id] == null) continue;
      const left = l.qty - l.scanned;
      const q = Number(picked[l.id]);
      if (!Number.isInteger(q) || q < 1 || q > left) e[l.id] = `Nhập số từ 1 đến ${left}.`;
      else out.push({ lineId: l.id, qtyShort: q });
    }
    if (!out.length && !Object.keys(e).length) e.lines = "Chọn ít nhất 1 dòng bị thiếu.";
    setErrs(e);
    if (Object.keys(e).length) return;
    onSubmit(out, note.trim() ? `${reason}: ${note.trim()}` : reason);
  }

  const linesError = errs.lines ?? serverErrs.lines;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`Báo thiếu hàng · ${order.code}`}
      footer={
        <>
          <Button onClick={submit} loading={pending}>Gửi báo thiếu</Button>
          <Button variant="secondary" onClick={onClose} disabled={pending}>Hủy</Button>
        </>
      }
    >
      <div className="stack">
        <fieldset className="stack-sm" style={{ border: 0, padding: 0, margin: 0 }} aria-describedby={linesError ? "short-lines-err" : undefined}>
          <legend className="label">Dòng bị thiếu<span className="req" aria-hidden="true">*</span></legend>
          {lines.map((l) => {
            const left = l.qty - l.scanned;
            const on = picked[l.id] != null;
            return (
              <div key={l.id} className="stack-sm">
                <Check
                  checked={on}
                  disabled={left <= 0}
                  invalid={!!linesError}
                  onChange={(e) =>
                    setPicked((p) => {
                      const n = { ...p };
                      if (e.target.checked) n[l.id] = String(left);
                      else delete n[l.id];
                      return n;
                    })
                  }
                  label={
                    <>
                      {l.shelf ?? "-"} · <span className="t-code">{l.sku}</span> · {l.name} · {left <= 0 ? "đã quét" : `còn thiếu ${left}`}
                    </>
                  }
                />
                {on && (
                  <Field label={`Số thiếu (${l.sku})`} error={errs[l.id]}>
                    {({ id, describedBy, invalid }) => (
                      <Input
                        id={id}
                        aria-describedby={describedBy}
                        invalid={invalid}
                        type="number"
                        inputMode="numeric"
                        min={1}
                        max={left}
                        value={picked[l.id]}
                        onChange={(e) => setPicked((p) => ({ ...p, [l.id]: e.target.value }))}
                        style={{ maxWidth: 120 }}
                      />
                    )}
                  </Field>
                )}
              </div>
            );
          })}
          {linesError && <p className="error-text" id="short-lines-err" role="alert">{linesError}</p>}
        </fieldset>

        <Field label="Lý do" required>
          {({ id, describedBy }) => (
            <Select id={id} aria-describedby={describedBy} value={reason} onChange={(e) => setReason(e.target.value)}>
              {REASONS.map((r) => <option key={r}>{r}</option>)}
            </Select>
          )}
        </Field>
        <Field label="Ghi chú">
          {({ id, describedBy }) => (
            <Textarea id={id} aria-describedby={describedBy} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Ví dụ: kệ C-04-2 trống" />
          )}
        </Field>
        <Alert tone="warning">
          Đơn sẽ chuyển sang <b>Thiếu hàng</b> và báo quản lý. Quản lý chọn chờ hàng hoặc bỏ dòng và hoàn tiền dòng đó.
        </Alert>
        {error != null && !serverErrs.lines && <InlineError error={error} />}
      </div>
    </Modal>
  );
}
