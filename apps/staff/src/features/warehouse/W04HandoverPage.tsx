// W04 Bàn giao ĐVVC (QT-01 bước 24, AC-10): quét nhãn từng kiện, xác nhận một lần.
import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Alert, Button, EmptyState, Modal, Tag, formatDate, formatTime } from "@fa/ui";
import { warehouseApi, type StaffOrder } from "@/api";
import { InlineError, LoadError, PageHead, PageLoading, errorMessage, useTitle } from "@/app/feedback";
import { ScanBox, type ScanResult } from "@/components/ScanBox";

const itemCount = (o: StaffOrder) => o.lines.filter((l) => !l.dropped).reduce((s, l) => s + l.qty, 0);
const shortDateTime = (iso: string) => `${formatDate(iso).slice(0, 5)} ${formatTime(iso)}`;

function useOnline() {
  const [online, setOnline] = useState(() => navigator.onLine);
  useEffect(() => {
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    window.addEventListener("online", on);
    window.addEventListener("offline", off);
    return () => {
      window.removeEventListener("online", on);
      window.removeEventListener("offline", off);
    };
  }, []);
  return online;
}

export default function W04HandoverPage() {
  useTitle("Bàn giao vận chuyển");
  const qc = useQueryClient();
  const online = useOnline();
  const queue = useQuery({ queryKey: ["wh-handover"], queryFn: () => warehouseApi.handoverQueue() });
  // Danh sách "Đã quét" chỉ giữ ở màn hình tới khi xác nhận.
  const [scanned, setScanned] = useState<StaffOrder[]>([]);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [done, setDone] = useState<{ at: string; codes: string[] } | null>(null);

  const handover = useMutation({
    mutationFn: (waybills: string[]) => warehouseApi.handover(waybills),
    onSuccess: (list) => {
      setDone({ at: list[0]?.handedOverAt ?? new Date().toISOString(), codes: list.map((o) => o.code) });
      setScanned([]);
      setConfirmOpen(false);
    },
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: ["wh-handover"] });
      void qc.invalidateQueries({ queryKey: ["nav-counts"] });
    },
  });

  async function onScan(raw: string): Promise<ScanResult> {
    const w = raw.trim().toUpperCase();
    if (scanned.some((o) => o.waybill === w)) return { tone: "error", text: `Kiện ${w} đã quét rồi.` };
    try {
      const o = await warehouseApi.checkWaybill(w);
      setScanned((s) => (s.some((x) => x.code === o.code) ? s : [...s, o]));
      setDone(null);
      return { tone: "ok", text: `Đã quét ${o.waybill} · ${o.code}` };
    } catch (e) {
      return { tone: "error", text: errorMessage(e) };
    }
  }

  const n = scanned.length;
  const pending = (queue.data ?? []).filter((o) => !scanned.some((s) => s.code === o.code));

  return (
    <>
      <PageHead title="Bàn giao vận chuyển" caption="Quét nhãn từng kiện khi đưa cho nhân viên GHN, rồi xác nhận một lần." />
      <div className="stack">
        <ScanBox label="Quét nhãn vận đơn" placeholder="Quét hoặc gõ mã vận đơn, Enter" onScan={onScan} disabled={handover.isPending} />

        {done && (
          <Alert tone="success" title={`Đã bàn giao ${done.codes.length} kiện cho GHN lúc ${formatTime(done.at)}.`}>
            {done.codes.join(", ")} chuyển sang "Đã giao ĐVVC". Đã trừ tồn kho tổng và gửi email mã vận đơn cho khách.
          </Alert>
        )}

        <div className="layout-2col">
          <section className="stack-sm" aria-labelledby="h-cho">
            <h2 className="panel__title" id="h-cho">
              Chờ bàn giao {queue.data && <Tag>{pending.length}</Tag>}
            </h2>
            {queue.isPending ? (
              <PageLoading />
            ) : queue.isError ? (
              <LoadError error={queue.error} onRetry={() => void queue.refetch()} />
            ) : queue.data.length === 0 ? (
              <div className="table-wrap">
                <EmptyState
                  icon={
                    <svg viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden="true">
                      <path d="M6 16l18-8 18 8v18l-18 8-18-8z" />
                      <path d="M6 16l18 8 18-8M24 24v18" />
                    </svg>
                  }
                  title="Không có kiện chờ bàn giao"
                  text="Kiện đã đóng gói và có mã vận đơn sẽ hiện ở đây."
                />
              </div>
            ) : pending.length === 0 ? (
              <p className="hint">Đã quét hết kiện chờ bàn giao.</p>
            ) : (
              <div className="table-wrap">
                <table className="table table-stack">
                  <thead>
                    <tr>
                      <th scope="col">Mã vận đơn</th>
                      <th scope="col">Mã đơn</th>
                      <th scope="col" className="num">Số món</th>
                      <th scope="col">Đóng gói lúc</th>
                    </tr>
                  </thead>
                  <tbody>
                    {pending.map((o) => (
                      <tr key={o.code}>
                        <td data-label="Mã vận đơn" className="t-code">{o.waybill}</td>
                        <td data-label="Mã đơn" className="t-code">{o.code}</td>
                        <td data-label="Số món" className="num">{itemCount(o)}</td>
                        <td data-label="Đóng gói lúc">{o.packedAt ? shortDateTime(o.packedAt) : "-"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <section className="stack-sm" aria-labelledby="h-da-quet">
            <h2 className="panel__title" id="h-da-quet">
              Đã quét <Tag tone="success">{n}</Tag>
            </h2>
            {n === 0 ? (
              <p className="hint">Chưa quét kiện nào.</p>
            ) : (
              <div className="table-wrap">
                <table className="table table-stack">
                  <thead>
                    <tr>
                      <th scope="col">Mã vận đơn</th>
                      <th scope="col">Mã đơn</th>
                      <th scope="col"><span className="visually-hidden">Bỏ</span></th>
                    </tr>
                  </thead>
                  <tbody>
                    {scanned.map((o) => (
                      <tr key={o.code} className="is-scanned">
                        <td data-label="Mã vận đơn" className="t-code">{o.waybill}</td>
                        <td data-label="Mã đơn" className="t-code">{o.code}</td>
                        <td data-label="Thao tác">
                          <Button
                            variant="ghost"
                            size="sm"
                            aria-label={`Bỏ kiện ${o.waybill}`}
                            disabled={handover.isPending}
                            onClick={() => setScanned((s) => s.filter((x) => x.code !== o.code))}
                          >
                            Bỏ
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <Button
              variant="primary"
              block
              disabled={n === 0 || !online}
              aria-describedby="why-bg"
              onClick={() => {
                handover.reset();
                setConfirmOpen(true);
              }}
            >
              {n ? `Xác nhận bàn giao ${n} kiện` : "Xác nhận bàn giao"}
            </Button>
            <p className="hint" id="why-bg">
              {!online
                ? "Mất kết nối: tạm khóa xác nhận, các kiện đã quét vẫn giữ nguyên."
                : n === 0
                  ? "Quét ít nhất 1 nhãn để xác nhận."
                  : 'Sau khi xác nhận: đơn sang "Đã giao ĐVVC", trừ tồn kho tổng, khách nhận email kèm mã vận đơn.'}
            </p>
          </section>
        </div>
      </div>

      <Modal
        open={confirmOpen}
        onClose={() => !handover.isPending && setConfirmOpen(false)}
        title={`Bàn giao ${n} kiện cho GHN?`}
        footer={
          <>
            <Button variant="primary" loading={handover.isPending} onClick={() => handover.mutate(scanned.map((o) => o.waybill ?? ""))}>
              Xác nhận bàn giao
            </Button>
            <Button variant="secondary" disabled={handover.isPending} onClick={() => setConfirmOpen(false)}>
              Hủy
            </Button>
          </>
        }
      >
        <div className="stack-sm">
          {/* AC-10: trừ tồn thực kho tổng + email M02 kèm mã vận đơn */}
          <p>Khi xác nhận, hệ thống sẽ:</p>
          <ul className="stack-sm">
            <li>- Chuyển {n} đơn sang "Đã giao ĐVVC".</li>
            <li>- Trừ tồn kho tổng theo số món trong kiện.</li>
            <li>- Gửi email kèm mã vận đơn cho khách.</li>
          </ul>
          <InlineError error={handover.error} />
        </div>
      </Modal>
    </>
  );
}
