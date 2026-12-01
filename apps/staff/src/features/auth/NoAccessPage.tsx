import { Link, useNavigate } from "react-router-dom";
import { Button } from "@fa/ui";
import { HOME_BY_ROLE, useStaff } from "@/app/session";
import { useTitle } from "@/app/feedback";

const LockIcon = () => (
  <svg viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden="true">
    <rect x="12" y="22" width="24" height="18" />
    <path d="M17 22v-6a7 7 0 0114 0v6M24 29v4" />
  </svg>
);
const SearchIcon = () => (
  <svg viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden="true">
    <circle cx="21" cy="21" r="11" />
    <path d="M29 29l9 9" />
  </svg>
);

/** N01: không có quyền (E1, AC-14, AC-15) / không tìm thấy trang / không tìm thấy đơn (E2). */
export function NoAccess({ kind, message }: { kind: "forbidden" | "page" | "order"; message?: string }) {
  const { user } = useStaff();
  const navigate = useNavigate();
  const home = user ? HOME_BY_ROLE[user.role] : null;
  const title =
    kind === "forbidden" ? "Bạn không có quyền thực hiện thao tác này." : kind === "page" ? "Không tìm thấy trang." : (message ?? "Không tìm thấy đơn hàng, vui lòng kiểm tra lại mã.");
  const text =
    kind === "forbidden"
      ? "Trang này dành cho vai trò khác hoặc điểm làm việc khác. Nếu cần quyền, vui lòng liên hệ quản lý."
      : kind === "page"
        ? "Đường dẫn không đúng hoặc trang đã được chuyển."
        : "Kiểm tra lại mã đơn hoặc mã phiếu rồi thử lại.";
  useTitle(kind === "forbidden" ? "Không có quyền" : "Không tìm thấy");
  return (
    <div className="empty">
      {kind === "forbidden" ? <LockIcon /> : <SearchIcon />}
      <h1 className="empty__title">{title}</h1>
      <p className="empty__text">{text}</p>
      <div className="row-sm">
        <Button variant="secondary" size="md" onClick={() => navigate(-1)}>Quay lại</Button>
        {home && <Link className="btn btn-primary btn-md" to={home.path}>Về {home.label}</Link>}
      </div>
    </div>
  );
}

export default function NoAccessPage() {
  return <NoAccess kind="forbidden" />;
}
export function NotFoundPage() {
  return <NoAccess kind="page" />;
}
