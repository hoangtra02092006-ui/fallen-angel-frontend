// S04 Giao đơn cho khách - QT-01 bước 31-33 · E2 (mã sai) · E19/AC-14 (đơn cửa hàng khác, server chặn và ghi nhật ký) · BR-20.
import { useState } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Alert, Button, Modal, OptionCard, Tag, formatDate, formatVnd } from "@fa/ui";
import { ApiError, COLLECT_LABEL, storeApi, type CollectMethod, type StaffOrder } from "@/api";
import { useStaff } from "@/app/session";
import { InlineError, PageHead, errorMessage, fieldErrors, useTitle } from "@/app/feedback";
import { ScanBox, type ScanResult } from "@/components/ScanBox";
import { activeLines, itemCount, lineName, maskPhone } from "./shared";

const METHODS = Object.keys(COLLECT_LABEL) as CollectMethod[];
const normalize = (v: string) => v.trim().toUpperCase().replace(/^FA-QR:/, "");

export default function S04HandoverPage() {
  useTitle("Giao đơn cho khách");
  const qc = useQueryClient();
  const { user } = useStaff();
  const storeLabel = user?.locationLabel ?? "cửa hàng";
  const [order, setOrder] = useState<StaffOrder | null>(null);
  const [method, setMethod] = useState<CollectMethod | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [done, setDone] = useState<{ code: string; collected: string | null } | null>(null);
  const [cameraNote, setCameraNote] = useState(false);
  const [scanKey, setScanKey] = useState(0);

  const complete = useMutation({
    mutationFn: (o: StaffOrder) => storeApi.complete(o.code, o.amountDue > 0 ? method : null),
    onSuccess: (next, o) => {
      setDone({ code: next.code, collected: o.amountDue > 0 && method ? `${formatVnd(o.amountDue)} (${COLLECT_LABEL[method]})` : null });
      setOrder(null);
      setMethod(null);
      setConfirmOpen(false);
      setScanKey((k) => k + 1);
      qc.setQueryData(["st-order", next.code], next);
      void qc.invalidateQueries({ queryKey: ["st-orders"] });
      void qc.invalidateQueries({ queryKey: ["nav-counts"] });
    },
  });

  async function onScan(raw: string): Promise<ScanResult> {
    setDone(null);
    setOrder(null);
    setMethod(null);
    complete.reset();
    try {
      const o = await storeApi.lookupHandover(raw);
      setOrder(o);
      return { tone: "ok", text: `Đơn ${o.code} · ${o.customer.name}. Lấy hàng ở khu giữ hàng.` };
    } catch (e) {
      if (e instanceof ApiError && (e.code === "NOT_FOUND" || e.code === "VALIDATION_FAILED")) {
        // E2 / E19: mã sai hoặc khách không có email.
        return { tone: "error", text: "Vui lòng xuất trình email mã QR nhận hàng. Khách mất email: hướng dẫn khách gửi lại email mã QR qua trang Tra đơn." };
      }
      if (e instanceof ApiError && e.code === "INVALID_STATE" && e.message.includes("chưa sẵn sàng")) {
        return {
          tone: "error",
          text: (
            <>
              {e.message} <Link className="link" to={`/cua-hang/don/${normalize(raw)}`}>Mở đơn</Link>
            </>
          ),
        };
      }
      return { tone: "error", text: errorMessage(e) };
    }
  }

  const due = order ? order.amountDue : 0;
  const needMethod = due > 0 && !method;
  const methodError = fieldErrors(complete.error).method;

  return (
    <>
      <PageHead title="Giao đơn cho khách" caption={`Khách xuất trình email mã QR nhận hàng. Chỉ giao đơn "Sẵn sàng" của ${storeLabel}.`} />

      <ScanBox
        key={scanKey}
        label="Quét mã QR trong email hoặc nhập mã đơn"
        placeholder="Quét mã QR hoặc nhập mã đơn"
        onScan={onScan}
        disabled={complete.isPending}
        extra={
          <div className="stack-sm">
            <div className="row-sm">
              <Button variant="secondary" size="md" onClick={() => setCameraNote(true)}>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} aria-hidden="true" width={20} height={20}><path d="M3 8h4l2-3h6l2 3h4v12H3z" /><circle cx="12" cy="13" r="4" /></svg>
                Mở camera quét QR
              </Button>
              <span className="hint">Máy quét cầm tay gõ mã và Enter tự động.</span>
            </div>
            {cameraNote && (
              <p className="hint" role="status">Bản giả lập chưa hỗ trợ camera. Dùng máy quét cầm tay hoặc nhập mã đơn.</p>
            )}
          </div>
        }
      />

      {done && (
        <div className="section-title stack-sm">
          <Alert tone="success" title={`Đã giao đơn ${done.code}.`}>
            {done.collected ? `Đã thu ${done.collected}. ` : ""}Khách nhận email cảm ơn. Hạn đổi trả tính từ hôm nay.
          </Alert>
          <p className="hint">Ô quét đã xóa, sẵn sàng cho khách tiếp theo.</p>
        </div>
      )}

      {order && (
        <div className="layout-2col section">
          <section className="panel stack" aria-labelledby="s04-order">
            <div className="between">
              <h2 className="panel__title" id="s04-order">Đơn {order.code}</h2>
              <Tag tone="success">Sẵn sàng</Tag>
            </div>
            <dl className="kv">
              <dt>Khách</dt>
              <dd>{order.customer.name}</dd>
              <dt>SĐT</dt>
              <dd>{maskPhone(order.customer.phone)}</dd>
              <dt>Hạn nhận</dt>
              <dd>{order.holdUntil ? formatDate(order.holdUntil) : "-"}</dd>
            </dl>
            <div className="table-wrap">
              <table className="table table-stack">
                <thead>
                  <tr>
                    <th scope="col">Mã hàng</th>
                    <th scope="col">Tên</th>
                    <th scope="col" className="num">SL</th>
                  </tr>
                </thead>
                <tbody>
                  {activeLines(order).map((l) => (
                    <tr key={l.id}>
                      <td data-label="Mã hàng"><span className="t-code">{l.sku}</span></td>
                      <td data-label="Tên">{lineName(l, true)}</td>
                      <td data-label="SL" className="num">{l.qty}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="t-caption">Lấy {itemCount(order)} món ở khu giữ hàng, cho khách kiểm tra trước khi giao.</p>
          </section>

          <section className="panel stack" aria-label="Thu tiền và giao hàng">
            <div className="summary">
              {due > 0 ? (
                <>
                  <div className="summary__row"><span>Tiền hàng</span><span>{formatVnd(order.subtotal)}</span></div>
                  {order.pointsDiscount > 0 && (
                    <div className="summary__row is-discount"><span>Dùng điểm</span><span>-{formatVnd(order.pointsDiscount)}</span></div>
                  )}
                </>
              ) : (
                <div className="summary__row"><span>Đã trả bằng thẻ</span><span>{formatVnd(order.total)}</span></div>
              )}
              <div className="summary__total"><span>Còn phải thu</span><span className="t-price">{formatVnd(due)}</span></div>
            </div>

            {due > 0 ? (
              <fieldset className="stack-sm" style={{ border: 0, padding: 0, margin: 0 }}>
                <legend className="label">Cách thu tiền <span className="req" aria-hidden="true">*</span></legend>
                <div className="option-list">
                  {METHODS.map((m) => (
                    <OptionCard
                      key={m}
                      name="collect-method"
                      value={m}
                      checked={method === m}
                      onChange={(v) => setMethod(v as CollectMethod)}
                      title={COLLECT_LABEL[m]}
                      meta={m === "bank_qr" ? "Khách quét QR tại quầy" : undefined}
                      aside={method === m ? formatVnd(due) : undefined}
                    />
                  ))}
                </div>
                {methodError && <p className="error-text" role="alert">{methodError}</p>}
              </fieldset>
            ) : (
              <Alert tone="info">Đơn đã thanh toán online. Không thu thêm tiền.</Alert>
            )}

            <Button
              block
              disabled={needMethod || complete.isPending}
              loading={complete.isPending}
              aria-describedby={needMethod ? "s04-method-hint" : undefined}
              onClick={() => {
                complete.reset();
                setConfirmOpen(true);
              }}
            >
              Khách đã nhận
            </Button>
            {needMethod && <p className="hint" id="s04-method-hint">Chọn cách thu tiền để xác nhận giao.</p>}
          </section>
        </div>
      )}

      {order && (
        <Modal
          open={confirmOpen}
          onClose={() => !complete.isPending && setConfirmOpen(false)}
          title={`Giao đơn ${order.code} cho khách?`}
          footer={
            <>
              <Button loading={complete.isPending} disabled={complete.isPending} onClick={() => complete.mutate(order)}>Xác nhận đã giao</Button>
              <Button variant="ghost" disabled={complete.isPending} onClick={() => setConfirmOpen(false)}>Quay lại</Button>
            </>
          }
        >
          <div className="stack-sm">
            <p>Khách {order.customer.name} nhận {itemCount(order)} món.</p>
            {due > 0 && method ? (
              <p>- Thu <b>{formatVnd(due)}</b> bằng {COLLECT_LABEL[method]}.</p>
            ) : (
              <p>- Đơn đã thanh toán, không thu thêm.</p>
            )}
            <p>- Đơn chuyển sang "Đã nhận", trừ tồn cửa hàng. Không hoàn tác được.</p>
            <InlineError error={complete.error} />
          </div>
        </Modal>
      )}
    </>
  );
}
