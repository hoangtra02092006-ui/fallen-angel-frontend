import { useQuery, useQueryClient } from "@tanstack/react-query";
import { authApi, type Role, type StaffUser } from "@/api";

export const SESSION_KEY = ["staff-session"] as const;

/** Phiên nhân viên hiện tại (null = chưa đăng nhập). */
export function useStaff() {
  const q = useQuery({ queryKey: SESSION_KEY, queryFn: authApi.renew, staleTime: Infinity });
  return { user: q.data ?? null, loading: q.isPending };
}

export function useSetStaff() {
  const qc = useQueryClient();
  return (u: StaffUser | null) => {
    qc.removeQueries({ predicate: (q) => q.queryKey[0] !== SESSION_KEY[0] });
    qc.setQueryData(SESSION_KEY, u);
  };
}

/** Trang đầu tiên theo vai trò (N00 "sau đăng nhập · vào khu theo vai trò"). */
export const HOME_BY_ROLE: Record<Role, { path: string; label: string }> = {
  warehouse_staff: { path: "/kho/don-can-nhat", label: "Đơn cần nhặt" },
  store_staff: { path: "/cua-hang/don", label: "Đơn nhận tại cửa hàng" },
  manager: { path: "/quan-ly/don-can-xu-ly", label: "Đơn cần xử lý" },
};
