import { useQuery } from "@tanstack/react-query";
import { checkoutApi } from "@/api";

export const mockPaymentKey = (id: string) => ["mockPayment", id] as const;

/** Phiên thanh toán thẻ (cổng giả lập) kèm đơn. */
export function useMockPayment(id: string) {
  return useQuery({ queryKey: mockPaymentKey(id), queryFn: () => checkoutApi.mockPayment(id), retry: false });
}
