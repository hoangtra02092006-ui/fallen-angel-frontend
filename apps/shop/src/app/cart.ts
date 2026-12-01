import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { cartApi, type Cart } from "@/api";

export function useCart() {
  return useQuery({ queryKey: ["cart"], queryFn: () => cartApi.get() });
}

/** Thêm / sửa / xóa dòng giỏ; tự cập nhật cache giỏ (badge header, K04). */
export function useCartMutations() {
  const qc = useQueryClient();
  const onSuccess = (cart: Cart) => qc.setQueryData(["cart"], cart);
  return {
    add: useMutation({ mutationFn: (v: { sku: string; qty: number }) => cartApi.add(v.sku, v.qty), onSuccess }),
    update: useMutation({ mutationFn: (v: { lineId: string; qty: number }) => cartApi.update(v.lineId, v.qty), onSuccess }),
    remove: useMutation({ mutationFn: (lineId: string) => cartApi.remove(lineId), onSuccess }),
  };
}
