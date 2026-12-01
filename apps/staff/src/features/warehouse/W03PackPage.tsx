// W03 Đóng gói + in nhãn (QT-01 bước 23, 22a, E16).
import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Alert, Button, Field, Input, Tag, formatVnd } from "@fa/ui";
import { ALTERATION_LABEL, PAYMENT_LABEL, packBlockers, warehouseApi, type PackResult, type StaffOrder } from "@/api";
import { InlineError, LoadError, PageLoading, fieldErrors, useTitle } from "@/app/feedback";
import { useStaff } from "@/app/session";
import { StatusTag, activeLines, itemCount, parseKg, scannedCount } from "./w01-shared";
import { WaybillLabel, codAmount } from "./w03-label";

export default function W03PackPage() {
  const { code = "" } = useParams();
  useTitle(`Đóng gói ${code}`);
  const q = useQuery({ queryKey: ["wh-order", code], queryFn: () => warehouseApi.order(code) });

  return (
    <>
      <Link className="link t-caption" to={`/kho/don/${code}`}>&larr; Phiếu nhặt</Link>
      {q.isPending ? (
        <PageLoading label="Đang tải đơn" />
      ) : q.isError ? (
        <LoadError error={q.error} onRetry={() => void q.refetch()} />
      ) : (
        <Pack order={q.data} />
      )}
    </>
  );
}

function Pack({ order: o }: { order: StaffOrder }) {
  const { user } = useStaff();
  const qc = useQueryClient();
  const [kg, setKg] = useState("");
  const [kgError, setKgError] = useState<string | null>(null);
  const [retried, setRetried] = useState(false);

  const onResult = (r: PackResult) => {
    qc.setQueryData(["wh-order", r.order.code], r.order);
    void qc.invalidateQueries({ queryKey: ["wh-orders"] });
    void qc.invalidateQueries({ queryKey: ["nav-counts"] });
  };
  const pack = useMutation({
    mutationFn: (w: number) => warehouseApi.pack(o.code, w),
    onSuccess: onResult,
    onError: (e) => setKgError(fieldErrors(e).weightKg ?? null),
  });
  const retry = useMutation({
    mutationFn: () => warehouseApi.retryWaybill(o.code),
    onSuccess: (r) => {
      setRetried(true);
      onResult(r);
    },
  });

  function submit() {
    const w = parseKg(kg);
    if (!kg.trim()) return setKgError("Nhập cân nặng kiện, ví dụ 0,6.");
    if (!(w >= 0.1 && w <= 30)) return setKgError("Nhập cân nặng từ 0,1 đến 30 kg.");
    setKgError(null);
    pack.mutate(w);
  }

  const total = itemCount(o);
  const blockers = packBlockers(o);
  const canPack = o.status === "picking" && o.claimedBy?.id === user?.id;

  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="t-h1">Đóng gói <span className="t-code">{o.code}</span></h1>
          <p className="t-caption">Đã quét {scannedCount(o) === total ? "đủ " : ""}{scannedCount(o)}/{total} sản phẩm · Đơn vị vận chuyển: GHN</p>
        </div>
        <StatusTag status={o.status} />
      </div>

      <div className="layout-2col">
        <Summary o={o} />

        <div className="panel stack">
          <h2 className="panel__title">Đóng gói</h2>

          {canPack && blockers.length > 0 && (
            <>
              <Alert tone="warning">Chưa đóng gói được: {blockers.join(" và ")}.</Alert>
              <Link className="btn btn-secondary btn-md" to={`/kho/don/${o.code}`}>Về phiếu nhặt</Link>
            </>
          )}

          {canPack && blockers.length === 0 && (
            <form
              className="stack"
              noValidate
              onSubmit={(e) => {
                e.preventDefault();
                submit();
              }}
            >
              <Field label="Cân nặng kiện (kg)" required hint="Cân cả hộp. Ví dụ 0,6." error={kgError}>
                {({ id, describedBy, invalid }) => (
                  <Input
                    id={id}
                    aria-describedby={describedBy}
                    invalid={invalid}
                    type="text"
                    inputMode="decimal"
                    autoComplete="off"
                    value={kg}
                    autoFocus
                    disabled={pack.isPending}
                    onChange={(e) => setKg(e.target.value)}
                  />
                )}
              </Field>
              <Button type="submit" block loading={pack.isPending}>Đã đóng gói</Button>
              <p className="hint" role="status">
                {pack.isPending ? "Đang tạo vận đơn với GHN..." : 'Bấm để tạo vận đơn GHN. Đơn chuyển sang "Đã đóng gói".'}
              </p>
              {pack.isError && !kgError && <InlineError error={pack.error} />}
            </form>
          )}

          {o.status === "packed" && !o.waybill && (
            // E16: không tạo được vận đơn, đơn vẫn "Đã đóng gói", kiện để riêng.
            <>
              <div className="alert alert-danger" role="alert">
                <span>
                  <b>{o.waybillError ?? "Không tạo được vận đơn, thử lại sau."}</b> Đơn vẫn ở "Đã đóng gói". Kiện để riêng, chưa bàn giao.
                  {retried && !retry.isPending && " Lần thử lại vừa rồi cũng chưa được."}
                </span>
              </div>
              <div className="between">
                <Tag>Đã đóng gói</Tag>
                <Button variant="secondary" size="md" loading={retry.isPending} onClick={() => retry.mutate()}>Thử lại</Button>
              </div>
              {retry.isError && <InlineError error={retry.error} />}
            </>
          )}

          {o.waybill && (o.status === "packed" || o.status === "handed_to_carrier") && (
            <>
              <Alert tone="success">
                Đã tạo vận đơn <b className="t-code">{o.waybill}</b>.{" "}
                {o.status === "packed" ? "Dán nhãn lên kiện rồi đưa sang khu bàn giao." : "Kiện đã bàn giao đơn vị vận chuyển."}
              </Alert>
              <WaybillLabel order={o} />
              <div className="row">
                <Button size="md" onClick={() => window.print()}>In nhãn</Button>
                {o.status === "packed" && <Link className="btn btn-secondary btn-md" to="/kho/ban-giao">Bàn giao vận chuyển</Link>}
                <Link className="btn btn-ghost btn-md" to="/kho/don-can-nhat">Về Đơn cần nhặt</Link>
              </div>
            </>
          )}

          {!canPack && o.status === "picking" && (
            <Alert tone="info">Đơn đang do {o.claimedBy?.name ?? "người khác"} nhặt. Chỉ người nhận đơn mới đóng gói được.</Alert>
          )}
          {!["picking", "packed", "handed_to_carrier"].includes(o.status) && (
            <Alert tone="info">Đơn không ở bước đóng gói. Xem trạng thái ở phiếu nhặt.</Alert>
          )}
        </div>
      </div>
    </>
  );
}

function Summary({ o }: { o: StaffOrder }) {
  return (
    <div className="panel">
      <h2 className="panel__title">Tóm tắt đơn</h2>
      <dl className="kv">
        <dt>Người nhận</dt><dd>{o.customer.name} · {o.customer.phone}</dd>
        <dt>Địa chỉ</dt><dd>{o.address ?? "-"}</dd>
        <dt>Thanh toán</dt><dd>{PAYMENT_LABEL[o.paymentMethod]} · {o.paid ? "đã thanh toán" : "chưa thanh toán"}</dd>
        <dt>Thu hộ (COD)</dt><dd>{formatVnd(codAmount(o))}</dd>
        <dt>Sửa lai</dt>
        <dd>
          {o.alterations.length
            ? o.alterations.map((a) => `${a.productName} · dài ${a.lengthCm} cm · ${ALTERATION_LABEL[a.status]}`).join("; ")
            : "Không"}
        </dd>
      </dl>
      <hr className="divider" />
      <div className="table-wrap">
        <table className="table table-stack">
          <thead><tr><th>Mã hàng</th><th>Tên</th><th>Màu / Size</th><th className="num">SL</th></tr></thead>
          <tbody>
            {activeLines(o).map((l) => (
              <tr key={l.id} className={l.scanned >= l.qty ? "is-scanned" : undefined}>
                <td data-label="Mã hàng" className="t-code">{l.sku}</td>
                <td data-label="Tên">{l.name}</td>
                <td data-label="Màu / Size">{l.colorName} / {l.size}</td>
                <td data-label="SL" className="num">{l.qty}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

