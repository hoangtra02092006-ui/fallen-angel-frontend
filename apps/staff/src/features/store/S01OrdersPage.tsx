// S01 Đơn nhận tại cửa hàng - QT-01 bước 26, 29 · BR-07 (giữ 14 ngày) · BR-20 (chỉ đơn của cửa hàng mình, server lọc).
import { Link, useSearchParams } from "react-router-dom";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { EmptyState, SkeletonText, Tabs, Tag } from "@fa/ui";
import { storeApi, type StaffOrder, type StoreTab } from "@/api";
import { useStaff } from "@/app/session";
import { LoadError, PageHead, useTitle } from "@/app/feedback";
import { AlterationTag, HoldUntil, OrderStatusTag, formatDateTime, itemCount, maskPhone, waitingQty } from "./shared";

const TABS: Array<{ id: StoreTab; label: string; caption: string; empty: string }> = [
  { id: "new", label: "Mới", caption: 'Đơn "Đã xác nhận", chưa bắt đầu chuẩn bị. Mới nhất ở trên.', empty: "Không có đơn mới" },
  { id: "preparing", label: "Đang chuẩn bị", caption: "Đơn đang nhặt hàng, chờ hàng chuyển kho hoặc sửa lai.", empty: "Không có đơn đang chuẩn bị" },
  { id: "ready", label: "Sẵn sàng", caption: "Đã báo khách, đang giữ hàng 14 ngày (BR-07). Hạn gần nhất ở trên.", empty: "Không có đơn sẵn sàng" },
  { id: "picked_up", label: "Đã nhận", caption: "Đơn khách đã nhận. Mới nhất ở trên.", empty: "Chưa có đơn khách đã nhận" },
];
const isTab = (v: string | null): v is StoreTab => TABS.some((t) => t.id === v);

function sortItems(tab: StoreTab, items: StaffOrder[]) {
  const by = (f: (o: StaffOrder) => string, dir: 1 | -1) => [...items].sort((a, b) => dir * f(a).localeCompare(f(b)));
  if (tab === "ready") return by((o) => o.holdUntil ?? "", 1);
  if (tab === "picked_up") return by((o) => o.pickedUpAt ?? "", -1);
  return by((o) => o.createdAt, -1);
}

export default function S01OrdersPage() {
  useTitle("Đơn nhận tại cửa hàng");
  const { user } = useStaff();
  const storeLabel = user?.locationLabel ?? "cửa hàng";
  const [params, setParams] = useSearchParams();
  const raw = params.get("tab");
  const tab: StoreTab = isTab(raw) ? raw : "new";
  const meta = TABS.find((t) => t.id === tab)!;

  const q = useQuery({ queryKey: ["st-orders", tab], queryFn: () => storeApi.orders(tab), placeholderData: keepPreviousData });
  const counts = q.data?.counts;
  const items = q.data && !q.isPlaceholderData ? sortItems(tab, q.data.items) : null;

  return (
    <>
      <PageHead
        title="Đơn nhận tại cửa hàng"
        caption={`Đơn khách chọn nhận tại ${storeLabel}. Danh sách tự cập nhật khi có đơn mới.`}
        actions={<Link className="btn btn-secondary btn-md" to="/cua-hang/giao-don">Giao đơn cho khách</Link>}
      />
      <Tabs
        label="Trạng thái đơn"
        tabs={TABS.map((t) => ({ id: t.id, label: t.label, count: counts?.[t.id] }))}
        value={tab}
        onChange={(id) => setParams(id === "new" ? {} : { tab: id })}
      />
      <div className="toolbar section-title">
        <span className="t-caption">{meta.caption}</span>
      </div>

      {q.isError && !q.isFetching ? (
        <LoadError error={q.error} onRetry={() => void q.refetch()} />
      ) : !items ? (
        <div className="panel" aria-busy="true" aria-label="Đang tải danh sách đơn">
          <SkeletonText width={80} />
          <SkeletonText width={60} />
          <SkeletonText width={80} />
          <SkeletonText width={40} />
        </div>
      ) : items.length === 0 ? (
        <EmptyState
          icon={<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden="true"><rect x="8" y="12" width="32" height="28" /><path d="M8 20h32M18 12V8h12v4" /></svg>}
          title={meta.empty}
          text={tab === "new" ? `Đơn nhận tại ${storeLabel} sẽ hiện ở đây ngay khi được xác nhận.` : undefined}
        />
      ) : tab === "picked_up" ? (
        <PickedUpTable items={items} />
      ) : (
        <OrdersTable items={items} isNew={tab === "new"} />
      )}

      <p className="t-caption section-title">
        Chỉ hiện đơn của {storeLabel} (BR-20). Hàng cửa hàng đã được giữ cho đơn ngay khi đơn xác nhận; món thiếu sẽ được kho chuyển sang.
      </p>
    </>
  );
}

function OrdersTable({ items, isNew }: { items: StaffOrder[]; isNew: boolean }) {
  return (
    <div className="table-wrap">
      <table className="table table-stack">
        <thead>
          <tr>
            <th scope="col">Mã đơn</th>
            <th scope="col">Khách</th>
            <th scope="col">SĐT</th>
            <th scope="col" className="num">Số món</th>
            <th scope="col">Hàng chuyển kho</th>
            <th scope="col">Sửa lai</th>
            <th scope="col">Trạng thái</th>
            <th scope="col">Hạn giữ</th>
            <th scope="col"><span className="visually-hidden">Thao tác</span></th>
          </tr>
        </thead>
        <tbody>
          {items.map((o) => {
            const waiting = waitingQty(o);
            const alt = o.alterations[0];
            return (
              <tr key={o.code}>
                <td data-label="Mã đơn"><span className="t-code">{o.code}</span></td>
                <td data-label="Khách">{o.customer.name}</td>
                <td data-label="SĐT">{maskPhone(o.customer.phone)}</td>
                <td data-label="Số món" className="num">{itemCount(o)}</td>
                <td data-label="Hàng chuyển kho">
                  {waiting > 0 ? <Tag tone="warning">Chờ chuyển {waiting} món</Tag> : <Tag tone="success">Đủ hàng</Tag>}
                </td>
                <td data-label="Sửa lai">{alt ? <AlterationTag a={alt} isNew={isNew} /> : <span className="t-secondary">-</span>}</td>
                <td data-label="Trạng thái"><OrderStatusTag status={o.status} /></td>
                <td data-label="Hạn giữ"><HoldUntil iso={o.holdUntil} /></td>
                <td data-label="Thao tác">
                  <Link className="btn btn-secondary btn-sm" to={`/cua-hang/don/${o.code}`} aria-label={`Mở đơn ${o.code}`}>Mở</Link>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function PickedUpTable({ items }: { items: StaffOrder[] }) {
  return (
    <div className="table-wrap">
      <table className="table table-stack">
        <thead>
          <tr>
            <th scope="col">Mã đơn</th>
            <th scope="col">Khách</th>
            <th scope="col">SĐT</th>
            <th scope="col" className="num">Số món</th>
            <th scope="col">Trạng thái</th>
            <th scope="col">Nhận lúc</th>
            <th scope="col"><span className="visually-hidden">Thao tác</span></th>
          </tr>
        </thead>
        <tbody>
          {items.map((o) => (
            <tr key={o.code}>
              <td data-label="Mã đơn"><span className="t-code">{o.code}</span></td>
              <td data-label="Khách">{o.customer.name}</td>
              <td data-label="SĐT">{maskPhone(o.customer.phone)}</td>
              <td data-label="Số món" className="num">{itemCount(o)}</td>
              <td data-label="Trạng thái"><OrderStatusTag status={o.status} /></td>
              <td data-label="Nhận lúc">{o.pickedUpAt ? formatDateTime(o.pickedUpAt) : "-"}</td>
              <td data-label="Thao tác">
                <Link className="btn btn-ghost btn-sm" to={`/cua-hang/don/${o.code}`} aria-label={`Xem đơn ${o.code}`}>Xem</Link>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
