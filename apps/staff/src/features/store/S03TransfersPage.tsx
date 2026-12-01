// S03 Nhận hàng chuyển kho - QT-01 bước 27-28 (nhận đủ → cộng tồn cửa hàng, giữ ngay cho đơn) · BR-20 (chỉ phiếu tới cửa hàng mình).
import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Alert, Button, EmptyState, Input, SkeletonText, Tag, Spinner } from "@fa/ui";
import { ApiError, storeApi, type Transfer, type TransferStatus } from "@/api";
import { useStaff } from "@/app/session";
import { InlineError, LoadError, PageHead, errorMessage, useTitle } from "@/app/feedback";
import { ScanBox, type ScanResult } from "@/components/ScanBox";
import { formatDateTime } from "./shared";

const STATUS: Record<TransferStatus, { label: string; tone: "neutral" | "warning" | "success" }> = {
  created: { label: "Kho chưa gửi", tone: "neutral" },
  in_transit: { label: "Đang chuyển", tone: "warning" },
  received: { label: "Đã nhận", tone: "success" },
};
const TransferTag = ({ s }: { s: TransferStatus }) => <Tag tone={STATUS[s].tone}>{STATUS[s].label}</Tag>;
const totalQty = (t: Transfer) => t.lines.reduce((s, l) => s + l.qty, 0);

export default function S03TransfersPage() {
  const { code } = useParams();
  useTitle(code ? `Phiếu ${code}` : "Nhận hàng chuyển kho");
  const { user } = useStaff();
  const storeLabel = user?.locationLabel ?? "cửa hàng";
  const list = useQuery({ queryKey: ["st-transfers"], queryFn: storeApi.transfers });

  return (
    <>
      <PageHead title="Nhận hàng chuyển kho" caption={`Phiếu chuyển từ Kho tổng tới ${storeLabel}. Quét từng món khi nhận.`} />
      <div className="layout-2col">
        <section className="stack" aria-labelledby="s03-list">
          <h2 className="t-h3" id="s03-list">Phiếu đang đến</h2>
          {list.isPending ? (
            <div className="panel" aria-busy="true" aria-label="Đang tải danh sách phiếu">
              <SkeletonText width={80} />
              <SkeletonText width={60} />
              <SkeletonText width={40} />
            </div>
          ) : list.isError ? (
            <LoadError error={list.error} onRetry={() => void list.refetch()} />
          ) : list.data.length === 0 ? (
            <EmptyState
              icon={<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden="true"><path d="M4 14h26v20H4zM30 20h8l6 6v8H30z" /><circle cx="12" cy="36" r="3" /><circle cx="36" cy="36" r="3" /></svg>}
              title="Không có phiếu đang chuyển tới"
              text={`Khi kho gửi hàng sang ${storeLabel}, phiếu sẽ hiện ở đây.`}
            />
          ) : (
            <div className="table-wrap">
              <table className="table table-stack">
                <thead>
                  <tr>
                    <th scope="col">Phiếu</th>
                    <th scope="col">Gửi lúc</th>
                    <th scope="col" className="num">Số món</th>
                    <th scope="col">Đơn liên quan</th>
                    <th scope="col">Trạng thái</th>
                    <th scope="col"><span className="visually-hidden">Thao tác</span></th>
                  </tr>
                </thead>
                <tbody>
                  {list.data.map((t) => {
                    const current = t.code === code;
                    return (
                      <tr key={t.code} aria-current={current || undefined}>
                        <td data-label="Phiếu"><span className="t-code">{t.code}</span></td>
                        <td data-label="Gửi lúc">{t.sentAt ? formatDateTime(t.sentAt) : "-"}</td>
                        <td data-label="Số món" className="num">{totalQty(t)}</td>
                        <td data-label="Đơn liên quan"><Link className="link" to={`/cua-hang/don/${t.orderCode}`}>{t.orderCode}</Link></td>
                        <td data-label="Trạng thái"><TransferTag s={t.status} /></td>
                        <td data-label="Thao tác">
                          {current ? (
                            <span className="btn btn-secondary btn-sm" aria-current="page">Đang mở</span>
                          ) : (
                            <Link
                              className={`btn btn-sm ${t.status === "received" ? "btn-ghost" : "btn-secondary"}`}
                              to={`/cua-hang/nhan-hang-chuyen/${t.code}`}
                              aria-label={`${t.status === "received" ? "Xem" : "Mở"} phiếu ${t.code}`}
                            >
                              {t.status === "received" ? "Xem" : "Mở"}
                            </Link>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {code ? (
          <TransferDetail key={code} code={code} storeLabel={storeLabel} />
        ) : (
          <section className="panel">
            <p className="t-caption">Chọn một phiếu "Đang chuyển" để quét nhận hàng.</p>
          </section>
        )}
      </div>
    </>
  );
}

function TransferDetail({ code, storeLabel }: { code: string; storeLabel: string }) {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["st-transfer", code], queryFn: () => storeApi.transfer(code) });
  const [wrongSku, setWrongSku] = useState<string | null>(null);
  const [justReceived, setJustReceived] = useState(false);

  const receive = useMutation({
    mutationFn: () => storeApi.transferReceive(code),
    onSuccess: (t) => {
      qc.setQueryData(["st-transfer", code], t);
      setJustReceived(true);
      void qc.invalidateQueries({ queryKey: ["st-transfers"] });
      void qc.invalidateQueries({ queryKey: ["st-order", t.orderCode] });
      void qc.invalidateQueries({ queryKey: ["st-orders"] });
      void qc.invalidateQueries({ queryKey: ["nav-counts"] });
    },
  });

  if (q.isPending)
    return (
      <section className="panel" aria-busy="true" aria-label="Đang tải phiếu">
        <SkeletonText width={40} />
        <SkeletonText width={80} />
        <SkeletonText width={60} />
      </section>
    );
  if (q.isError)
    return (
      <section className="panel">
        <LoadError error={q.error} onRetry={() => void q.refetch()} />
      </section>
    );

  const t = q.data;
  const total = totalQty(t);
  const scanned = t.lines.reduce((s, l) => s + Math.min(l.scannedIn, l.qty), 0);
  const left = total - scanned;
  const pct = total ? Math.round((scanned / total) * 100) : 0;

  async function onScan(raw: string): Promise<ScanResult> {
    const sku = raw.trim().toUpperCase();
    try {
      const next = await storeApi.transferScan(code, sku);
      qc.setQueryData(["st-transfer", code], next);
      setWrongSku(null);
      const l = next.lines.find((x) => x.sku === sku);
      const done = next.lines.every((x) => x.scannedIn >= x.qty);
      return {
        tone: "ok",
        text: `Đã quét ${sku} (${l?.scannedIn ?? 0} / ${l?.qty ?? 0}).${done ? ' Đã quét đủ phiếu, bấm "Đã nhận".' : ""}`,
      };
    } catch (e) {
      if (e instanceof ApiError && e.code === "WRONG_ITEM") {
        const line = t.lines.find((x) => x.sku === sku);
        if (line) return { tone: "error", text: `${sku} đã nhận đủ ${line.qty} / ${line.qty}. Món quét thêm không được cộng.` };
        setWrongSku(sku);
        return { tone: "error", text: `${sku} không có trong phiếu ${t.code}. Không cộng tồn. Để riêng món này và báo kho.` };
      }
      return { tone: "error", text: errorMessage(e) };
    }
  }

  return (
    <section className="panel stack" aria-labelledby="s03-detail">
      <div className="between">
        <h2 className="panel__title" id="s03-detail">Phiếu {t.code}</h2>
        <TransferTag s={t.status} />
      </div>
      <dl className="kv">
        <dt>Từ</dt>
        <dd>Kho tổng</dd>
        <dt>Tới</dt>
        <dd>{t.storeName}</dd>
        <dt>Gửi lúc</dt>
        <dd>{t.sentAt ? formatDateTime(t.sentAt) : "Kho chưa gửi"}</dd>
        {t.receivedAt && (
          <>
            <dt>Nhận lúc</dt>
            <dd>{formatDateTime(t.receivedAt)}</dd>
          </>
        )}
        <dt>Cho đơn</dt>
        <dd><Link className="link" to={`/cua-hang/don/${t.orderCode}`}>{t.orderCode}</Link></dd>
      </dl>

      {t.status === "in_transit" ? (
        <ScanBox
          label="Quét mã hàng hoặc nhập tay"
          placeholder="VD: FA-QJ01-XANHDAM-M"
          onScan={onScan}
          disabled={receive.isPending}
          extra={<p className="hint">Máy quét gõ mã và Enter tự động. Mỗi lần quét nhận 1 món.</p>}
        />
      ) : (
        <Input disabled value={t.status === "received" ? "Phiếu đã nhận đủ, không quét thêm" : "Kho chưa gửi phiếu này"} aria-label="Ô quét đã khóa" readOnly />
      )}

      <div className="table-wrap">
        <table className="table table-stack">
          <thead>
            <tr>
              <th scope="col">Mã hàng</th>
              <th scope="col">Tên</th>
              <th scope="col" className="num">Đã nhận</th>
            </tr>
          </thead>
          <tbody>
            {t.lines.map((l) => (
              <tr key={l.sku} className={l.scannedIn >= l.qty ? "is-scanned" : undefined}>
                <td data-label="Mã hàng"><span className="t-code">{l.sku}</span></td>
                <td data-label="Tên">{l.name} · {l.colorName} · {l.size}</td>
                <td data-label="Đã nhận" className="num">{Math.min(l.scannedIn, l.qty)} / {l.qty}</td>
              </tr>
            ))}
            {wrongSku && (
              <tr className="is-scan-error">
                <td data-label="Mã hàng"><span className="t-code">{wrongSku}</span></td>
                <td data-label="Tên">-</td>
                <td data-label="Đã nhận" className="num">Không thuộc phiếu</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <div className="progress" role="progressbar" aria-label={`Đã nhận ${scanned} trên ${total} món`} aria-valuemin={0} aria-valuemax={total} aria-valuenow={scanned}>
        <span style={{ width: `${pct}%` }} />
      </div>

      {t.status === "in_transit" && (
        <>
          <Button block disabled={left > 0 || receive.isPending} loading={receive.isPending} aria-describedby="s03-receive-hint" onClick={() => receive.mutate()}>
            Đã nhận
          </Button>
          <p className="hint" id="s03-receive-hint">
            {left > 0 ? `Còn ${left} món chưa quét.` : "Đã quét đủ."} Bấm "Đã nhận": hàng được cộng vào tồn {storeLabel} và giữ ngay cho đơn {t.orderCode}.
          </p>
          {receive.isPending && (
            <div className="row" role="status">
              <Spinner label="Đang ghi nhận" />
              <span className="t-caption">Đang ghi nhận phiếu {t.code}...</span>
            </div>
          )}
          <InlineError error={receive.error} />
        </>
      )}

      {t.status === "received" && justReceived && (
        <Alert tone="success" title={`Phiếu ${t.code} đã nhận đủ.`}>
          Trạng thái phiếu: Đã nhận. Đã cộng tồn {storeLabel} và giữ hàng cho đơn {t.orderCode}.{" "}
          <Link className="link" to={`/cua-hang/don/${t.orderCode}`}>Mở đơn</Link>
        </Alert>
      )}
    </section>
  );
}
