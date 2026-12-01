// S02 Chi tiết đơn + chuẩn bị - QT-01 bước 26-30 · AC-12 (chỉ "Sẵn sàng" khi đủ hàng + sửa lai Xong) · BR-07 · BR-20/AC-14 (server chặn đơn cửa hàng khác).
import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Alert, Breadcrumb, Button, Modal, SkeletonText, Tag, Timeline, formatDate, formatVnd } from "@fa/ui";
import {
  ALTERATION_LABEL,
  ORDER_STATUS_LABEL,
  PAYMENT_LABEL,
  alterationApi,
  readyBlockers,
  storeApi,
  type AlterationTicket,
  type StaffOrder,
  type Transfer,
  type TransferStatus,
} from "@/api";
import { useStaff } from "@/app/session";
import { InlineError, LoadError, useTitle } from "@/app/feedback";
import { AlterationTag, HoldUntil, OrderStatusTag, activeLines, formatDateTime, itemCount, lineName, maskPhone } from "./shared";

const HOLD_DAYS = 14; // BR-07, chỉ để hiện hạn dự kiến trong hộp xác nhận; server tự tính.
const TRANSFER_LABEL: Record<TransferStatus, string> = { created: "Kho chưa gửi", in_transit: "Đang chuyển", received: "Đã nhận" };

export default function S02OrderPage() {
  const { code = "" } = useParams();
  useTitle(`Đơn ${code}`);
  const q = useQuery({ queryKey: ["st-order", code], queryFn: () => storeApi.order(code) });

  return (
    <>
      <Breadcrumb items={[{ label: "Đơn nhận tại cửa hàng", render: <Link to="/cua-hang/don">Đơn nhận tại cửa hàng</Link> }, { label: code }]} />
      {q.isPending ? (
        <div className="panel section-title" aria-busy="true" aria-label="Đang tải đơn">
          <SkeletonText width={40} />
          <SkeletonText width={80} />
          <SkeletonText width={60} />
        </div>
      ) : q.isError ? (
        <LoadError error={q.error} onRetry={() => void q.refetch()} />
      ) : (
        <OrderView order={q.data} />
      )}
    </>
  );
}

function OrderView({ order: o }: { order: StaffOrder }) {
  const qc = useQueryClient();
  const { user } = useStaff();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [justReady, setJustReady] = useState(false);

  const hasTransfer = o.lines.some((l) => l.transferCode);
  const transfers = useQuery({ queryKey: ["st-transfers"], queryFn: storeApi.transfers, enabled: hasTransfer });
  const transferOf = (c: string | null): Transfer | undefined => transfers.data?.find((t) => t.code === c);

  const apply = (next: StaffOrder) => {
    qc.setQueryData(["st-order", o.code], next);
    void qc.invalidateQueries({ queryKey: ["st-orders"] });
    void qc.invalidateQueries({ queryKey: ["nav-counts"] });
  };
  const start = useMutation({ mutationFn: () => storeApi.start(o.code), onSuccess: apply });
  const ready = useMutation({
    mutationFn: () => storeApi.ready(o.code),
    onSuccess: (next) => {
      apply(next);
      setConfirmOpen(false);
      setJustReady(true);
    },
  });

  const lines = activeLines(o);
  const blockers = o.status === "confirmed" ? ['chưa bấm "Bắt đầu chuẩn bị"', ...readyBlockers(o)] : readyBlockers(o);
  const startedEvt = [...o.history].reverse().find((e) => e.status === "preparing");
  const holdPreview = new Date(Date.now() + HOLD_DAYS * 86_400_000).toISOString();

  return (
    <>
      <div className="page-head">
        <div className="stack-sm">
          <h1 className="t-h1">Đơn <span className="t-code">{o.code}</span></h1>
          <div className="row-sm">
            <OrderStatusTag status={o.status} />
            <span className="t-caption">Đặt lúc {formatDateTime(o.createdAt)} · Nhận tại {o.storeName}</span>
          </div>
        </div>
      </div>

      <div className="layout-2col">
        <div className="stack-lg">
          <section className="panel" aria-labelledby="s02-customer">
            <h2 className="panel__title" id="s02-customer">Khách và thanh toán</h2>
            <dl className="kv">
              <dt>Khách</dt>
              <dd>{o.customer.name} <span className="t-caption">({o.customer.isGuest ? "khách vãng lai" : "thành viên"})</span></dd>
              <dt>SĐT</dt>
              <dd>{maskPhone(o.customer.phone)}</dd>
              <dt>Email</dt>
              <dd>{o.customer.email}</dd>
              <dt>Thanh toán</dt>
              <dd>
                {PAYMENT_LABEL[o.paymentMethod]} ·{" "}
                {o.amountDue > 0 ? <>còn phải thu <b>{formatVnd(o.amountDue)}</b></> : <>đã trả <b>{formatVnd(o.total)}</b></>}
              </dd>
              <dt>Chi tiết</dt>
              <dd>
                Tiền hàng {formatVnd(o.subtotal)}
                {o.pointsDiscount > 0 && <> · dùng điểm -{formatVnd(o.pointsDiscount)}</>}
              </dd>
              {o.pickedUpAt ? (
                <>
                  <dt>Nhận lúc</dt>
                  <dd>{formatDateTime(o.pickedUpAt)}</dd>
                </>
              ) : (
                <>
                  <dt>Hạn giữ</dt>
                  <dd>{o.holdUntil ? <HoldUntil iso={o.holdUntil} /> : <span className="t-secondary">Bắt đầu đếm 14 ngày khi báo "Sẵn sàng" (BR-07)</span>}</dd>
                </>
              )}
            </dl>
          </section>

          <section className="panel" aria-labelledby="s02-lines">
            <h2 className="panel__title" id="s02-lines">Dòng hàng ({itemCount(o)} món)</h2>
            <div className="table-wrap">
              <table className="table table-stack">
                <thead>
                  <tr>
                    <th scope="col">Mã hàng</th>
                    <th scope="col">Tên</th>
                    <th scope="col" className="num">SL</th>
                    <th scope="col">Tình trạng</th>
                  </tr>
                </thead>
                <tbody>
                  {o.lines.map((l) => {
                    const t = transferOf(l.transferCode);
                    const tLabel = t ? TRANSFER_LABEL[t.status] : TRANSFER_LABEL.created;
                    return (
                      <tr key={l.id}>
                        <td data-label="Mã hàng"><span className="t-code">{l.sku}</span></td>
                        <td data-label="Tên">{lineName(l)}</td>
                        <td data-label="SL" className="num">{l.qty}</td>
                        <td data-label="Tình trạng">
                          {l.dropped ? (
                            <Tag>Đã bỏ</Tag>
                          ) : l.availableAtStore ? (
                            <div className="stack-sm">
                              <Tag tone="success">Có tại cửa hàng</Tag>
                              {l.transferCode && <div className="t-caption">Phiếu {l.transferCode} · Đã nhận</div>}
                            </div>
                          ) : (
                            <div className="stack-sm">
                              <Tag tone="warning">Chờ chuyển từ kho</Tag>
                              {l.transferCode && (
                                <div className="t-caption">
                                  Phiếu{" "}
                                  {t ? <Link className="link" to={`/cua-hang/nhan-hang-chuyen/${t.code}`}>{t.code}</Link> : l.transferCode} · {tLabel}
                                </div>
                              )}
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>

          {o.alterations.map((a) => (
            <AlterationPanel key={a.id} order={o} ticket={a} canEdit={a.location === user?.storeCode} onChange={apply} />
          ))}
        </div>

        <aside className="stack-lg">
          <section className="panel stack" aria-labelledby="s02-actions">
            <h2 className="panel__title" id="s02-actions">Thao tác</h2>

            {justReady && o.status === "ready" && (
              <Alert tone="success" title="Đã báo khách.">
                Email mã QR đã gửi tới {o.customer.email}. Giữ hàng tới {o.holdUntil ? formatDate(o.holdUntil) : "-"}.
              </Alert>
            )}

            {(o.status === "confirmed" || o.status === "preparing") && (
              <>
                <Button
                  variant={o.status === "confirmed" ? "primary" : "secondary"}
                  block
                  disabled={o.status !== "confirmed" || start.isPending}
                  loading={start.isPending}
                  onClick={() => start.mutate()}
                >
                  Bắt đầu chuẩn bị
                </Button>
                <p className="t-caption">
                  {o.status === "confirmed"
                    ? 'Chuyển đơn sang "Đang chuẩn bị". Nhặt đủ hàng có sẵn, để vào khu giữ hàng.'
                    : startedEvt
                      ? `Đã bắt đầu lúc ${formatDateTime(startedEvt.at)}${startedEvt.by ? ` bởi ${startedEvt.by}` : ""}.`
                      : "Đã bắt đầu chuẩn bị."}
                </p>
                <InlineError error={start.error} />

                <Button
                  block
                  disabled={blockers.length > 0 || ready.isPending}
                  loading={ready.isPending}
                  aria-describedby={blockers.length ? "s02-ready-reasons" : undefined}
                  onClick={() => {
                    ready.reset();
                    setConfirmOpen(true);
                  }}
                >
                  Sẵn sàng giao khách
                </Button>
                {blockers.length > 0 && (
                  <div className="alert alert-warning" id="s02-ready-reasons">
                    <div className="stack-sm">
                      <strong>Chưa báo sẵn sàng được:</strong>
                      {blockers.map((b) => (
                        <div key={b}>- {b.charAt(0).toUpperCase() + b.slice(1)}.</div>
                      ))}
                    </div>
                  </div>
                )}
              </>
            )}

            {o.status === "ready" && !justReady && (
              <>
                <p className="t-caption">Đơn đang chờ khách tới nhận. Hạn nhận {o.holdUntil ? formatDate(o.holdUntil) : "-"}.</p>
                <Link className="btn btn-secondary btn-md btn-block" to="/cua-hang/giao-don">Giao đơn cho khách</Link>
              </>
            )}
            {o.status === "ready" && justReady && (
              <Link className="btn btn-secondary btn-md btn-block" to="/cua-hang/don?tab=ready">Về danh sách đơn</Link>
            )}
            {o.status === "picked_up" && <p className="t-caption">Khách đã nhận hàng{o.pickedUpAt ? ` lúc ${formatDateTime(o.pickedUpAt)}` : ""}.</p>}
            {!["confirmed", "preparing", "ready", "picked_up"].includes(o.status) && (
              <p className="t-caption">Đơn ở trạng thái "{ORDER_STATUS_LABEL[o.status]}", không có thao tác.</p>
            )}
          </section>

          <section className="panel" aria-labelledby="s02-progress">
            <h2 className="panel__title" id="s02-progress">Tiến trình đơn</h2>
            <OrderTimeline order={o} />
          </section>
        </aside>
      </div>

      <Modal
        open={confirmOpen}
        onClose={() => !ready.isPending && setConfirmOpen(false)}
        title={`Báo đơn ${o.code} sẵn sàng?`}
        footer={
          <>
            <Button loading={ready.isPending} disabled={ready.isPending} onClick={() => ready.mutate()}>Xác nhận sẵn sàng</Button>
            <Button variant="ghost" disabled={ready.isPending} onClick={() => setConfirmOpen(false)}>Quay lại</Button>
          </>
        }
      >
        <div className="stack-sm">
          <p>Đơn sẽ chuyển sang "Sẵn sàng".</p>
          <p>- Khách {o.customer.name} nhận email "Đơn đã sẵn sàng" kèm mã QR nhận hàng.</p>
          <p>- Bắt đầu giữ hàng {HOLD_DAYS} ngày, hạn nhận <b>{formatDate(holdPreview)}</b>. Quá hạn đơn tự hủy.</p>
          <p>Kiểm tra đủ {lines.reduce((s, l) => s + l.qty, 0)} món đã ở khu giữ hàng trước khi xác nhận.</p>
          <InlineError error={ready.error} />
        </div>
      </Modal>
    </>
  );
}

/** Phiếu sửa lai tối giản: Bắt đầu sửa / Đã sửa xong (quyết định kiến trúc 2026-12-01). Server chặn khi quần còn chờ chuyển. */
function AlterationPanel({
  order,
  ticket: a,
  canEdit,
  onChange,
}: {
  order: StaffOrder;
  ticket: AlterationTicket;
  canEdit: boolean;
  onChange: (o: StaffOrder) => void;
}) {
  const line = order.lines.find((l) => l.id === a.lineId);
  const waiting = !!line && !line.availableAtStore;
  const startAlt = useMutation({ mutationFn: () => alterationApi.start(a.id), onSuccess: onChange });
  const doneAlt = useMutation({ mutationFn: () => alterationApi.done(a.id), onSuccess: onChange });
  const open = order.status === "confirmed" || order.status === "preparing";
  const id = `s02-alt-${a.id}`;

  return (
    <section className="panel stack" aria-labelledby={id}>
      <h2 className="panel__title" id={id}>Phiếu sửa lai</h2>
      <dl className="kv">
        <dt>Sản phẩm</dt>
        <dd>{a.productName} · {a.colorName} · {a.size}</dd>
        <dt>Chiều dài</dt>
        <dd>{a.lengthCm} cm</dd>
        <dt>Trạng thái</dt>
        <dd><AlterationTag a={a} /></dd>
      </dl>
      <p className="t-caption">
        Chờ sửa → Đang sửa → Xong.
        {!canEdit && " Phiếu sửa tại kho tổng, cửa hàng chỉ xem."}
      </p>
      {canEdit && open && (a.status === "waiting" || a.status === "in_progress") && (
        <div className="row-sm">
          {a.status === "waiting" ? (
            <Button
              variant="secondary"
              size="md"
              loading={startAlt.isPending}
              disabled={waiting || startAlt.isPending}
              aria-describedby={waiting ? `${id}-reasons` : undefined}
              onClick={() => startAlt.mutate()}
            >
              Bắt đầu sửa
            </Button>
          ) : (
            <Button variant="secondary" size="md" loading={doneAlt.isPending} disabled={doneAlt.isPending} onClick={() => doneAlt.mutate()}>
              Đã sửa xong
            </Button>
          )}
          <span className="t-caption">Hiện tại: {ALTERATION_LABEL[a.status]}</span>
        </div>
      )}
      {canEdit && open && waiting && a.status === "waiting" && (
        <div className="alert alert-warning" id={`${id}-reasons`}>
          <div className="stack-sm">
            <strong>Chưa bắt đầu sửa được:</strong>
            <div>- Quần đang chờ chuyển từ kho{line?.transferCode ? ` (phiếu ${line.transferCode})` : ""}. Nhận hàng ở "Nhận hàng chuyển kho" trước.</div>
          </div>
        </div>
      )}
      <InlineError error={startAlt.error ?? doneAlt.error} />
    </section>
  );
}

/** Tiến trình từ lịch sử đơn (history) + các bước còn lại. */
function OrderTimeline({ order: o }: { order: StaffOrder }) {
  const lastStatusIdx = o.history.map((e) => e.status).lastIndexOf(o.status);
  const steps: Array<{ label: string; time?: string; state: "done" | "current" | "todo" | "cancel" }> = o.history.map((e, i) => {
    const when = [formatDateTime(e.at), e.status ? e.text : null, e.by].filter(Boolean).join(" · ");
    return {
      label: e.status ? ORDER_STATUS_LABEL[e.status] : e.text,
      time: e.status ? when : [formatDateTime(e.at), e.by].filter(Boolean).join(" · "),
      state: e.status === "cancelled" ? "cancel" : i === lastStatusIdx && o.status !== "picked_up" ? "current" : "done",
    };
  });
  const reached = new Set(o.history.map((e) => e.status));
  if (o.status !== "cancelled") {
    if (!reached.has("preparing")) steps.push({ label: "Đang chuẩn bị", state: "todo" });
    if (!reached.has("ready")) steps.push({ label: "Sẵn sàng", time: "Gửi email mã QR, bắt đầu giữ 14 ngày", state: "todo" });
    if (!reached.has("picked_up")) steps.push({ label: "Đã nhận", state: "todo" });
  }
  return <Timeline steps={steps} />;
}
