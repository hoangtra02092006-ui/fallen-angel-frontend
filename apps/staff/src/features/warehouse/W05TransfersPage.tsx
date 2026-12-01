// W05 Phiếu chuyển sang cửa hàng (QT-01 bước 26-27, AC-11, E15).
import { useEffect, useRef, useState, type RefObject } from "react";
import { Link, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Alert, Button, EmptyState, Tag, formatDate, formatTime } from "@fa/ui";
import { ApiError, warehouseApi, type Transfer, type TransferStatus } from "@/api";
import { InlineError, LoadError, PageHead, PageLoading, errorMessage, useTitle } from "@/app/feedback";
import { ScanBox, type ScanResult } from "@/components/ScanBox";

const STATUS: Record<TransferStatus, { label: string; tone: "info" | "warning" | "success" }> = {
  created: { label: "Chờ gửi", tone: "info" },
  in_transit: { label: "Đang chuyển", tone: "warning" },
  received: { label: "Đã nhận", tone: "success" },
};
const shortDateTime = (iso: string) => `${formatDate(iso).slice(0, 5)} ${formatTime(iso)}`;
const total = (t: Transfer) => t.lines.reduce((s, l) => s + l.qty, 0);
const scannedOut = (t: Transfer) => t.lines.reduce((s, l) => s + Math.min(l.scannedOut, l.qty), 0);

export default function W05TransfersPage() {
  const { code } = useParams<{ code: string }>();
  useTitle(code ? `Phiếu ${code}` : "Phiếu chuyển cửa hàng");
  const list = useQuery({ queryKey: ["wh-transfers"], queryFn: () => warehouseApi.transfers() });

  return (
    <>
      <PageHead
        title="Phiếu chuyển cửa hàng"
        caption="Hàng kho gửi sang cửa hàng cho đơn nhận tại cửa hàng còn thiếu. Phiếu do hệ thống tạo khi đơn được xác nhận."
      />
      {list.isPending ? (
        <PageLoading />
      ) : list.isError ? (
        <LoadError error={list.error} onRetry={() => void list.refetch()} />
      ) : list.data.length === 0 ? (
        <div className="table-wrap">
          <EmptyState
            icon={
              <svg viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden="true">
                <path d="M4 14h26v20H4zM30 20h8l6 6v8H30z" />
                <circle cx="12" cy="36" r="3" />
                <circle cx="36" cy="36" r="3" />
              </svg>
            }
            title="Chưa có phiếu chuyển"
            text="Phiếu tự tạo khi đơn nhận tại cửa hàng thiếu hàng tại cửa hàng đó."
          />
        </div>
      ) : (
        <div className="table-wrap">
          <table className="table table-stack">
            <thead>
              <tr>
                <th scope="col">Mã phiếu</th>
                <th scope="col">Cửa hàng nhận</th>
                <th scope="col">Đơn liên quan</th>
                <th scope="col" className="num">Số món</th>
                <th scope="col">Tạo lúc</th>
                <th scope="col">Trạng thái</th>
                <th scope="col"><span className="visually-hidden">Thao tác</span></th>
              </tr>
            </thead>
            <tbody>
              {list.data.map((t) => {
                const open = t.code === code?.toUpperCase();
                const st = STATUS[t.status];
                return (
                  <tr key={t.code} className={open ? "is-selected" : undefined}>
                    <td data-label="Mã phiếu" className="t-code">{t.code}</td>
                    <td data-label="Cửa hàng nhận">{t.storeName}</td>
                    <td data-label="Đơn liên quan" className="t-code">{t.orderCode}</td>
                    <td data-label="Số món" className="num">{total(t)}</td>
                    <td data-label="Tạo lúc">{shortDateTime(t.createdAt)}</td>
                    <td data-label="Trạng thái"><Tag tone={st.tone}>{st.label}</Tag></td>
                    <td data-label="Thao tác">
                      <Link
                        className={`btn ${t.status === "created" ? "btn-secondary" : "btn-ghost"} btn-sm`}
                        to={`/kho/phieu-chuyen/${t.code}`}
                        aria-current={open ? "page" : undefined}
                        aria-label={`${t.status === "created" ? "Mở" : "Xem"} phiếu ${t.code}`}
                      >
                        {open ? "Đang mở" : t.status === "created" ? "Mở" : "Xem"}
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      {code && <TransferDetail key={code} code={code} />}
    </>
  );
}

function TransferDetail({ code }: { code: string }) {
  const qc = useQueryClient();
  const key = ["wh-transfer", code];
  const q = useQuery({ queryKey: key, queryFn: () => warehouseApi.transfer(code) });
  const [sent, setSent] = useState(false);
  const headRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    headRef.current?.scrollIntoView({ block: "start" });
  }, []);

  const refresh = () => {
    void qc.invalidateQueries({ queryKey: ["wh-transfers"] });
    void qc.invalidateQueries({ queryKey: ["nav-counts"] });
  };

  const send = useMutation({
    mutationFn: () => warehouseApi.transferSend(code),
    onSuccess: (t) => {
      qc.setQueryData(key, t);
      setSent(true);
    },
    onSettled: refresh,
  });

  async function onScan(sku: string): Promise<ScanResult> {
    try {
      const t = await warehouseApi.transferScan(code, sku);
      qc.setQueryData(key, t);
      void qc.invalidateQueries({ queryKey: ["wh-transfers"] });
      const l = t.lines.find((x) => x.sku === sku.trim().toUpperCase());
      return { tone: "ok", text: l ? `Đã quét ${l.sku} · ${l.name} (${l.scannedOut}/${l.qty})` : `Đã quét ${sku}` };
    } catch (e) {
      // E15: nói rõ mã cần quét khi quét nhầm sản phẩm.
      if (e instanceof ApiError && e.code === "WRONG_ITEM" && q.data) {
        const need = q.data.lines.filter((l) => l.scannedOut < l.qty).map((l) => `${l.sku} (${l.colorName} · ${l.size})`);
        if (e.message === "Sản phẩm không thuộc phiếu này." && need.length) return { tone: "error", text: `${e.message} Cần ${need.join(", ")}.` };
      }
      if (e instanceof ApiError && e.code === "INVALID_STATE") void qc.invalidateQueries({ queryKey: key });
      return { tone: "error", text: errorMessage(e) };
    }
  }

  return (
    <section className="section panel stack" id="chi-tiet" aria-labelledby="h-pc" aria-busy={q.isPending || undefined}>
      {q.isPending ? (
        <>
          <h2 className="t-h2" id="h-pc" ref={headRef}>
            Phiếu <span className="t-code">{code}</span>
          </h2>
          <PageLoading />
        </>
      ) : q.isError ? (
        <>
          <h2 className="visually-hidden" id="h-pc" ref={headRef}>Phiếu {code}</h2>
          <LoadError error={q.error} onRetry={() => void q.refetch()} />
        </>
      ) : (
        <Detail t={q.data} headRef={headRef} sent={sent} onScan={onScan} send={send} />
      )}
    </section>
  );
}

function Detail({
  t,
  headRef,
  sent,
  onScan,
  send,
}: {
  t: Transfer;
  headRef: RefObject<HTMLHeadingElement>;
  sent: boolean;
  onScan: (sku: string) => Promise<ScanResult>;
  send: { mutate: () => void; isPending: boolean; error: unknown };
}) {
  const st = STATUS[t.status];
  const all = total(t);
  const done = scannedOut(t);
  const editable = t.status === "created";
  const ready = editable && done >= all; // AC-11: chỉ gửi khi quét đủ mọi dòng

  return (
    <>
      <div className="between">
        <h2 className="t-h2" id="h-pc" ref={headRef}>
          Phiếu <span className="t-code">{t.code}</span>
        </h2>
        <Tag tone={st.tone}>{st.label}</Tag>
      </div>

      {sent && (
        <Alert tone="success" title={`Phiếu ${t.code} đã chuyển sang "Đang chuyển".`}>
          {t.storeName} sẽ quét nhận khi hàng đến.
        </Alert>
      )}

      <dl className="kv">
        <dt>Cửa hàng nhận</dt>
        <dd>{t.storeName}</dd>
        <dt>Đơn liên quan</dt>
        <dd className="t-code">{t.orderCode}</dd>
        <dt>Tạo lúc</dt>
        <dd>{shortDateTime(t.createdAt)}</dd>
        {t.sentAt && (
          <>
            <dt>Gửi lúc</dt>
            <dd>{shortDateTime(t.sentAt)}</dd>
          </>
        )}
        {t.receivedAt && (
          <>
            <dt>Cửa hàng nhận lúc</dt>
            <dd>{shortDateTime(t.receivedAt)}</dd>
          </>
        )}
      </dl>

      {editable && <ScanBox label="Quét mã sản phẩm" placeholder="Quét hoặc gõ mã hàng, Enter" onScan={onScan} disabled={send.isPending} />}

      {editable && (
        <div className="stack-sm">
          <div className="between">
            <span className="t-strong" id="pc-progress">Đã quét {done}/{all}</span>
          </div>
          <div className="progress" aria-hidden="true">
            <span style={{ width: `${all ? Math.round((done / all) * 100) : 0}%` }} />
          </div>
        </div>
      )}

      <div className="table-wrap">
        <table className="table table-stack">
          <thead>
            <tr>
              <th scope="col">Vị trí kệ</th>
              <th scope="col">Mã hàng</th>
              <th scope="col">Tên</th>
              <th scope="col">Màu</th>
              <th scope="col">Size</th>
              <th scope="col" className="num">SL</th>
              <th scope="col" className="num">Đã quét</th>
            </tr>
          </thead>
          <tbody>
            {t.lines.map((l) => {
              const full = l.scannedOut >= l.qty;
              return (
                <tr key={l.sku} className={full ? "is-scanned" : undefined}>
                  <td data-label="Vị trí kệ" className="t-strong">{l.shelf ?? "-"}</td>
                  <td data-label="Mã hàng" className="t-code">{l.sku}</td>
                  <td data-label="Tên">{l.name}</td>
                  <td data-label="Màu">{l.colorName}</td>
                  <td data-label="Size">{l.size}</td>
                  <td data-label="SL" className="num">{l.qty}</td>
                  <td data-label="Đã quét" className={full ? "num t-success" : "num"}>{Math.min(l.scannedOut, l.qty)}/{l.qty}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {editable ? (
        <div className="stack-sm">
          <InlineError error={send.error} />
          <div>
            <Button variant="primary" size="md" disabled={!ready} loading={send.isPending} aria-describedby="why-pc" onClick={() => send.mutate()}>
              Đã gửi
            </Button>
          </div>
          <p className="hint" id="why-pc">
            {ready
              ? 'Bấm "Đã gửi" khi giao hàng cho xe. Phiếu sẽ chuyển sang "Đang chuyển" và cửa hàng thấy phiếu đang đến.'
              : 'Quét đủ mọi dòng của phiếu để bấm "Đã gửi". Phiếu sẽ chuyển sang "Đang chuyển" và cửa hàng thấy phiếu đang đến.'}
          </p>
        </div>
      ) : (
        !sent && (
          <p className="hint">
            {t.status === "in_transit"
              ? "Phiếu đã gửi, chỉ xem. Cửa hàng xác nhận \"Đã nhận\" khi hàng đến."
              : "Cửa hàng đã nhận đủ hàng của phiếu này."}
          </p>
        )
      )}
    </>
  );
}
