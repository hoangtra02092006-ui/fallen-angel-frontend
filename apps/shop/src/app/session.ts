import { useQuery, useQueryClient } from "@tanstack/react-query";
import { create } from "zustand";
import { authApi, type Session } from "@/api";

/** Access token chỉ giữ trong bộ nhớ (architecture.md §7). Phiên được khôi phục qua authApi.renew(). */
interface SessionState {
  session: Session | null;
  set: (s: Session | null) => void;
}
export const useSessionStore = create<SessionState>((set) => ({ session: null, set: (session) => set({ session }) }));

/** Trả về khách đang đăng nhập (null = khách vãng lai), isLoading khi đang khôi phục phiên. */
export function useSession() {
  const store = useSessionStore();
  const q = useQuery({
    queryKey: ["session"],
    queryFn: async () => {
      try {
        const s = await authApi.renew();
        useSessionStore.getState().set(s);
        return s;
      } catch {
        useSessionStore.getState().set(null);
        return null;
      }
    },
    staleTime: Infinity,
  });
  return { session: store.session ?? q.data ?? null, customer: (store.session ?? q.data)?.customer ?? null, isLoading: q.isLoading };
}

/** Gọi sau đăng nhập / đăng xuất để làm mới phiên, giỏ, đơn. */
export function useRefreshAfterAuth() {
  const qc = useQueryClient();
  return (s: Session | null) => {
    useSessionStore.getState().set(s);
    qc.setQueryData(["session"], s);
    qc.invalidateQueries({ queryKey: ["cart"] });
    qc.invalidateQueries({ queryKey: ["myOrders"] });
    qc.invalidateQueries({ queryKey: ["addresses"] });
  };
}
