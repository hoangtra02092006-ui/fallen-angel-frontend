// W06 Nhận hàng hoàn về (QT-01 E17): kiện giao thất bại về kho → cộng tồn, hủy đơn, hoàn điểm, hoàn tiền nếu đã trả thẻ.
import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Alert, Button, Modal, Tag, formatVnd } from "@fa/ui";
import { ORDER_STATUS_LABEL, PAYMENT_LABEL, warehouseApi, type StaffOrder } from "@/api";
import { InlineError, PageHead, errorMessage, useTitle } from "@/app/feedback";
import { ScanBox, type ScanResult } from "@/components/ScanBox";

const activeLines = (o: StaffOrder) => o.lines.filter((l) => !l.dropped);
const itemCount = (o: StaffOrder) => activeLines(o).reduce((s, l) => s + l.qty, 0);
/** Điểm đã dùng: 1 điểm = 100đ (cùng quy đổi với máy chủ giả lập). */
const pointsUsed = (o: StaffOrder) => Math.round(o.pointsDiscount / 100);
const refundAmount = (o: StaffOrder) => (o.paid ? o.total : 0);

export default function W06ReturnsPage() {
  useTitle("Nhận hàng hoàn về");
  const qc = useQueryClient();
  const [scanKey, setScanKey] = useState(0);
  const [looking, setLooking] = useState(false);
  const [found, setFound] = useState<StaffOrder | null>(null);
  const [received, setReceived] = useState<StaffOrder | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);

  const receive = useMutation({
    mutationFn: (code: string) => warehouseApi.receiveReturn(code),
    onSuccess: (o) => {
      setReceived(o);
      setFound(null);
      setConfirmOpen(false);
    },
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: ["nav-counts"] });
      void qc.invalidateQueries({ queryKey: ["wh-handover"] });
    },
  });

  async function onScan(query: string): Promise<ScanResult> {
    setLooking(true);
    setFound(null);
    setReceived(null);
    try {
      const o = await warehouseApi.findReturn(query);
      setFound(o);
      return { tone: "ok", text: `Tìm thấy kiện ${o.waybill ?? ""} · ${o.code}` };
    } catch (e) {
      return { tone: "error", text: errorMessage(e) };
    } finally {
      setLooking(false);
    }
  }

  function scanAnother() {
    setFound(null);
    setReceived(null);
    receive.reset();
    setScanKey((k) => k + 1); // dựng lại ô quét: xóa kết quả cũ, focus lại
  }

  return (
    <>
      <PageHead title="Nhận hàng hoàn về" caption="Kiện giao thất bại do GHN trả về kho. Quét nhãn hoặc nhập mã đơn để nhận lại." />
      <div className="stack">
        <ScanBox
          key={scanKey}
          label="Mã vận đơn hoặc mã đơn"
          placeholder="Quét nhãn hoặc gõ GHN... / FA-..., Enter"
          onScan={onScan}
          disabled={receive.isPending}
        />

        {looking && (
          <div className="panel stack-sm" aria-busy="true" aria-label="Đang tra mã">
            <div className="skeleton-text w-40" />
            <div className="skeleton-text w-80" />
            <div className="skeleton-text w-60" />
            <div className="skeleton-text w-80" />
          </div>
        )}

        {received && (
          <div className="stack-sm">
            <Alert tone="success" title={`Đã nhận lại kiện ${received.code}.`}>
              Đã cộng {itemCount(received)} món vào tồn kho tổng, hủy đơn
              {refundAmount(received) > 0 && `, gửi lệnh hoàn ${formatVnd(refundAmount(received))} về thẻ`}
              {pointsUsed(received) > 0 && ` và trả ${pointsUsed(received)} điểm cho khách`}.
            </Alert>
            <Button variant="secondary" size="md" onClick={scanAnother}>
              Quét kiện khác
            </Button>
          </div>
        )}

        {found && <ReturnPanel o={found} onReceive={() => { receive.reset(); setConfirmOpen(true); }} onAnother={scanAnother} />}
      </div>

      {found && (
        <Modal
          open={confirmOpen}
          onClose={() => !receive.isPending && setConfirmOpen(false)}
          title={`Nhận lại kiện ${found.code}?`}
          footer={
            <>
              <Button variant="primary" loading={receive.isPending} onClick={() => receive.mutate(found.code)}>
                Xác nhận nhận lại
              </Button>
              <Button variant="secondary" disabled={receive.isPending} onClick={() => setConfirmOpen(false)}>
                Hủy
              </Button>
            </>
          }
        >
          <div className="stack-sm">
            <p>Khi xác nhận, hệ thống sẽ:</p>
            <ul className="stack-sm">
              <li>- Cộng lại {itemCount(found)} món vào tồn kho tổng.</li>
              <li>- Hủy đơn {found.code}.</li>
              {refundAmount(found) > 0 ? (
                <li>- Hoàn {formatVnd(refundAmount(found))} về thẻ của khách.</li>
              ) : found.paymentMethod === "cod" ? (
                <li>- Không hoàn tiền: đơn COD chưa thu tiền.</li>
              ) : null}
              {pointsUsed(found) > 0 && <li>- Trả lại {pointsUsed(found)} điểm đã dùng cho khách.</li>}
              <li>- Gửi email báo đơn bị hủy cho khách.</li>
            </ul>
            <p className="t-caption">Không hoàn tác được.</p>
            <InlineError error={receive.error} />
          </div>
        </Modal>
      )}
    </>
  );
}

function ReturnPanel({ o, onReceive, onAnother }: { o: StaffOrder; onReceive: () => void; onAnother: () => void }) {
  return (
    <section className="panel stack" aria-labelledby="h-hoan">
      <div className="between">
        <h2 className="t-h2" id="h-hoan">
          Đơn <span className="t-code">{o.code}</span>
        </h2>
        <Tag tone="success">{ORDER_STATUS_LABEL[o.status]}</Tag>
      </div>
      <Alert tone="warning">
        GHN báo <b>giao thất bại</b>, kiện đang trả về kho.
      </Alert>
      <dl className="kv">
        <dt>Mã vận đơn</dt>
        <dd className="t-code">{o.waybill ?? "-"}</dd>
        <dt>Khách</dt>
        <dd>
          {o.customer.name} ({o.customer.isGuest ? "khách vãng lai" : "thành viên"}) · {o.customer.phone}
        </dd>
        <dt>Địa chỉ giao</dt>
        <dd>{o.address ?? "-"}</dd>
        <dt>Thanh toán</dt>
        <dd>
          {PAYMENT_LABEL[o.paymentMethod]} · {o.paid ? `đã trả ${formatVnd(o.total)}` : `chưa thu ${formatVnd(o.total)}`}
        </dd>
        {pointsUsed(o) > 0 && (
          <>
            <dt>Điểm đã dùng</dt>
            <dd>
              {pointsUsed(o)} điểm (-{formatVnd(o.pointsDiscount)})
            </dd>
          </>
        )}
      </dl>
      <div className="table-wrap">
        <table className="table table-stack">
          <thead>
            <tr>
              <th scope="col">Mã hàng</th>
              <th scope="col">Tên</th>
              <th scope="col">Màu / Size</th>
              <th scope="col" className="num">SL</th>
              <th scope="col" className="num">Thành tiền</th>
            </tr>
          </thead>
          <tbody>
            {activeLines(o).map((l) => (
              <tr key={l.id}>
                <td data-label="Mã hàng" className="t-code">{l.sku}</td>
                <td data-label="Tên">{l.name}</td>
                <td data-label="Màu / Size">{l.colorName} / {l.size}</td>
                <td data-label="SL" className="num">{l.qty}</td>
                <td data-label="Thành tiền" className="num">{formatVnd(l.lineTotal)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="row">
        <Button variant="primary" size="md" onClick={onReceive}>
          Xác nhận nhận lại
        </Button>
        <Button variant="secondary" size="md" onClick={onAnother}>
          Quét kiện khác
        </Button>
      </div>
    </section>
  );
}
