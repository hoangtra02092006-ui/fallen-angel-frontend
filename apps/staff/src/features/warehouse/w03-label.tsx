// Nhãn vận đơn in được (bước 23). Mã vạch chỉ minh họa, sinh từ mã vận đơn.
import { formatVnd } from "@fa/ui";
import type { StaffOrder } from "@/api";
import { formatKg } from "./w01-shared";
import "./pick.css";

function bars(text: string) {
  const out: Array<{ x: number; w: number }> = [];
  let x = 0;
  for (const ch of text) {
    const c = ch.charCodeAt(0);
    for (let i = 0; i < 3; i++) {
      const w = ((c >> i) % 4) + 1;
      out.push({ x, w });
      x += w + ((c + i) % 3) + 2;
    }
  }
  return { out, width: x };
}

export const codAmount = (o: StaffOrder) => (o.paymentMethod === "cod" ? o.amountDue : 0);

export function WaybillLabel({ order: o }: { order: StaffOrder }) {
  const waybill = o.waybill ?? "";
  const { out, width } = bars(waybill);
  return (
    <div className="panel stack-sm w03-print" aria-label="Xem trước nhãn vận đơn">
      <div className="between">
        <span className="logo">FALLEN ANGEL</span>
        <span className="t-strong">GHN</span>
      </div>
      <hr className="divider" />
      <dl className="kv">
        <dt>Mã vận đơn</dt><dd className="t-code t-strong">{waybill}</dd>
        <dt>Mã đơn</dt><dd className="t-code">{o.code}</dd>
        <dt>Người nhận</dt><dd>{o.customer.name} · {o.customer.phone}</dd>
        <dt>Địa chỉ</dt><dd>{o.address ?? "-"}</dd>
        {o.weightKg != null && (<><dt>Cân nặng</dt><dd>{formatKg(o.weightKg)}</dd></>)}
        <dt>Thu hộ (COD)</dt><dd className={codAmount(o) > 0 ? "t-strong" : undefined}>{formatVnd(codAmount(o))}</dd>
      </dl>
      <svg viewBox={`0 0 ${width} 48`} height="48" width="100%" preserveAspectRatio="none" fill="currentColor" role="img" aria-label={`Mã vạch ${waybill}`}>
        {out.map((b, i) => <rect key={i} x={b.x} width={b.w} height="48" />)}
      </svg>
    </div>
  );
}
