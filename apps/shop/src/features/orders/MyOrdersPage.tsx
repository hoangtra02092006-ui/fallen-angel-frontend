import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { EmptyState, formatDate, formatVnd } from "@fa/ui";
import { orderApi } from "@/api";
import { LoadError, useTitle } from "@/app/feedback";
import { useSession } from "@/app/session";
import { AccountLayout } from "@/features/account/components/AccountLayout";
import { customerStatus, deliveryText, StatusTag } from "./components/order-status";
import "./orders.css";

export default function MyOrdersPage() {
  useTitle("Đơn hàng của tôi");
  return (
    <AccountLayout title="Đơn hàng của tôi">
      <OrderList />
    </AccountLayout>
  );
}

function OrderList() {
  const { customer } = useSession();
  const q = useQuery({ queryKey: ["myOrders"], queryFn: () => orderApi.mine(), enabled: !!customer });
  const orders = q.data ? [...q.data].sort((a, b) => b.createdAt.localeCompare(a.createdAt)) : [];

  return (
    <>
      <div className="page-head">
        <h2 className="t-h2">Đơn hàng của tôi</h2>
        {q.data && <span className="t-caption">{orders.length} đơn</span>}
      </div>

      {q.isLoading ? (
        <div className="table-wrap" aria-busy="true">
          <span className="visually-hidden" role="status">Đang tải danh sách đơn</span>
          <table className="table">
            <thead>
              <tr><th>Mã đơn</th><th>Ngày đặt</th><th>Trạng thái</th><th className="num">Tổng tiền</th></tr>
            </thead>
            <tbody>
              {[0, 1].map((i) => (
                <tr key={i}>
                  <td><div className="skeleton-text w-80" /></td>
                  <td><div className="skeleton-text w-60" /></td>
                  <td><div className="skeleton-text w-60" /></td>
                  <td><div className="skeleton-text w-40" /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : q.error ? (
        <LoadError error={q.error} onRetry={() => q.refetch()} />
      ) : orders.length === 0 ? (
        <div className="panel">
          <EmptyState
            title="Bạn chưa có đơn hàng nào"
            text="Đơn đặt khi đã đăng nhập sẽ hiện ở đây."
            action={<Link className="btn btn-primary btn-md" to="/">Mua sắm</Link>}
          />
        </div>
      ) : (
        <div className="table-wrap">
          <table className="table table-stack">
            <caption className="visually-hidden">Danh sách đơn hàng</caption>
            <thead>
              <tr>
                <th scope="col">Mã đơn</th>
                <th scope="col">Ngày đặt</th>
                <th scope="col">Trạng thái</th>
                <th scope="col">Cách nhận</th>
                <th scope="col" className="num">Tổng tiền</th>
                <th scope="col"><span className="visually-hidden">Xem</span></th>
              </tr>
            </thead>
            <tbody>
              {orders.map((o) => (
                <tr key={o.code}>
                  <td data-label="Mã đơn"><Link className="link" to={`/don-hang/${o.code}`}>{o.code}</Link></td>
                  <td data-label="Ngày đặt">{formatDate(o.createdAt)}</td>
                  <td data-label="Trạng thái"><StatusTag status={customerStatus(o)} /></td>
                  <td data-label="Cách nhận">{deliveryText(o)}</td>
                  <td data-label="Tổng tiền" className="num">{formatVnd(o.summary.grandTotal)}</td>
                  <td data-label="">
                    <Link className="btn btn-secondary btn-sm" to={`/don-hang/${o.code}`} aria-label={`Xem đơn ${o.code}`}>Xem đơn</Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
