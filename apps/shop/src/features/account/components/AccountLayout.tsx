import { useState, type ReactNode } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import { Breadcrumb, EmptyState, IconUser } from "@fa/ui";
import { authApi } from "@/api";
import { InlineError, Page, PageLoading } from "@/app/feedback";
import { useRefreshAfterAuth, useSession } from "@/app/session";
import "../account.css";

/** Khung trang tài khoản (T01, T02): lời chào, điểm, menu bên trái từ 960px. Chưa đăng nhập -> mời đăng nhập. */
export function AccountLayout({ title, children }: { title: string; children: ReactNode }) {
  const { customer, isLoading } = useSession();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const refresh = useRefreshAfterAuth();
  const [loggingOut, setLoggingOut] = useState(false);
  const [logoutError, setLogoutError] = useState<unknown>(null);

  const crumbs = [{ label: "Trang chủ", render: <Link to="/">Trang chủ</Link> }, { label: "Tài khoản" }, { label: title }];

  if (isLoading)
    return (
      <Page>
        <Breadcrumb items={crumbs} />
        <PageLoading />
      </Page>
    );

  if (!customer)
    return (
      <Page>
        <Breadcrumb items={crumbs} />
        <EmptyState
          icon={<IconUser />}
          title="Vui lòng đăng nhập"
          text={`Đăng nhập tài khoản thành viên để xem ${title.toLowerCase()}.`}
          action={<Link className="btn btn-primary btn-md" to={`/dang-nhap?next=${encodeURIComponent(pathname)}`}>Đăng nhập</Link>}
        />
      </Page>
    );

  const logout = async () => {
    setLoggingOut(true);
    setLogoutError(null);
    try {
      await authApi.logout();
      refresh(null);
      navigate("/");
    } catch (e) {
      setLogoutError(e);
      setLoggingOut(false);
    }
  };

  return (
    <Page>
      <Breadcrumb items={crumbs} />
      <div className="stack-sm">
        <h1 className="t-h1">Xin chào, {customer.fullName}</h1>
        <p className="t-small t-secondary">Điểm: {customer.pointsAvailable.toLocaleString("vi-VN").replace(/,/g, ".")} điểm khả dụng</p>
      </div>
      {logoutError != null && <div className="mt-4"><InlineError error={logoutError} /></div>}
      <div className="staff-body account-body">
        <nav className="staff-nav account-nav" aria-label="Tài khoản">
          <NavLink to="/tai-khoan/don-hang" className={({ isActive }) => (isActive ? "is-active" : undefined)}>Đơn hàng của tôi</NavLink>
          <NavLink to="/tai-khoan/dia-chi" className={({ isActive }) => (isActive ? "is-active" : undefined)}>Sổ địa chỉ</NavLink>
          <button type="button" onClick={logout} disabled={loggingOut} aria-busy={loggingOut || undefined}>
            {loggingOut ? "Đang đăng xuất..." : "Đăng xuất"}
          </button>
        </nav>
        <div className="staff-main">{children}</div>
      </div>
    </Page>
  );
}
