import { useEffect, useState } from "react";
import { Link, Navigate, Outlet, useLocation, useNavigate } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { authApi, subscribeChanges, type NavCounts, type Role } from "@/api";
import { HOME_BY_ROLE, useSetStaff, useStaff } from "./session";
import { PageLoading } from "./feedback";

/** match: tiền tố đường dẫn của trang chi tiết thuộc mục này (tô mục cha như thiết kế W02). */
type NavItem = { to: string; label: string; count?: keyof NavCounts; match?: string[] };

/** Menu theo vai trò (docs/06-design/screens/README.md). */
const NAV: Record<Role, { label: string; items: NavItem[] }> = {
  warehouse_staff: {
    label: "Menu nhân viên kho",
    items: [
      { to: "/kho/don-can-nhat", label: "Đơn cần nhặt", count: "warehouseToPick", match: ["/kho/don/"] },
      { to: "/kho/ban-giao", label: "Bàn giao vận chuyển" },
      { to: "/kho/phieu-chuyen", label: "Phiếu chuyển cửa hàng", count: "transfersToSend" },
      { to: "/kho/hang-hoan", label: "Nhận hàng hoàn về" },
    ],
  },
  store_staff: {
    label: "Menu nhân viên cửa hàng",
    items: [
      { to: "/cua-hang/don", label: "Đơn nhận tại cửa hàng", count: "storeNew" },
      { to: "/cua-hang/giao-don", label: "Giao đơn cho khách" },
      { to: "/cua-hang/nhan-hang-chuyen", label: "Nhận hàng chuyển kho", count: "transfersIncoming" },
    ],
  },
  manager: {
    label: "Menu quản lý",
    items: [{ to: "/quan-ly/don-can-xu-ly", label: "Đơn cần xử lý", count: "issues" }],
  },
};

/** Khung nhân viên: thanh trên cùng (điểm làm việc · tên), menu theo vai trò, chỉ báo tự cập nhật. */
export function StaffLayout() {
  const { user, loading } = useStaff();
  const loc = useLocation();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const setStaff = useSetStaff();
  const [online, setOnline] = useState(navigator.onLine);

  // Giả lập SSE: tab khác ghi dữ liệu → làm mới; mất mạng → chỉ báo đỏ.
  useEffect(() => subscribeChanges(() => qc.invalidateQueries()), [qc]);
  useEffect(() => {
    const up = () => setOnline(true);
    const down = () => setOnline(false);
    window.addEventListener("online", up);
    window.addEventListener("offline", down);
    return () => {
      window.removeEventListener("online", up);
      window.removeEventListener("offline", down);
    };
  }, []);

  const counts = useQuery({ queryKey: ["nav-counts"], queryFn: authApi.navCounts, enabled: !!user, refetchInterval: 15_000 });

  if (loading) return <PageLoading />;
  if (!user) return <Navigate to="/dang-nhap" replace state={{ from: loc.pathname + loc.search }} />;

  const nav = NAV[user.role];
  async function logout() {
    await authApi.logout();
    setStaff(null);
    navigate("/dang-nhap", { replace: true });
  }

  return (
    <div className="staff-shell">
      <a href="#noi-dung" className="skip-link">Bỏ qua tới nội dung chính</a>
      <header className="staff-top">
        <Link className="logo" to={HOME_BY_ROLE[user.role].path}>FALLEN ANGEL</Link>
        <span className="staff-top__ctx">
          {user.locationLabel} · <b>{user.fullName}</b>
        </span>
        <div className="staff-top__right">
          <span className={`live${online ? "" : " is-off"}`} role="status">
            <span className="dot" aria-hidden="true" />
            {online ? "Tự cập nhật" : "Mất kết nối"}
          </span>
          <button type="button" className="staff-logout" onClick={() => void logout()}>Đăng xuất</button>
        </div>
      </header>
      <div className="staff-body">
        <nav className="staff-nav" aria-label={nav.label}>
          {nav.items.map((it) => {
            const n = it.count ? counts.data?.[it.count] : undefined;
            const active = loc.pathname === it.to || loc.pathname.startsWith(it.to + "/") || !!it.match?.some((p) => loc.pathname.startsWith(p));
            return (
              <Link key={it.to} to={it.to} className={active ? "is-active" : undefined} aria-current={active ? "page" : undefined}>
                {it.label}
                {!!n && <span className="count" aria-label={`${n} việc`}>{n}</span>}
              </Link>
            );
          })}
        </nav>
        <main id="noi-dung" className="staff-main" tabIndex={-1}>
          <Outlet />
        </main>
      </div>
    </div>
  );
}

/** Chặn route theo vai trò; sai vai trò → N01. Máy chủ vẫn kiểm lại (E1). */
export function RequireRole({ roles }: { roles: Role[] }) {
  const { user } = useStaff();
  if (user && !roles.includes(user.role)) return <Navigate to="/khong-co-quyen" replace />;
  return <Outlet />;
}

export function HomeRedirect() {
  const { user, loading } = useStaff();
  if (loading) return <PageLoading />;
  return <Navigate to={user ? HOME_BY_ROLE[user.role].path : "/dang-nhap"} replace />;
}
