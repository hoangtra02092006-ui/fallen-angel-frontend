// Phiếu sửa lai trên phiếu nhặt (bước 22a). Hai nút tối giản Bắt đầu sửa / Đã sửa xong: quyết định kiến trúc,
// thay cho màn hình phiếu sửa riêng (mục E làm sau).
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Button, Tag, formatDate } from "@fa/ui";
import { ALTERATION_LABEL, alterationApi, type AlterationTicket } from "@/api";
import { InlineError } from "@/app/feedback";

const TONE = { waiting: "warning", in_progress: "warning", done: "success", delivered: "neutral" } as const;

export function AlterationPanel({ ticket, sku, editable }: { ticket: AlterationTicket; sku: string | null; editable: boolean }) {
  const qc = useQueryClient();
  const m = useMutation({
    mutationFn: (to: "start" | "done") => (to === "start" ? alterationApi.start(ticket.id) : alterationApi.done(ticket.id)),
    onSuccess: (o) => {
      qc.setQueryData(["wh-order", o.code], o);
      void qc.invalidateQueries({ queryKey: ["wh-orders"] });
      void qc.invalidateQueries({ queryKey: ["nav-counts"] });
    },
  });
  const titleId = `alt-${ticket.id}`;
  const canAct = editable && ticket.location === "KHO";

  return (
    <section className="panel-surface stack-sm" aria-labelledby={titleId}>
      <div className="between">
        <h3 className="panel__title" id={titleId}>Phiếu sửa lai</h3>
        <Tag tone={TONE[ticket.status]}>{ALTERATION_LABEL[ticket.status]}</Tag>
      </div>
      <dl className="kv">
        <dt>Sản phẩm</dt>
        <dd>
          {ticket.productName} · {ticket.colorName} · {ticket.size}
          {sku && <> (<span className="t-code">{sku}</span>)</>}
        </dd>
        <dt>Số đo</dt>
        <dd>Dài {ticket.lengthCm} cm</dd>
        <dt>Hạn xong</dt>
        <dd>{formatDate(ticket.dueAt)}</dd>
      </dl>
      <p className="t-caption">Quét quần rồi chuyển đi sửa theo phiếu; phiếu chuyển "Xong" thì mới đóng gói được.</p>
      {canAct && ticket.status === "waiting" && (
        <div className="row-sm">
          <Button variant="secondary" size="md" loading={m.isPending} onClick={() => m.mutate("start")}>Bắt đầu sửa</Button>
        </div>
      )}
      {canAct && ticket.status === "in_progress" && (
        <div className="row-sm">
          <Button variant="secondary" size="md" loading={m.isPending} onClick={() => m.mutate("done")}>Đã sửa xong</Button>
        </div>
      )}
      {m.isError && <InlineError error={m.error} />}
    </section>
  );
}
