// W02 Phiếu nhặt + quét (QT-01 bước 21-22, 22a, E14, E15).
import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Alert, Button, formatDate, formatTime } from "@fa/ui";
import { ApiError, packBlockers, warehouseApi, type StaffOrder } from "@/api";
import { LoadError, PageLoading, errorMessage, useTitle } from "@/app/feedback";
import { useStaff } from "@/app/session";
import { ScanBox, type ScanResult } from "@/components/ScanBox";
import { AlterationPanel } from "./w02-alteration-panel";
import { ShortageDialog } from "./w02-shortage-dialog";
import { StatusTag, activeLines, claimedAt, itemCount, province, scannedCount } from "./w01-shared";

export default function W02PickSheetPage() {
  const { code = "" } = useParams();
  useTitle(`Phiếu nhặt ${code}`);
  const q = useQuery({ queryKey: ["wh-order", code], queryFn: () => warehouseApi.order(code) });

  return (
    <>
      <Link className="link t-caption" to="/kho/don-can-nhat">&larr; Đơn cần nhặt</Link>
      {q.isPending ? (
        <PageLoading label="Đang tải phiếu nhặt" />
      ) : q.isError ? (
        <LoadError error={q.error} onRetry={() => void q.refetch()} />
      ) : (
        <PickSheet order={q.data} />
      )}
    </>
  );
}

function PickSheet({ order: o }: { order: StaffOrder }) {
  const { user } = useStaff();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const [wrongSku, setWrongSku] = useState<string | null>(null);
  const [shortOpen, setShortOpen] = useState(false);

  const mine = o.claimedBy?.id === user?.id;
  const editable = o.status === "picking" && mine;
  const total = itemCount(o);
  const done = scannedCount(o);
  const lines = activeLines(o);
  const blockers = packBlockers(o);
  const at = claimedAt(o);

  const refreshLists = () => {
    void qc.invalidateQueries({ queryKey: ["wh-orders"] });
    void qc.invalidateQueries({ queryKey: ["nav-counts"] });
  };

  const scan = useMutation({ mutationFn: (sku: string) => warehouseApi.scan(o.code, sku) });
  const shortage = useMutation({
    mutationFn: (v: { lines: Array<{ lineId: string; qtyShort: number }>; note: string }) => warehouseApi.reportShortage(o.code, v.lines, v.note),
    onSuccess: (r) => {
      qc.setQueryData(["wh-order", r.code], r);
      refreshLists();
      setShortOpen(false);
      const detail = r.issue?.kind === "short_stock" ? r.issue.lines.map((x) => `${x.sku} thiếu ${x.qtyShort}`).join(", ") : "";
      navigate("/kho/don-can-nhat?tab=picking", {
        state: { flash: `Đã báo thiếu hàng đơn ${r.code}${detail ? ` (${detail})` : ""}. Đơn chuyển sang "Thiếu hàng", chờ quản lý xử lý.` },
      });
    },
  });

  // Mỗi lượt quét phải được máy chủ xác nhận mới chuyển xanh; quét sai không được tính (E15).
  async function onScan(raw: string): Promise<ScanResult> {
    const sku = raw.trim().toUpperCase();
    try {
      const r = await scan.mutateAsync(sku);
      qc.setQueryData(["wh-order", r.code], r);
      refreshLists();
      setWrongSku(null);
      const l = r.lines.find((x) => x.sku === sku);
      return {
        tone: "ok",
        text: l ? `Đã quét ${l.sku} · ${l.name} · ${l.colorName} · ${l.size} (${l.scanned}/${l.qty})` : `Đã quét ${sku}`,
      };
    } catch (e) {
      const notInOrder = e instanceof ApiError && e.code === "WRONG_ITEM" && e.message === "Sản phẩm không thuộc đơn này.";
      setWrongSku(notInOrder ? sku : null);
      if (e instanceof ApiError && (e.code === "CONFLICT" || e.code === "INVALID_STATE")) void qc.invalidateQueries({ queryKey: ["wh-order", o.code] });
      return { tone: "error", text: notInOrder ? `Sản phẩm không thuộc đơn này. Mã vừa quét: ${sku}.` : errorMessage(e) };
    }
  }

  const issue = o.issue?.kind === "short_stock" ? o.issue : null;

  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="t-h1">Phiếu nhặt <span className="t-code">{o.code}</span></h1>
          <p className="t-caption">
            {o.claimedBy ? `${mine ? "Bạn" : o.claimedBy.name} nhận đơn${at ? ` lúc ${formatTime(at)} · ${formatDate(at)}` : ""} · ` : ""}
            Giao tận nhà{province(o) ? ` · ${province(o)}` : ""}
          </p>
        </div>
        <StatusTag status={o.status} />
      </div>

      <div className="stack">
        {issue && o.status === "short_stock" && (
          <Alert tone="danger" title="Thiếu hàng.">
            Đã báo quản lý lúc {formatTime(issue.reportedAt)} · {issue.lines.map((x) => `${x.sku} thiếu ${x.qtyShort}`).join(", ")}. Chờ quản lý xử lý.
          </Alert>
        )}
        {!editable && o.status !== "short_stock" && <ReadOnlyNotice o={o} />}

        {editable ? (
          <div className="stack-sm">
            <ScanBox
              label="Quét mã sản phẩm"
              placeholder="Quét hoặc gõ mã hàng, Enter"
              onScan={onScan}
              extra={<p className="hint">Máy quét tự gửi Enter. Không đọc được mã thì gõ tay mã in trên tem.</p>}
            />
          </div>
        ) : null}

        <div className="stack-sm">
          <div className="between">
            <span className={done === total ? "t-strong t-success" : "t-strong"}>Đã quét {done}/{total}</span>
            <span className="t-caption">{lines.length} dòng</span>
          </div>
          <div className="progress" role="progressbar" aria-valuemin={0} aria-valuemax={total} aria-valuenow={done} aria-label="Tiến độ quét">
            <span style={{ width: `${total ? Math.round((done / total) * 100) : 0}%` }} />
          </div>
        </div>

        <div className="table-wrap">
          <table className="table table-stack">
            <thead>
              <tr>
                <th>Vị trí kệ</th><th>Mã hàng</th><th>Tên</th><th>Màu</th><th>Size</th><th className="num">SL</th><th className="num">Đã quét</th>
              </tr>
            </thead>
            <tbody>
              {wrongSku && editable && (
                <tr className="is-scan-error">
                  <td data-label="Vị trí kệ" className="t-strong">-</td>
                  <td data-label="Mã hàng" className="t-code">{wrongSku}</td>
                  <td data-label="Tên">-</td>
                  <td data-label="Màu">-</td>
                  <td data-label="Size">-</td>
                  <td data-label="SL" className="num">-</td>
                  <td data-label="Đã quét" className="num t-danger">Không thuộc đơn</td>
                </tr>
              )}
              {lines.map((l) => {
                const full = l.scanned >= l.qty;
                return (
                  <tr key={l.id} className={full ? "is-scanned" : undefined}>
                    <td data-label="Vị trí kệ" className="t-strong">{l.shelf ?? "-"}</td>
                    <td data-label="Mã hàng" className="t-code">{l.sku}</td>
                    <td data-label="Tên">
                      {l.name}
                      {l.alterationLengthCm != null && <> <span className="tag tag-brand">Sửa lai</span></>}
                    </td>
                    <td data-label="Màu">{l.colorName}</td>
                    <td data-label="Size">{l.size}</td>
                    <td data-label="SL" className="num">{l.qty}</td>
                    <td data-label="Đã quét" className={full ? "num t-success" : l.shortQty > 0 ? "num t-danger" : "num"}>
                      {l.scanned}/{l.qty}
                      {l.shortQty > 0 && ` · thiếu ${l.shortQty}`}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {o.alterations.map((a) => (
          <AlterationPanel key={a.id} ticket={a} sku={o.lines.find((l) => l.id === a.lineId)?.sku ?? null} editable={editable} />
        ))}

        {editable && (
          <>
            <div className="row">
              <Button
                size="md"
                disabled={blockers.length > 0}
                aria-describedby={blockers.length ? "why-pack" : undefined}
                onClick={() => navigate(`/kho/don/${o.code}/dong-goi`)}
              >
                Chuyển sang đóng gói
              </Button>
              <Button variant="danger" size="md" disabled={done >= total} onClick={() => { shortage.reset(); setShortOpen(true); }}>
                Báo thiếu hàng
              </Button>
            </div>
            {blockers.length > 0 && (
              <div className="alert alert-warning" id="why-pack">
                <span>Chưa đóng gói được: {blockers.join(" và ")}.</span>
              </div>
            )}
          </>
        )}
      </div>

      {shortOpen && (
        <ShortageDialog
          order={o}
          open
          onClose={() => !shortage.isPending && setShortOpen(false)}
          onSubmit={(lines, note) => shortage.mutate({ lines, note })}
          pending={shortage.isPending}
          error={shortage.error}
        />
      )}
    </>
  );
}

/** Chế độ chỉ xem: đơn không phải của mình hoặc không ở trạng thái đang nhặt. */
function ReadOnlyNotice({ o }: { o: StaffOrder }) {
  if (o.status === "picking")
    return <Alert tone="info">Đơn đang do {o.claimedBy?.name ?? "người khác"} nhặt. Chỉ người nhận đơn mới quét được, bạn chỉ xem phiếu.</Alert>;
  if (o.status === "confirmed")
    return (
      <Alert tone="info">
        Đơn chưa có người nhận. Về <Link className="link" to="/kho/don-can-nhat">Đơn cần nhặt</Link> và bấm "Nhận đơn" để bắt đầu quét.
      </Alert>
    );
  if (o.status === "packed")
    return (
      <Alert tone="info">
        Đơn đã đóng gói, phiếu nhặt chỉ để xem. <Link className="link" to={`/kho/don/${o.code}/dong-goi`}>Xem nhãn vận đơn</Link>
      </Alert>
    );
  return <Alert tone="info">Đơn không còn ở bước nhặt hàng, phiếu nhặt chỉ để xem.</Alert>;
}
