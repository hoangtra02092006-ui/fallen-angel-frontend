import { useCallback, useMemo } from "react";
import { useSearchParams } from "react-router-dom";

/** Bộ lọc danh sách sản phẩm, lưu trên URL để chia sẻ được và nút Back hoạt động. */
export interface ListingFilters {
  colors: string[];
  sizes: string[];
  priceMin?: number;
  priceMax?: number;
  materials: string[];
}

const KEYS = { colors: "mau", sizes: "size", priceMin: "gia_tu", priceMax: "gia_den", materials: "chat_lieu" } as const;

const toList = (v: string | null) => (v ? v.split(",").map((s) => s.trim()).filter(Boolean) : []);
const toNum = (v: string | null) => {
  if (!v) return undefined;
  const n = Number(v);
  return Number.isFinite(n) && n >= 0 ? n : undefined;
};

export function useListingFilters() {
  const [params, setParams] = useSearchParams();

  const filters = useMemo<ListingFilters>(
    () => ({
      colors: toList(params.get(KEYS.colors)),
      sizes: toList(params.get(KEYS.sizes)),
      priceMin: toNum(params.get(KEYS.priceMin)),
      priceMax: toNum(params.get(KEYS.priceMax)),
      materials: toList(params.get(KEYS.materials)),
    }),
    [params],
  );

  const update = useCallback(
    (patch: Partial<ListingFilters>) => {
      setParams((prev) => {
        const next = new URLSearchParams(prev);
        (Object.keys(patch) as Array<keyof ListingFilters>).forEach((k) => {
          const v = patch[k];
          const key = KEYS[k];
          if (Array.isArray(v) ? v.length === 0 : v == null) next.delete(key);
          else next.set(key, Array.isArray(v) ? v.join(",") : String(v));
        });
        return next;
      });
    },
    [setParams],
  );

  const clear = useCallback(() => {
    setParams((prev) => {
      const next = new URLSearchParams(prev);
      Object.values(KEYS).forEach((k) => next.delete(k));
      return next;
    });
  }, [setParams]);

  const activeCount =
    filters.colors.length + filters.sizes.length + filters.materials.length + (filters.priceMin != null || filters.priceMax != null ? 1 : 0);

  return { filters, update, clear, activeCount };
}

export const toggle = (list: string[], v: string) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);
